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
describe('ServersController (e2e)', () => {
  let app;
  const dbFile = path.join(__dirname, '..', 'tmp', 'servers-e2e.db');
  beforeAll(async () => {
    process.env.DATABASE_URL = `file:${dbFile.replace(/\\/g, '/')}`;
    fs.mkdirSync(path.dirname(dbFile), { recursive: true });
    const moduleRef = await testing_1.Test.createTestingModule({
      imports: [prisma_module_1.PrismaModule, servers_module_1.ServersModule],
    }).compile();
    const prisma = moduleRef.get(prisma_service_1.PrismaService);
    // create required tables: User and Server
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
    // insert a user to reference as owner
    await prisma.$executeRawUnsafe(
      `INSERT INTO User (id, email, name) VALUES ('owner-1', 'owner+e2e@example.com', 'Owner');`,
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
  it('POST /servers -> 201 and GET /servers/:id -> 200', async () => {
    const payload = { name: `E2E Server ${Date.now()}`, ownerId: 'owner-1' };
    let serverId;
    await (0, supertest_1.default)(app.getHttpServer())
      .post('/servers')
      .send(payload)
      .expect(201)
      .then((res) => {
        expect(res.body).toBeDefined();
        expect(res.body.name).toBe(payload.name);
        serverId = res.body.id;
      });
    if (!serverId) throw new Error('Server ID not returned');
    await (0, supertest_1.default)(app.getHttpServer())
      .get(`/servers/${encodeURIComponent(serverId)}`)
      .expect(200)
      .then((res) => {
        expect(res.body).toBeDefined();
        expect(res.body.id).toBe(serverId);
      });
    await (0, supertest_1.default)(app.getHttpServer())
      .get('/servers')
      .expect(200)
      .then((res) => {
        expect(Array.isArray(res.body)).toBe(true);
        const found = res.body.find((s) => s.id === serverId);
        expect(found).toBeDefined();
      });
    await (0, supertest_1.default)(app.getHttpServer())
      .delete(`/servers/${encodeURIComponent(serverId)}`)
      .expect(204);
    await (0, supertest_1.default)(app.getHttpServer())
      .get(`/servers/${encodeURIComponent(serverId)}`)
      .expect(404);
  });
});
//# sourceMappingURL=servers.e2e.spec.js.map
