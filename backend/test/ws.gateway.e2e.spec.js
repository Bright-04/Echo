'use strict';
var __createBinding =
  (this && this.__createBinding) ||
  (Object.create
    ? function (o, m, k, k2) {
        if (k2 === undefined) k2 = k;
        var desc = Object.getOwnPropertyDescriptor(m, k);
        if (!desc || ('get' in desc ? !m.__esModule : desc.writable || desc.configurable)) {
          desc = {
            enumerable: true,
            get: function () {
              return m[k];
            },
          };
        }
        Object.defineProperty(o, k2, desc);
      }
    : function (o, m, k, k2) {
        if (k2 === undefined) k2 = k;
        o[k2] = m[k];
      });
var __setModuleDefault =
  (this && this.__setModuleDefault) ||
  (Object.create
    ? function (o, v) {
        Object.defineProperty(o, 'default', { enumerable: true, value: v });
      }
    : function (o, v) {
        o['default'] = v;
      });
var __importStar =
  (this && this.__importStar) ||
  function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null)
      for (var k in mod)
        if (k !== 'default' && Object.prototype.hasOwnProperty.call(mod, k))
          __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
  };
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, '__esModule', { value: true });
const testing_1 = require('@nestjs/testing');
const config_1 = require('@nestjs/config');
const path = __importStar(require('path'));
const fs = __importStar(require('fs'));
// Resolve socket.io-client dynamically so tests can be skipped if not installed
let hasSocketClient = true;
let io;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const mod = require('socket.io-client');
  io = mod.io ?? mod;
} catch {
  hasSocketClient = false;
}
const jsonwebtoken_1 = __importDefault(require('jsonwebtoken'));
const configuration_1 = require('../src/config/configuration');
const prisma_module_1 = require('../src/prisma/prisma.module');
const prisma_service_1 = require('../src/prisma/prisma.service');
const messages_module_1 = require('../src/messages/messages.module');
const users_module_1 = require('../src/users/users.module');
const auth_module_1 = require('../src/auth/auth.module');
const realtime_module_1 = require('../src/realtime/realtime.module');
const maybeIt = hasSocketClient ? it : it.skip;
describe('WebSocket Gateway (e2e)', () => {
  let app;
  let baseURL;
  const dbFile = path.join(__dirname, '..', 'tmp', 'ws-gateway-e2e.db');
  const NEXTAUTH_SECRET = 'test-secret';
  beforeAll(async () => {
    process.env.NEXTAUTH_SECRET = NEXTAUTH_SECRET;
    process.env.DATABASE_URL = `file:${dbFile.replace(/\\/g, '/')}`;
    fs.mkdirSync(path.dirname(dbFile), { recursive: true });
    const moduleRef = await testing_1.Test.createTestingModule({
      imports: [
        config_1.ConfigModule.forRoot({
          isGlobal: true,
          load: [configuration_1.configuration],
        }),
        prisma_module_1.PrismaModule,
        auth_module_1.AuthModule,
        users_module_1.UsersModule,
        messages_module_1.MessagesModule,
        realtime_module_1.RealtimeModule,
      ],
    }).compile();
    const prisma = moduleRef.get(prisma_service_1.PrismaService);
    // create tables
    await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS User (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        name TEXT,
        avatarUrl TEXT,
        createdAt DATETIME NOT NULL DEFAULT (datetime('now'))
      );`);
    await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS Message (
        id TEXT PRIMARY KEY,
        channelId TEXT NOT NULL,
        authorId TEXT,
        content TEXT NOT NULL,
        createdAt DATETIME NOT NULL DEFAULT (datetime('now'))
      );`);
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
      console.debug('Could not remove e2e DB file:', e.message ?? e);
    }
  });
  maybeIt('rejects connection without token', async () => {
    await new Promise((resolve) => {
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
    const token = jsonwebtoken_1.default.sign(
      { user: { email: 'user.ws@example.com' } },
      NEXTAUTH_SECRET,
    );
    const client = io(baseURL, {
      transports: ['websocket'],
      reconnection: false,
      timeout: 2000,
      auth: { token },
    });
    await new Promise((resolve, reject) => {
      client.on('connect_error', (...args) => reject(args[0]));
      client.on('connect', () => resolve());
    });
    // Join a test channel
    const channelId = 'chan-ws-1';
    const joinResp = await new Promise((resolve) => {
      const timer = setTimeout(() => resolve(null), 2000);
      client.emit('join:channel', { channelId }, (resp) => {
        clearTimeout(timer);
        resolve(resp);
      });
    });
    expect(joinResp?.ok).toBe(true);
    // Send message and expect broadcast
    const content = `Hello via WS ${Date.now()}`;
    const gotNew = new Promise((resolve) =>
      client.on('message:new', (...args) => resolve(args[0])),
    );
    const sendResp = await new Promise((resolve) => {
      const timer = setTimeout(() => resolve(null), 2000);
      client.emit('message:send', { channelId, content }, (resp) => {
        clearTimeout(timer);
        resolve(resp);
      });
    });
    expect(sendResp?.ok).toBe(true);
    const newMsg = await gotNew;
    expect(newMsg).toBeDefined();
    expect(newMsg.content).toBe(content);
    expect(newMsg.channelId).toBe(channelId);
    client.disconnect();
  });
});
//# sourceMappingURL=ws.gateway.e2e.spec.js.map
