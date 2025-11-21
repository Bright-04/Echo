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

type JwtUserPayload = { user?: { email?: string | null; name?: string | null } };

@WebSocketGateway({ cors: true })
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(RealtimeGateway.name);

  constructor(
    private authService: AuthService,
    private messagesService: MessagesService,
    private usersService: UsersService,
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
    const room = this.roomFor(channelId);
    await client.join(room);
    return { ok: true };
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

    // Resolve authorId from JWT email when possible
    let authorId: string | undefined;
    try {
      const jwt = client.data?.jwt as JwtUserPayload | string | undefined;
      const email = typeof jwt === 'object' ? (jwt?.user?.email ?? null) : null;
      if (email) {
        const dbUser = await this.usersService.findByEmail(email);
        authorId = dbUser?.id;
      }
    } catch {
      // ignore and proceed with undefined authorId
    }

    const created = await this.messagesService.create({ channelId, content, authorId });
    const room = this.roomFor(channelId);
    this.server.to(room).emit('message:new', created);
    return { ok: true, message: created };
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
