import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import * as path from 'path';
import * as fs from 'fs';
// Resolve socket.io-client dynamically so tests can be skipped if not installed
let hasSocketClient = true;
let io: (url: string, opts?: Record<string, unknown>) => SocketClient;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const mod = require('socket.io-client');
  io = mod.io ?? mod;
} catch {
  hasSocketClient = false;
}

type SocketClient = {
  on: (event: string, handler: (...args: unknown[]) => void) => void;
  emit: (event: string, ...args: unknown[]) => void;
  disconnect: () => void;
};
import jwt from 'jsonwebtoken';

import { configuration } from '../src/config/configuration';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { MessagesModule } from '../src/messages/messages.module';
import { UsersModule } from '../src/users/users.module';
import { AuthModule } from '../src/auth/auth.module';
import { RealtimeModule } from '../src/realtime/realtime.module';

const maybeIt: jest.It = (hasSocketClient ? it : it.skip) as jest.It;

describe('WebSocket Gateway (e2e)', () => {
  let app: INestApplication;
  let baseURL: string;
  const dbFile = path.join(__dirname, '..', 'tmp', 'ws-gateway-e2e.db');
  const NEXTAUTH_SECRET = 'test-secret';

  beforeAll(async () => {
    process.env.NEXTAUTH_SECRET = NEXTAUTH_SECRET;

    process.env.DATABASE_URL = `file:${dbFile.replace(/\\/g, '/')}`;
    fs.mkdirSync(path.dirname(dbFile), { recursive: true });

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [configuration],
        }),
        PrismaModule,
        AuthModule,
        UsersModule,
        MessagesModule,
        RealtimeModule,
      ],
    }).compile();

    const prisma = moduleRef.get(PrismaService);
    // create tables
    await prisma.$executeRawUnsafe(
      `CREATE TABLE IF NOT EXISTS User (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        name TEXT,
        avatarUrl TEXT,
        createdAt DATETIME NOT NULL DEFAULT (datetime('now'))
      );`,
    );

    await prisma.$executeRawUnsafe(
      `CREATE TABLE IF NOT EXISTS Message (
        id TEXT PRIMARY KEY,
        channelId TEXT NOT NULL,
        authorId TEXT,
        content TEXT NOT NULL,
        createdAt DATETIME NOT NULL DEFAULT (datetime('now'))
      );`,
    );

    // seed user
    await prisma.$executeRawUnsafe(
      `INSERT INTO User (id, email, name) VALUES ('user-ws-1', 'user.ws@example.com', 'WS User');`,
    );

    app = moduleRef.createNestApplication();
    await app.init();

    // Listen on random port for socket.io-client to connect
    const server = await app.listen(0);
    const address = server.address();
    const port =
      typeof address === 'string' ? parseInt(address.split(':').pop() ?? '0', 10) : address?.port;
    if (!port) throw new Error('Failed to obtain test server port');
    baseURL = `http://localhost:${port}`;
  });

  afterAll(async () => {
    if (app) await app.close();
    try {
      fs.unlinkSync(dbFile);
    } catch (e) {
      // ignore cleanup errors
      // eslint-disable-next-line no-console
      console.debug('Could not remove e2e DB file:', (e as Error).message ?? e);
    }
  });

  maybeIt('rejects connection without token', async () => {
    await new Promise<void>((resolve) => {
      const client = io(baseURL, { transports: ['websocket'], reconnection: false, timeout: 1500 });
      let done = false;
      client.on('connect', () => {
        if (!done) {
          done = true;
          client.disconnect();
          // If it connected, auth middleware failed — test fails via resolve throwing
          // eslint-disable-next-line no-throw-literal
          throw new Error('Should not connect without token');
        }
      });
      client.on('connect_error', () => {
        if (!done) {
          done = true;
          client.disconnect();
          resolve();
        }
      });
    });
  });

  maybeIt('joins channel and sends message with valid token', async () => {
    const token = jwt.sign({ user: { email: 'user.ws@example.com' } }, NEXTAUTH_SECRET);

    const client = io(baseURL, {
      transports: ['websocket'],
      reconnection: false,
      timeout: 2000,
      auth: { token },
    });

    await new Promise<void>((resolve, reject) => {
      client.on('connect_error', (...args: unknown[]) => reject(args[0] as Error));
      client.on('connect', () => resolve());
    });

    // Join a test channel
    const channelId = 'chan-ws-1';
    const joinResp = await new Promise<{ ok?: boolean; error?: string } | null>((resolve) => {
      const timer = setTimeout(() => resolve(null), 2000);
      client.emit('join:channel', { channelId }, (resp: { ok?: boolean; error?: string }) => {
        clearTimeout(timer);
        resolve(resp);
      });
    });
    expect(joinResp?.ok).toBe(true);

    // Send message and expect broadcast
    const content = `Hello via WS ${Date.now()}`;
    const gotNew = new Promise<Record<string, unknown>>((resolve) =>
      client.on('message:new', (...args: unknown[]) => resolve(args[0] as Record<string, unknown>)),
    );

    const sendResp = await new Promise<{ ok?: boolean; error?: string } | null>((resolve) => {
      const timer = setTimeout(() => resolve(null), 2000);
      client.emit(
        'message:send',
        { channelId, content },
        (resp: { ok?: boolean; error?: string }) => {
          clearTimeout(timer);
          resolve(resp);
        },
      );
    });
    expect(sendResp?.ok).toBe(true);

    const newMsg = await gotNew;
    expect(newMsg).toBeDefined();
    expect(newMsg.content).toBe(content);
    expect(newMsg.channelId).toBe(channelId);

    client.disconnect();
  });
});
