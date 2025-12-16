/**
 * Socket.IO Gateway for real-time chat events.
 *
 * Public events:
 * - client -> server: `join:channel` { channelId }
 * - client -> server: `message:send` { channelId, content }
 * - server -> client: `message:new` { id, channelId, authorId, content, createdAt }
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

@WebSocketGateway({ cors: true })
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(RealtimeGateway.name);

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
  }

  handleDisconnect(client: Socket) {
    this.logger.debug(`Client disconnected: ${client.id}`);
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

    // Verify user is member of the server this channel belongs to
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
        select: { serverId: true },
      });

      if (!channel) {
        return { ok: false, error: 'Channel not found' };
      }

      const membership = await this.prisma.serverMember.findUnique({
        where: {
          userId_serverId: {
            userId,
            serverId: channel.serverId,
          },
        },
      });

      if (!membership) {
        return { ok: false, error: 'You are not a member of this server' };
      }
    } catch (err) {
      this.logger.error('Error verifying channel membership:', err);
      return { ok: false, error: 'Failed to verify membership' };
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

    // Verify user is member of the server this channel belongs to
    try {
      const channel = await this.prisma.channel.findUnique({
        where: { id: channelId },
        select: { serverId: true },
      });

      if (!channel) {
        return { ok: false, error: 'Channel not found' };
      }

      const membership = await this.prisma.serverMember.findUnique({
        where: {
          userId_serverId: {
            userId: authorId,
            serverId: channel.serverId,
          },
        },
      });

      if (!membership) {
        return { ok: false, error: 'You are not a member of this server' };
      }
    } catch (err) {
      this.logger.error('Error verifying channel membership for message send:', err);
      return { ok: false, error: 'Failed to verify membership' };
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
}
