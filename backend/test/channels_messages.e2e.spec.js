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
const supertest_1 = __importDefault(require('supertest'));
const path = __importStar(require('path'));
const fs = __importStar(require('fs'));
const prisma_module_1 = require('../src/prisma/prisma.module');
const prisma_service_1 = require('../src/prisma/prisma.service');
const servers_module_1 = require('../src/servers/servers.module');
const channels_module_1 = require('../src/channels/channels.module');
const messages_module_1 = require('../src/messages/messages.module');
describe('Channels & Messages (e2e)', () => {
  let app;
  const dbFile = path.join(__dirname, '..', 'tmp', 'channels-messages-e2e.db');
  beforeAll(async () => {
    process.env.DATABASE_URL = `file:${dbFile.replace(/\\/g, '/')}`;
    fs.mkdirSync(path.dirname(dbFile), { recursive: true });
    const moduleRef = await testing_1.Test.createTestingModule({
      imports: [
        prisma_module_1.PrismaModule,
        servers_module_1.ServersModule,
        channels_module_1.ChannelsModule,
        messages_module_1.MessagesModule,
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
    await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS Server (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        ownerId TEXT NOT NULL,
        createdAt DATETIME NOT NULL DEFAULT (datetime('now'))
      );`);
    await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS Channel (
        id TEXT PRIMARY KEY,
        serverId TEXT NOT NULL,
        name TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT ('text'),
        createdAt DATETIME NOT NULL DEFAULT (datetime('now'))
      );`);
    await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS Message (
        id TEXT PRIMARY KEY,
        channelId TEXT NOT NULL,
        authorId TEXT,
        content TEXT NOT NULL,
        createdAt DATETIME NOT NULL DEFAULT (datetime('now'))
      );`);
    // insert a user to reference as owner
    await prisma.$executeRawUnsafe(
      `INSERT INTO User (id, email, name) VALUES ('owner-chan-1', 'owner+chan@example.com', 'OwnerChan');`,
    );
    app = moduleRef.createNestApplication();
    await app.init();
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
  it('Create server -> channel -> messages lifecycle', async () => {
    const serverPayload = { name: `Server ${Date.now()}`, ownerId: 'owner-chan-1' };
    let serverId;
    await (0, supertest_1.default)(app.getHttpServer())
      .post('/servers')
      .send(serverPayload)
      .expect(201)
      .then((res) => {
        expect(res.body).toBeDefined();
        serverId = res.body.id;
      });
    if (!serverId) throw new Error('serverId missing');
    const channelPayload = { serverId, name: 'general' };
    let channelId;
    await (0, supertest_1.default)(app.getHttpServer())
      .post('/channels')
      .send(channelPayload)
      .expect(201)
      .then((res) => {
        expect(res.body).toBeDefined();
        channelId = res.body.id;
      });
    if (!channelId) throw new Error('channelId missing');
    const msgPayload = { authorId: 'owner-chan-1', content: 'Hello world' };
    let msgId;
    await (0, supertest_1.default)(app.getHttpServer())
      .post(`/channels/${encodeURIComponent(channelId)}/messages`)
      .send(msgPayload)
      .expect(201)
      .then((res) => {
        expect(res.body).toBeDefined();
        expect(res.body.content).toBe(msgPayload.content);
        msgId = res.body.id;
      });
    if (!msgId) throw new Error('message id missing');
    await (0, supertest_1.default)(app.getHttpServer())
      .get(`/channels/${encodeURIComponent(channelId)}/messages`)
      .expect(200)
      .then((res) => {
        expect(Array.isArray(res.body)).toBe(true);
        const found = res.body.find((m) => m.id === msgId);
        expect(found).toBeDefined();
      });
    await (0, supertest_1.default)(app.getHttpServer())
      .delete(`/messages/${encodeURIComponent(msgId)}`)
      .expect(204);
    await (0, supertest_1.default)(app.getHttpServer())
      .get(`/channels/${encodeURIComponent(channelId)}/messages`)
      .expect(200)
      .then((res) => {
        const found = res.body.find((m) => m.id === msgId);
        expect(found).toBeUndefined();
      });
  });
});
//# sourceMappingURL=channels_messages.e2e.spec.js.map
