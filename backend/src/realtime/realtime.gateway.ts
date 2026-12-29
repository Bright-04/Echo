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
 * - server -> client: `presence:update` { userId, status } - status: online|offline,
 *   only for users who share a server
 * - server -> client: `channel:removed` { channelId } - access to an open channel was lost
 *
 * Voice/Video WebRTC events (signals pass only between two people in the same call):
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
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { HttpException, Logger, type OnModuleDestroy } from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import { MessagesService } from '../messages/messages.service';
import { AccessService, type ChannelAccess } from '../common/access/access.service';
import { extractUserId, type JwtUser } from '../common/utils/extract-user';
import { PresenceService } from './presence.service';
import { RealtimeRooms } from './realtime.rooms';
import { TypingService } from './typing.service';
import { type VoiceSignal, VoiceService } from './voice.service';

/** A page reload or a short network drop reconnects within this time. */
const RECONNECT_GRACE_MS = 1000;

type ChannelBody = { channelId?: string };
type SignalBody = ChannelBody & { targetUserId?: string };

@WebSocketGateway({
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  },
})
export class RealtimeGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect, OnModuleDestroy
{
  private readonly logger = new Logger(RealtimeGateway.name);
  private shuttingDown = false;

  constructor(
    private authService: AuthService,
    private messagesService: MessagesService,
    private access: AccessService,
    private rooms: RealtimeRooms,
    private presence: PresenceService,
    private typing: TypingService,
    private voice: VoiceService,
  ) {}

  afterInit(server: Server) {
    this.rooms.attach(server);
    // Attach a connection middleware to validate JWT during handshake
    server.use((socket: Socket, next: (err?: Error) => void) => {
      try {
        const token = this.extractToken(socket);
        if (!token) return next(new Error('Unauthorized'));
        socket.data.userId = extractUserId(this.authService.verifyToken(token) as JwtUser);
        return next();
      } catch (e) {
        return next(new Error('Unauthorized'));
      }
    });
    this.logger.log('RealtimeGateway initialized');
  }

  async handleConnection(client: Socket) {
    const userId = userIdOf(client);
    await this.rooms.addSocket(client, userId);
    await this.presence.announce(userId);
  }

  handleDisconnect(client: Socket) {
    const userId = userIdOf(client);
    setTimeout(() => {
      if (this.shuttingDown || this.rooms.isConnected(userId)) return;
      void this.presence.goOffline(userId);
      this.typing.stopAll(userId);
      this.voice.leaveAll(userId);
    }, RECONNECT_GRACE_MS);
  }

  onModuleDestroy() {
    this.shuttingDown = true;
  }

  @SubscribeMessage('join:channel')
  async handleJoinChannel(@ConnectedSocket() client: Socket, @MessageBody() body: ChannelBody) {
    const access = await this.enterChannel(client, body?.channelId);
    return 'error' in access ? { ok: false, error: access.error } : { ok: true };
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

    const authorId = userIdOf(client);
    const access = await this.checkChannelAccess(authorId, channelId);
    if ('error' in access) return { ok: false, error: access.error };

    const created = await this.messagesService.create({ channelId, content, authorId });
    this.rooms.toChannel(channelId, 'message:new', created);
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

    const userId = userIdOf(client);

    try {
      const message = await this.messagesService.findById(messageId);
      if (!message) {
        return { ok: false, error: 'Message not found' };
      }

      // Only author can edit
      if (message.authorId !== userId) {
        return { ok: false, error: 'You can only edit your own messages' };
      }

      const access = await this.checkChannelAccess(userId, message.channelId);
      if ('error' in access) return { ok: false, error: access.error };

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
      this.rooms.toChannel(message.channelId, 'message:edited', {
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

    const userId = userIdOf(client);

    try {
      const message = await this.messagesService.findById(messageId);
      if (!message) {
        return { ok: false, error: 'Message not found' };
      }

      if (!(await this.access.canManageMessage(userId, message))) {
        return { ok: false, error: 'You can only delete your own messages or be a server admin' };
      }

      await this.messagesService.softDeleteById(messageId);
      this.rooms.toChannel(message.channelId, 'message:deleted', {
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
  async handleTypingStart(@ConnectedSocket() client: Socket, @MessageBody() body: ChannelBody) {
    const userId = userIdOf(client);
    const access = await this.checkChannelAccess(userId, body?.channelId);
    if ('error' in access) return { ok: false, error: access.error };
    this.typing.start(access.channel.id, userId);
    return { ok: true };
  }

  @SubscribeMessage('typing:stop')
  handleTypingStop(@ConnectedSocket() client: Socket, @MessageBody() body: ChannelBody) {
    if (!body?.channelId) return { ok: false, error: 'channelId required' };
    this.typing.stop(body.channelId, userIdOf(client));
    return { ok: true };
  }

  @SubscribeMessage('voice:join')
  async handleVoiceJoin(@ConnectedSocket() client: Socket, @MessageBody() body: ChannelBody) {
    const access = await this.enterChannel(client, body?.channelId);
    if ('error' in access) return { ok: false, error: access.error };
    const { channel } = access;
    if (!channel.voiceEnabled && !channel.videoEnabled) {
      return { ok: false, error: 'Voice/video not enabled for this channel' };
    }
    return { ok: true, users: await this.voice.join(channel.id, userIdOf(client)) };
  }

  @SubscribeMessage('voice:leave')
  handleVoiceLeave(@ConnectedSocket() client: Socket, @MessageBody() body: ChannelBody) {
    if (!body?.channelId) return { ok: false, error: 'channelId required' };
    this.voice.leave(body.channelId, userIdOf(client));
    return { ok: true };
  }

  @SubscribeMessage('voice:offer')
  handleVoiceOffer(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: SignalBody & { offer?: unknown },
  ) {
    return this.relaySignal(client, 'voice:offer', body, 'offer', body?.offer);
  }

  @SubscribeMessage('voice:answer')
  handleVoiceAnswer(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: SignalBody & { answer?: unknown },
  ) {
    return this.relaySignal(client, 'voice:answer', body, 'answer', body?.answer);
  }

  @SubscribeMessage('voice:ice-candidate')
  handleVoiceIceCandidate(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: SignalBody & { candidate?: unknown },
  ) {
    return this.relaySignal(client, 'voice:ice-candidate', body, 'candidate', body?.candidate);
  }

  private relaySignal(
    client: Socket,
    event: VoiceSignal,
    body: SignalBody,
    field: 'offer' | 'answer' | 'candidate',
    value: unknown,
  ) {
    if (!body?.channelId || !body.targetUserId || !value) {
      return { ok: false, error: `channelId, targetUserId, and ${field} required` };
    }
    const { channelId, targetUserId } = body;
    if (!this.voice.signal(event, channelId, userIdOf(client), targetUserId, { [field]: value })) {
      return { ok: false, error: 'Both users must be in this call' };
    }
    return { ok: true };
  }

  /**
   * Checks access again once the socket is in the room. A kick that lands between
   * the first check and the join would otherwise find no socket to remove.
   */
  private async enterChannel(
    client: Socket,
    channelId: string | undefined,
  ): Promise<ChannelAccess | { error: string }> {
    const userId = userIdOf(client);
    const access = await this.checkChannelAccess(userId, channelId);
    if ('error' in access) return access;
    await this.rooms.enterChannel(client, access.channel.id);
    const confirmed = await this.checkChannelAccess(userId, channelId);
    if ('error' in confirmed) await this.rooms.leaveChannel(client, access.channel.id);
    return confirmed;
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

  /** AccessService reports refusals by throwing; socket acks need them as a value. */
  private async checkChannelAccess(
    userId: string,
    channelId: string | undefined,
  ): Promise<ChannelAccess | { error: string }> {
    if (!channelId || typeof channelId !== 'string') return { error: 'channelId required' };
    try {
      return await this.access.requireChannelAccess(userId, channelId);
    } catch (err) {
      if (err instanceof HttpException) return { error: err.message };
      this.logger.error('Error verifying channel access:', err);
      return { error: 'Failed to verify channel access' };
    }
  }
}

function userIdOf(client: Socket): string {
  return client.data.userId;
}
