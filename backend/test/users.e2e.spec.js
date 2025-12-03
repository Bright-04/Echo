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
const users_module_1 = require('../src/users/users.module');
describe('UsersController (e2e)', () => {
  let app;
  const dbFile = path.join(__dirname, '..', 'tmp', 'e2e.db');
  beforeAll(async () => {
    process.env.DATABASE_URL = `file:${dbFile.replace(/\\/g, '/')}`;
    fs.mkdirSync(path.dirname(dbFile), { recursive: true });
    const moduleRef = await testing_1.Test.createTestingModule({
      imports: [prisma_module_1.PrismaModule, users_module_1.UsersModule],
    }).compile();
    // create table
    const prisma = moduleRef.get(prisma_service_1.PrismaService);
    await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS User (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        name TEXT,
        avatarUrl TEXT,
        createdAt DATETIME NOT NULL DEFAULT (datetime('now'))
      );`);
    app = moduleRef.createNestApplication();
    await app.init();
  });
  afterAll(async () => {
    if (app) await app.close();
    try {
      fs.unlinkSync(dbFile);
    } catch (e) {
      // best-effort cleanup — ignore errors when removing the test DB
      // log at debug level so failures are visible during development
      // eslint-disable-next-line no-console
      console.debug('Could not remove e2e DB file:', e.message ?? e);
    }
  });
  it('POST /users -> 201 and GET /users/:email -> 200', async () => {
    const email = `e2e+${Date.now()}@example.com`;
    const payload = { email, name: 'E2E User' };
    await (0, supertest_1.default)(app.getHttpServer())
      .post('/users')
      .send(payload)
      .expect(201)
      .then((res) => {
        expect(res.body).toBeDefined();
        expect(res.body.email).toBe(email);
      });
    await (0, supertest_1.default)(app.getHttpServer())
      .get(`/users/${encodeURIComponent(email)}`)
      .expect(200)
      .then((res) => {
        expect(res.body).toBeDefined();
        expect(res.body.email).toBe(email);
      });
    // list users and expect our created user to be present
    await (0, supertest_1.default)(app.getHttpServer())
      .get('/users')
      .expect(200)
      .then((res) => {
        expect(Array.isArray(res.body)).toBe(true);
        const found = res.body.find((u) => u.email === email);
        expect(found).toBeDefined();
      });
    // delete the user and ensure it's gone
    await (0, supertest_1.default)(app.getHttpServer())
      .delete(`/users/${encodeURIComponent(email)}`)
      .expect(204);
    await (0, supertest_1.default)(app.getHttpServer())
      .get(`/users/${encodeURIComponent(email)}`)
      .expect(404);
  });
});
//# sourceMappingURL=users.e2e.spec.js.map
