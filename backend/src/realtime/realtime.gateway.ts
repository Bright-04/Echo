/**
 * Socket.IO Gateway for real-time chat events.
 *
 * Public events:
 * - client -> server: `join:channel` { channelId }
 * - client -> server: `message:send` { channelId, content }
 * - server -> client: `message:new` { id, channelId, authorId, content, createdAt }
 * - client -> server: `typing:start` { channelId }
 * - client -> server: `typing:stop` { channelId }
 * - server -> client: `typing:update` { channelId, userId, username, isTyping }
 * - server -> client: `presence:update` { userId, status } - status: online|offline|away
 *
 * Voice/Video WebRTC events:
 * - client -> server: `voice:join` { channelId }
 * - client -> server: `voice:leave` { channelId }
 * - server -> client: `voice:user-joined` { channelId, userId, username }
 * - server -> client: `voice:user-left` { channelId, userId }
 * - client -> server: `voice:offer` { channelId, targetUserId, offer }
 * - server -> client: `voice:offer` { channelId, fromUserId, offer }
 * - client -> server: `voice:answer` { channelId, targetUserId, answer }
 * - server -> client: `voice:answer` { channelId, fromUserId, answer }
 * - client -> server: `voice:ice-candidate` { channelId, targetUserId, candidate }
 * - server -> client: `voice:ice-candidate` { channelId, fromUserId, candidate }
 *
 * Auth:
 * - Requires JWT signed with NEXTAUTH_SECRET provided via one of:
 *   - `Authorization: Bearer <token>` header
 *   - `handshake.auth.token`
 *   - `handshake.query.token`
 * - On invalid/missing token, connection is rejected with `Unauthorized`.
 */
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import { MessagesService } from '../messages/messages.service';
import { UsersService } from '../users/users.service';
import { PrismaService } from '../prisma/prisma.service';

type JwtUserPayload = {
  sub?: string;
  user?: { id?: string; email?: string | null; name?: string | null };
};

@WebSocketGateway({
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  },
})
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(RealtimeGateway.name);

  // In-memory presence storage (userId -> status)
  // For production, consider using Redis for scalability
  private presenceMap = new Map<string, 'online' | 'offline' | 'away'>();

  // Typing indicator tracking (channelId -> Set<userId>)
  private typingUsers = new Map<string, Map<string, NodeJS.Timeout>>();

  // Voice channel tracking (channelId -> Set<userId>)
  private voiceChannelUsers = new Map<string, Set<string>>();

  constructor(
    private authService: AuthService,
    private messagesService: MessagesService,
    private usersService: UsersService,
    private prisma: PrismaService,
  ) {}

  afterInit(server: Server) {
    // Attach a connection middleware to validate JWT during handshake
    server.use((socket: Socket, next: (err?: Error) => void) => {
      try {
        const token = this.extractToken(socket);
        if (!token) return next(new Error('Unauthorized'));
        const payload = this.authService.verifyToken(token) as JwtUserPayload | string;
        (socket.data ||= {}).jwt = payload;
        return next();
      } catch (e) {
        return next(new Error('Unauthorized'));
      }
    });
    this.logger.log('RealtimeGateway initialized');
  }

  handleConnection(client: Socket) {
    this.logger.debug(`Client connected: ${client.id}`);

    // Set user as online
    const jwt = client.data?.jwt as JwtUserPayload | string | undefined;
    const userId = this.extractUserId(jwt);
    if (userId) {
      this.setPresence(userId, 'online');

      // Send current presence state of all online users to the newly connected client
      // This ensures the client knows about users who were already online
      setTimeout(() => {
        this.presenceMap.forEach((status, onlineUserId) => {
          if (status === 'online' || status === 'away') {
            client.emit('presence:update', {
              userId: onlineUserId,
              status,
              timestamp: new Date().toISOString(),
            });
          }
        });
      }, 100); // Small delay to ensure client is ready
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.debug(`Client disconnected: ${client.id}`);

    // Set user as offline (with small delay to handle reconnects)
    const jwt = client.data?.jwt as JwtUserPayload | string | undefined;
    const userId = this.extractUserId(jwt);
    if (userId) {
      // Delay presence update to handle quick reconnects
      setTimeout(() => {
        // Check if user reconnected in the meantime
        const stillDisconnected = !Array.from(this.server.sockets.sockets.values()).some(
          (s) => this.extractUserId(s.data?.jwt) === userId,
        );
        if (stillDisconnected) {
          this.setPresence(userId, 'offline');

          // Clear any typing indicators for this user
          this.typingUsers.forEach((users, channelId) => {
            if (users.has(userId)) {
              const timeout = users.get(userId);
              if (timeout) clearTimeout(timeout);
              users.delete(userId);
              // Only emit if not reconnected
              if (stillDisconnected) {
                this.emitTypingUpdate(channelId, userId, false);
              }
            }
          });

          // Remove user from all voice channels
          this.voiceChannelUsers.forEach((users, channelId) => {
            if (users.has(userId)) {
              users.delete(userId);
              // Notify others in the voice channel
              const room = this.roomFor(channelId);
              this.server.to(room).emit('voice:user-left', {
                channelId,
                userId,
              });
              this.logger.log(
                `User ${userId} removed from voice channel ${channelId} (disconnect)`,
              );

              // Clean up empty voice channels
              if (users.size === 0) {
                this.voiceChannelUsers.delete(channelId);
              }
            }
          });
        }
      }, 1000); // 1 second delay
    }
  }

  @SubscribeMessage('join:channel')
  async handleJoinChannel(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { channelId?: string },
  ) {
    const channelId: string | undefined = body?.channelId;
    if (!channelId || typeof channelId !== 'string') {
      return { ok: false, error: 'channelId required' };
    }

    // Verify user has access to this channel (including private channel check)
    try {
      const jwt = client.data?.jwt as JwtUserPayload | string | undefined;
      const userId =
        typeof jwt === 'object'
          ? jwt?.sub || (jwt?.user && typeof jwt.user === 'object' ? jwt.user.id : null)
          : null;

      if (!userId || typeof userId !== 'string') {
        return { ok: false, error: 'Authentication required' };
      }

      const channel = await this.prisma.channel.findUnique({
        where: { id: channelId },
        select: {
          serverId: true,
          isPublic: true,
          server: {
            select: {
              members: {
                where: { userId },
              },
            },
          },
          members: {
            where: { userId },
          },
        },
      });

      if (!channel) {
        return { ok: false, error: 'Channel not found' };
      }

      // Must be a server member
      if (channel.server.members.length === 0) {
        return { ok: false, error: 'You are not a member of this server' };
      }

      // If private channel, must be a channel member
      if (!channel.isPublic && channel.members.length === 0) {
        return { ok: false, error: 'You do not have access to this private channel' };
      }
    } catch (err) {
      this.logger.error('Error verifying channel access:', err);
      return { ok: false, error: 'Failed to verify channel access' };
    }

    const room = this.roomFor(channelId);
    try {
      await client.join(room);
      return { ok: true };
    } catch (err) {
      this.logger.error('Failed to join channel room:', err);
      return { ok: false, error: 'Failed to join channel' };
    }
  }

  @SubscribeMessage('message:send')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { channelId?: string; content?: string },
  ) {
    const channelId: string | undefined = body?.channelId;
    const content: string | undefined = body?.content;
    if (!channelId || typeof channelId !== 'string') {
      return { ok: false, error: 'channelId required' };
    }
    if (!content || typeof content !== 'string' || !content.trim()) {
      return { ok: false, error: 'content required' };
    }

    // Extract authorId from JWT sub (user ID)
    const jwt = client.data?.jwt as JwtUserPayload | string | undefined;
    const authorId =
      typeof jwt === 'object'
        ? jwt?.sub || (jwt?.user && typeof jwt.user === 'object' ? jwt.user.id : null)
        : null;

    if (!authorId || typeof authorId !== 'string') {
      return { ok: false, error: 'Authentication required' };
    }

    // Verify user has access to this channel (including private channel check)
    try {
      const channel = await this.prisma.channel.findUnique({
        where: { id: channelId },
        select: {
          serverId: true,
          isPublic: true,
          server: {
            select: {
              members: {
                where: { userId: authorId },
              },
            },
          },
          members: {
            where: { userId: authorId },
          },
        },
      });

      if (!channel) {
        return { ok: false, error: 'Channel not found' };
      }

      // Must be a server member
      if (channel.server.members.length === 0) {
        return { ok: false, error: 'You are not a member of this server' };
      }

      // If private channel, must be a channel member
      if (!channel.isPublic && channel.members.length === 0) {
        return { ok: false, error: 'You do not have access to this private channel' };
      }
    } catch (err) {
      this.logger.error('Error verifying channel access for message send:', err);
      return { ok: false, error: 'Failed to verify channel access' };
    }

    const created = await this.messagesService.create({ channelId, content, authorId });
    const room = this.roomFor(channelId);
    this.server.to(room).emit('message:new', created);
    return { ok: true, message: created };
  }

  @SubscribeMessage('message:edit')
  async handleEditMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { messageId?: string; content?: string },
  ) {
    const messageId: string | undefined = body?.messageId;
    const content: string | undefined = body?.content;

    if (!messageId || typeof messageId !== 'string') {
      return { ok: false, error: 'messageId required' };
    }
    if (!content || typeof content !== 'string' || !content.trim()) {
      return { ok: false, error: 'content required' };
    }

    // Extract userId from JWT
    const jwt = client.data?.jwt as JwtUserPayload | string | undefined;
    const userId =
      typeof jwt === 'object'
        ? jwt?.sub || (jwt?.user && typeof jwt.user === 'object' ? jwt.user.id : null)
        : null;

    if (!userId || typeof userId !== 'string') {
      return { ok: false, error: 'Authentication required' };
    }

    try {
      const message = await this.messagesService.findById(messageId);
      if (!message) {
        return { ok: false, error: 'Message not found' };
      }

      // Only author can edit
      if (message.authorId !== userId) {
        return { ok: false, error: 'You can only edit your own messages' };
      }

      // Check edit time window (15 minutes)
      const now = new Date();
      const createdAt = new Date(message.createdAt);
      const fifteenMinutesMs = 15 * 60 * 1000;
      if (now.getTime() - createdAt.getTime() > fifteenMinutesMs) {
        return { ok: false, error: 'Messages can only be edited within 15 minutes' };
      }

      // Check if deleted
      if (message.isDeleted) {
        return { ok: false, error: 'Cannot edit deleted messages' };
      }

      const updated = await this.messagesService.updateContent(messageId, content.trim());
      const room = this.roomFor(message.channelId);
      this.server.to(room).emit('message:edited', {
        id: updated.id,
        content: updated.content,
        editedAt: updated.editedAt,
      });
      return { ok: true, message: updated };
    } catch (err) {
      this.logger.error('Error editing message:', err);
      return { ok: false, error: 'Failed to edit message' };
    }
  }

  @SubscribeMessage('message:delete')
  async handleDeleteMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { messageId?: string },
  ) {
    const messageId: string | undefined = body?.messageId;

    if (!messageId || typeof messageId !== 'string') {
      return { ok: false, error: 'messageId required' };
    }

    // Extract userId from JWT
    const jwt = client.data?.jwt as JwtUserPayload | string | undefined;
    const userId =
      typeof jwt === 'object'
        ? jwt?.sub || (jwt?.user && typeof jwt.user === 'object' ? jwt.user.id : null)
        : null;

    if (!userId || typeof userId !== 'string') {
      return { ok: false, error: 'Authentication required' };
    }

    try {
      const message = await this.messagesService.findById(messageId);
      if (!message) {
        return { ok: false, error: 'Message not found' };
      }

      // Get channel to check server membership
      const channel = await this.prisma.channel.findUnique({
        where: { id: message.channelId },
        select: { serverId: true },
      });

      if (!channel) {
        return { ok: false, error: 'Channel not found' };
      }

      // Check permissions: author OR admin/owner
      const isAuthor = message.authorId === userId;
      const membership = await this.prisma.serverMember.findUnique({
        where: {
          userId_serverId: { userId, serverId: channel.serverId },
        },
      });

      const isAdmin = membership && (membership.role === 'ADMIN' || membership.role === 'OWNER');

      if (!isAuthor && !isAdmin) {
        return { ok: false, error: 'You can only delete your own messages or be a server admin' };
      }

      await this.messagesService.softDeleteById(messageId);
      const room = this.roomFor(message.channelId);
      this.server.to(room).emit('message:deleted', {
        id: messageId,
        channelId: message.channelId,
      });
      return { ok: true };
    } catch (err) {
      this.logger.error('Error deleting message:', err);
      return { ok: false, error: 'Failed to delete message' };
    }
  }

  @SubscribeMessage('typing:start')
  async handleTypingStart(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { channelId?: string },
  ) {
    const channelId: string | undefined = body?.channelId;
    if (!channelId || typeof channelId !== 'string') {
      return { ok: false, error: 'channelId required' };
    }

    const jwt = client.data?.jwt as JwtUserPayload | string | undefined;
    const userId = this.extractUserId(jwt);
    if (!userId) {
      return { ok: false, error: 'Authentication required' };
    }

    this.logger.debug(`[typing:start] User ${userId} in channel ${channelId}`);

    // Verify user is member of the channel
    try {
      const hasAccess = await this.verifyChannelAccess(userId, channelId);
      if (!hasAccess) {
        this.logger.warn(`[typing:start] User ${userId} has no access to channel ${channelId}`);
        return { ok: false, error: 'Access denied' };
      }
    } catch (err) {
      this.logger.error('Error verifying channel access:', err);
      return { ok: false, error: 'Failed to verify access' };
    }

    this.setTyping(channelId, userId, true);
    return { ok: true };
  }

  @SubscribeMessage('typing:stop')
  async handleTypingStop(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { channelId?: string },
  ) {
    const channelId: string | undefined = body?.channelId;
    if (!channelId || typeof channelId !== 'string') {
      return { ok: false, error: 'channelId required' };
    }

    const jwt = client.data?.jwt as JwtUserPayload | string | undefined;
    const userId = this.extractUserId(jwt);
    if (!userId) {
      return { ok: false, error: 'Authentication required' };
    }

    this.setTyping(channelId, userId, false);
    return { ok: true };
  }

  private roomFor(channelId: string) {
    return `channel:${channelId}`;
  }

  private extractToken(socket: Socket): string | null {
    // Priority: Authorization header, then auth.token, then query.token
    const authz = socket.handshake.headers['authorization'];
    if (typeof authz === 'string' && authz.toLowerCase().startsWith('bearer ')) {
      return authz.substring(7).trim();
    }
    const fromAuth = (socket.handshake as { auth?: { token?: string } }).auth?.token;
    if (typeof fromAuth === 'string' && fromAuth.length > 0) return fromAuth;
    const fromQuery = socket.handshake.query?.token;
    if (typeof fromQuery === 'string' && fromQuery.length > 0) return fromQuery;
    return null;
  }

  private extractUserId(jwt: JwtUserPayload | string | undefined): string | null {
    if (typeof jwt === 'object') {
      return jwt?.sub || (jwt?.user && typeof jwt.user === 'object' ? jwt.user.id : null) || null;
    }
    return null;
  }

  private async verifyChannelAccess(userId: string, channelId: string): Promise<boolean> {
    const channel = await this.prisma.channel.findUnique({
      where: { id: channelId },
      select: {
        serverId: true,
        isPublic: true,
        server: {
          select: {
            members: {
              where: { userId },
            },
          },
        },
        members: {
          where: { userId },
        },
      },
    });

    if (!channel) return false;

    // Must be a server member
    if (channel.server.members.length === 0) return false;

    // If public, server membership is enough
    if (channel.isPublic) return true;

    // If private, must be a channel member
    return channel.members.length > 0;
  }

  private setTyping(channelId: string, userId: string, isTyping: boolean) {
    if (!this.typingUsers.has(channelId)) {
      this.typingUsers.set(channelId, new Map());
    }

    const channelTyping = this.typingUsers.get(channelId)!;

    if (isTyping) {
      // Clear existing timeout if any
      const existingTimeout = channelTyping.get(userId);
      if (existingTimeout) {
        clearTimeout(existingTimeout);
      }

      // Set new timeout to auto-stop typing after 3 seconds
      const timeout = setTimeout(() => {
        channelTyping.delete(userId);
        this.emitTypingUpdate(channelId, userId, false);
      }, 3000);

      channelTyping.set(userId, timeout);
      this.emitTypingUpdate(channelId, userId, true);
    } else {
      // Stop typing
      const timeout = channelTyping.get(userId);
      if (timeout) {
        clearTimeout(timeout);
      }
      channelTyping.delete(userId);
      this.emitTypingUpdate(channelId, userId, false);
    }
  }

  private async emitTypingUpdate(channelId: string, userId: string, isTyping: boolean) {
    try {
      const user = await this.usersService.findById(userId);
      const room = this.roomFor(channelId);
      const displayName = user?.name || user?.username || user?.email?.split('@')[0] || 'Unknown';

      // Log both start and stop for debugging
      this.logger.debug(
        `[emitTypingUpdate] ${displayName} (${userId}) ${isTyping ? 'started' : 'stopped'} typing in ${channelId}`,
      );

      this.server.to(room).emit('typing:update', {
        channelId,
        userId,
        username: displayName,
        isTyping,
      });
    } catch (err) {
      this.logger.error('Error emitting typing update:', err);
    }
  }

  private setPresence(userId: string, status: 'online' | 'offline' | 'away') {
    const previousStatus = this.presenceMap.get(userId);
    if (previousStatus === status) return; // No change

    this.presenceMap.set(userId, status);

    // Emit presence update to all connected clients
    this.server.emit('presence:update', {
      userId,
      status,
      timestamp: new Date().toISOString(),
    });

    this.logger.debug(`User ${userId} presence: ${status}`);
  }

  /**
   * Get current presence status for a user
   */
  getPresence(userId: string): 'online' | 'offline' | 'away' {
    return this.presenceMap.get(userId) || 'offline';
  }

  /**
   * Get all users currently typing in a channel
   */
  getTypingUsers(channelId: string): string[] {
    const channelTyping = this.typingUsers.get(channelId);
    return channelTyping ? Array.from(channelTyping.keys()) : [];
  }

  // ==================== Voice/Video WebRTC Signaling ====================

  @SubscribeMessage('voice:join')
  async handleVoiceJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { channelId?: string },
  ) {
    const channelId: string | undefined = body?.channelId;
    if (!channelId || typeof channelId !== 'string') {
      return { ok: false, error: 'channelId required' };
    }

    const jwt = client.data?.jwt as JwtUserPayload | string | undefined;
    const userId = this.extractUserId(jwt);
    if (!userId) {
      return { ok: false, error: 'Authentication required' };
    }

    // Verify channel exists and has voice/video enabled
    try {
      const channel = await this.prisma.channel.findUnique({
        where: { id: channelId },
        select: { voiceEnabled: true, videoEnabled: true },
      });

      if (!channel) {
        return { ok: false, error: 'Channel not found' };
      }

      if (!channel.voiceEnabled && !channel.videoEnabled) {
        return { ok: false, error: 'Voice/video not enabled for this channel' };
      }

      const hasAccess = await this.verifyChannelAccess(userId, channelId);
      if (!hasAccess) {
        return { ok: false, error: 'Access denied' };
      }
    } catch (err) {
      this.logger.error('Error verifying voice channel access:', err);
      return { ok: false, error: 'Failed to verify access' };
    }

    // Add user to voice channel
    if (!this.voiceChannelUsers.has(channelId)) {
      this.voiceChannelUsers.set(channelId, new Set());
    }
    const channelUsers = this.voiceChannelUsers.get(channelId)!;
    channelUsers.add(userId);

    // Join the Socket.IO room
    const room = this.roomFor(channelId);
    await client.join(room);

    // Get username
    const user = await this.usersService.findById(userId);
    const username = user?.name || user?.username || user?.email?.split('@')[0] || 'Unknown';

    // Notify others in the voice channel
    client.to(room).emit('voice:user-joined', {
      channelId,
      userId,
      username,
    });

    this.logger.log(`User ${userId} (${username}) joined voice channel ${channelId}`);

    // Return list of users already in the channel
    const existingUsers = await Promise.all(
      Array.from(channelUsers)
        .filter((id) => id !== userId)
        .map(async (id) => {
          const u = await this.usersService.findById(id);
          return {
            userId: id,
            username: u?.name || u?.username || u?.email?.split('@')[0] || 'Unknown',
          };
        }),
    );

    return { ok: true, users: existingUsers };
  }

  @SubscribeMessage('voice:leave')
  async handleVoiceLeave(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { channelId?: string },
  ) {
    const channelId: string | undefined = body?.channelId;
    if (!channelId || typeof channelId !== 'string') {
      return { ok: false, error: 'channelId required' };
    }

    const jwt = client.data?.jwt as JwtUserPayload | string | undefined;
    const userId = this.extractUserId(jwt);
    if (!userId) {
      return { ok: false, error: 'Authentication required' };
    }

    // Remove user from voice channel
    const channelUsers = this.voiceChannelUsers.get(channelId);
    if (channelUsers) {
      channelUsers.delete(userId);
      if (channelUsers.size === 0) {
        this.voiceChannelUsers.delete(channelId);
      }
    }

    // Notify others in the voice channel
    const room = this.roomFor(channelId);
    this.server.to(room).emit('voice:user-left', {
      channelId,
      userId,
    });

    this.logger.log(`User ${userId} left voice channel ${channelId}`);
    return { ok: true };
  }

  @SubscribeMessage('voice:offer')
  async handleVoiceOffer(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { channelId?: string; targetUserId?: string; offer?: unknown },
  ) {
    const { channelId, targetUserId, offer } = body;
    if (!channelId || !targetUserId || !offer) {
      return { ok: false, error: 'channelId, targetUserId, and offer required' };
    }

    const jwt = client.data?.jwt as JwtUserPayload | string | undefined;
    const fromUserId = this.extractUserId(jwt);
    if (!fromUserId) {
      return { ok: false, error: 'Authentication required' };
    }

    // Forward offer to target user
    const targetSockets = Array.from(this.server.sockets.sockets.values()).filter(
      (s) => this.extractUserId(s.data?.jwt) === targetUserId,
    );

    targetSockets.forEach((socket) => {
      socket.emit('voice:offer', {
        channelId,
        fromUserId,
        offer,
      });
    });

    this.logger.debug(
      `Forwarded WebRTC offer from ${fromUserId} to ${targetUserId} in channel ${channelId}`,
    );
    return { ok: true };
  }

  @SubscribeMessage('voice:answer')
  async handleVoiceAnswer(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { channelId?: string; targetUserId?: string; answer?: unknown },
  ) {
    const { channelId, targetUserId, answer } = body;
    if (!channelId || !targetUserId || !answer) {
      return { ok: false, error: 'channelId, targetUserId, and answer required' };
    }

    const jwt = client.data?.jwt as JwtUserPayload | string | undefined;
    const fromUserId = this.extractUserId(jwt);
    if (!fromUserId) {
      return { ok: false, error: 'Authentication required' };
    }

    // Forward answer to target user
    const targetSockets = Array.from(this.server.sockets.sockets.values()).filter(
      (s) => this.extractUserId(s.data?.jwt) === targetUserId,
    );

    targetSockets.forEach((socket) => {
      socket.emit('voice:answer', {
        channelId,
        fromUserId,
        answer,
      });
    });

    this.logger.debug(
      `Forwarded WebRTC answer from ${fromUserId} to ${targetUserId} in channel ${channelId}`,
    );
    return { ok: true };
  }

  @SubscribeMessage('voice:ice-candidate')
  async handleVoiceIceCandidate(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { channelId?: string; targetUserId?: string; candidate?: unknown },
  ) {
    const { channelId, targetUserId, candidate } = body;
    if (!channelId || !targetUserId || !candidate) {
      return { ok: false, error: 'channelId, targetUserId, and candidate required' };
    }

    const jwt = client.data?.jwt as JwtUserPayload | string | undefined;
    const fromUserId = this.extractUserId(jwt);
    if (!fromUserId) {
      return { ok: false, error: 'Authentication required' };
    }

    // Forward ICE candidate to target user
    const targetSockets = Array.from(this.server.sockets.sockets.values()).filter(
      (s) => this.extractUserId(s.data?.jwt) === targetUserId,
    );

    targetSockets.forEach((socket) => {
      socket.emit('voice:ice-candidate', {
        channelId,
        fromUserId,
        candidate,
      });
    });

    this.logger.debug(
      `Forwarded ICE candidate from ${fromUserId} to ${targetUserId} in channel ${channelId}`,
    );
    return { ok: true };
  }

  /**
   * Get all users currently in a voice channel
   */
  getVoiceChannelUsers(channelId: string): string[] {
    const channelUsers = this.voiceChannelUsers.get(channelId);
    return channelUsers ? Array.from(channelUsers) : [];
  }
}
