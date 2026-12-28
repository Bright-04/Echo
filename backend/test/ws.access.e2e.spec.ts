/** The WebSocket path must enforce the same channel rules as REST. */
import { INestApplication } from '@nestjs/common';
import type { AddressInfo } from 'net';
import { io, type Socket } from 'socket.io-client';
import { PrismaService } from '../src/prisma/prisma.service';
import { clearDatabase, createTestApp, seedWorld, tokenFor, type UserId } from './support/world';

type Ack = { ok: boolean; error?: string };

describe('WebSocket channel access (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let url: string;
  const sockets: Socket[] = [];

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    const server = await app.listen(0, '127.0.0.1');
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  beforeEach(() => seedWorld(prisma));
  afterEach(() => sockets.splice(0).forEach((s) => s.disconnect()));
  afterAll(async () => {
    await clearDatabase(prisma);
    await app.close();
  });

  async function emitAs(userId: UserId, event: string, body: object): Promise<Ack> {
    const socket = io(url, {
      transports: ['websocket'],
      reconnection: false,
      auth: { token: tokenFor(userId) },
    });
    sockets.push(socket);
    await new Promise<void>((resolve, reject) => {
      socket.on('connect', () => resolve());
      socket.on('connect_error', reject);
    });
    return socket.timeout(3000).emitWithAck(event, body);
  }

  const NOT_IN_SERVER = 'You are not a member of this server';
  const NOT_IN_CHANNEL = 'You do not have access to this private channel';

  it.each<[string, UserId, string, object, Ack]>([
    ['insider joins private', 'insider', 'join:channel', { channelId: 'priv' }, { ok: true }],
    [
      'member joins private',
      'member',
      'join:channel',
      { channelId: 'priv' },
      { ok: false, error: NOT_IN_CHANNEL },
    ],
    [
      'outsider joins public',
      'outsider',
      'join:channel',
      { channelId: 'pub' },
      { ok: false, error: NOT_IN_SERVER },
    ],
    [
      'join missing channel',
      'member',
      'join:channel',
      { channelId: 'nope' },
      { ok: false, error: 'Channel not found' },
    ],
    [
      'member sends to private',
      'member',
      'message:send',
      { channelId: 'priv', content: 'x' },
      { ok: false, error: NOT_IN_CHANNEL },
    ],
    [
      'outsider sends to public',
      'outsider',
      'message:send',
      { channelId: 'pub', content: 'x' },
      { ok: false, error: NOT_IN_SERVER },
    ],
    [
      'member types in private',
      'member',
      'typing:start',
      { channelId: 'priv' },
      { ok: false, error: NOT_IN_CHANNEL },
    ],
    [
      'member joins private voice',
      'member',
      'voice:join',
      { channelId: 'priv' },
      { ok: false, error: NOT_IN_CHANNEL },
    ],
    [
      'insider deletes another message',
      'insider',
      'message:delete',
      { messageId: 'pub-msg' },
      { ok: false, error: 'You can only delete your own messages or be a server admin' },
    ],
    ['admin deletes a message', 'admin', 'message:delete', { messageId: 'pub-msg' }, { ok: true }],
  ])('%s', async (_name, userId, event, body, expected) => {
    expect(await emitAs(userId, event, body)).toEqual(expected);
  });

  it('stores nothing when a send is refused', async () => {
    await emitAs('member', 'message:send', { channelId: 'priv', content: 'sneaky' });
    expect(await prisma.message.count({ where: { content: 'sneaky' } })).toBe(0);
  });

  it('refuses an edit from an author who has left the server', async () => {
    await prisma.serverMember.deleteMany({ where: { userId: 'member' } });
    const ack = await emitAs('member', 'message:edit', { messageId: 'pub-msg', content: 'new' });
    expect(ack).toEqual({ ok: false, error: NOT_IN_SERVER });
    const message = await prisma.message.findUnique({ where: { id: 'pub-msg' } });
    expect(message?.content).toBe('hello');
  });
});
