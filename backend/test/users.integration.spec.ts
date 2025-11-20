import { Test, TestingModule } from '@nestjs/testing';
import * as path from 'path';
import * as fs from 'fs';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { UsersService } from '../src/users/users.service';

describe('UsersService (integration)', () => {
  let module: TestingModule;
  let usersService: UsersService;
  const dbFile = path.join(__dirname, '..', 'tmp', 'test.db');

  beforeAll(async () => {
    // Use a local SQLite file for tests to avoid external Postgres dependency
    process.env.DATABASE_URL = `file:${dbFile.replace(/\\/g, '/')}`;

    // Ensure the test directory exists
    fs.mkdirSync(path.dirname(dbFile), { recursive: true });

    module = await Test.createTestingModule({
      imports: [PrismaModule],
      providers: [UsersService],
    }).compile();

    usersService = module.get<UsersService>(UsersService);

    // Ensure the `User` table exists using a lightweight SQL schema push
    const prisma = module.get(PrismaService);
    await prisma.$executeRawUnsafe(
      `CREATE TABLE IF NOT EXISTS User (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        name TEXT,
        avatarUrl TEXT,
        createdAt DATETIME NOT NULL DEFAULT (datetime('now'))
      );`,
    );
  });

  afterAll(async () => {
    if (module) {
      const prisma = module.get<PrismaService>(PrismaService);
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
