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
Object.defineProperty(exports, '__esModule', { value: true });
const testing_1 = require('@nestjs/testing');
const path = __importStar(require('path'));
const fs = __importStar(require('fs'));
const prisma_module_1 = require('../src/prisma/prisma.module');
const prisma_service_1 = require('../src/prisma/prisma.service');
const users_service_1 = require('../src/users/users.service');
describe('UsersService (integration)', () => {
  let module;
  let usersService;
  const dbFile = path.join(__dirname, '..', 'tmp', 'test.db');
  beforeAll(async () => {
    // Use a local SQLite file for tests to avoid external Postgres dependency
    process.env.DATABASE_URL = `file:${dbFile.replace(/\\/g, '/')}`;
    // Ensure the test directory exists
    fs.mkdirSync(path.dirname(dbFile), { recursive: true });
    module = await testing_1.Test.createTestingModule({
      imports: [prisma_module_1.PrismaModule],
      providers: [users_service_1.UsersService],
    }).compile();
    usersService = module.get(users_service_1.UsersService);
    // Ensure the `User` table exists using a lightweight SQL schema push
    const prisma = module.get(prisma_service_1.PrismaService);
    await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS User (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        name TEXT,
        avatarUrl TEXT,
        createdAt DATETIME NOT NULL DEFAULT (datetime('now'))
      );`);
  });
  afterAll(async () => {
    if (module) {
      const prisma = module.get(prisma_service_1.PrismaService);
      if (prisma) await prisma.$disconnect();
    }
    // cleanup db file
    try {
      fs.unlinkSync(dbFile);
    } catch (e) {
      // ignore
    }
  });
  it('creates and reads a user', async () => {
    const email = `test+${Date.now()}@example.com`;
    const created = await usersService.create({ email, name: 'Test User' });
    expect(created).toBeDefined();
    expect(created.email).toBe(email);
    const found = await usersService.findByEmail(email);
    expect(found).toBeDefined();
    expect(found?.email).toBe(email);
  });
});
//# sourceMappingURL=users.integration.spec.js.map
