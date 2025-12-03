import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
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
  // Environment loaded from .env.test via jest.setup.ts
  const NEXTAUTH_SECRET =
    process.env.TEST_NEXTAUTH_SECRET || process.env.NEXTAUTH_SECRET || 'test-secret';

  beforeAll(async () => {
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
    // Database schema already exists, no need to create tables

    // seed user
    await prisma.$executeRawUnsafe(
      `INSERT INTO "User" (id, email, name) VALUES ('user-ws-1', 'user.ws@example.com', 'WS User');`,
    );

    // Create server for testing channel membership
    await prisma.$executeRawUnsafe(
      `INSERT INTO "Server" (id, name, "ownerId") VALUES ('server-ws-1', 'WS Test Server', 'user-ws-1');`,
    );

    // Add user as server member
    await prisma.$executeRawUnsafe(
      `INSERT INTO "server_members" (id, "userId", "serverId", role) VALUES ('member-ws-1', 'user-ws-1', 'server-ws-1', 'OWNER');`,
    );

    // Create channel for testing
    await prisma.$executeRawUnsafe(
      `INSERT INTO "Channel" (id, "serverId", name, type) VALUES ('chan-ws-1', 'server-ws-1', 'test-channel', 'TEXT');`,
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
    if (app) {
      const prisma = app.get(PrismaService);
      // Clean up test data
      try {
        await prisma.$executeRawUnsafe(
          `TRUNCATE TABLE "Message", "Channel", "server_members", "Server", "User" CASCADE;`,
        );
      } catch (e) {
        // Ignore errors during cleanup
      }
      await app.close();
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
    const token = jwt.sign(
      { sub: 'user-ws-1', user: { id: 'user-ws-1', email: 'user.ws@example.com' } },
      NEXTAUTH_SECRET,
    );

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
