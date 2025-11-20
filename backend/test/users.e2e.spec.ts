import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { Response } from 'supertest';
import * as path from 'path';
import * as fs from 'fs';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { UsersModule } from '../src/users/users.module';

describe('UsersController (e2e)', () => {
  let app: INestApplication;
  const dbFile = path.join(__dirname, '..', 'tmp', 'e2e.db');

  beforeAll(async () => {
    process.env.DATABASE_URL = `file:${dbFile.replace(/\\/g, '/')}`;
    fs.mkdirSync(path.dirname(dbFile), { recursive: true });

    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, UsersModule],
    }).compile();

    // create table
    const prisma = moduleRef.get(PrismaService);
    await prisma.$executeRawUnsafe(
      `CREATE TABLE IF NOT EXISTS User (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        name TEXT,
        avatarUrl TEXT,
        createdAt DATETIME NOT NULL DEFAULT (datetime('now'))
      );`,
    );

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
      console.debug('Could not remove e2e DB file:', (e as Error).message ?? e);
    }
  });

  it('POST /users -> 201 and GET /users/:email -> 200', async () => {
    const email = `e2e+${Date.now()}@example.com`;
    const payload = { email, name: 'E2E User' };

    await request(app.getHttpServer())
      .post('/users')
      .send(payload)
      .expect(201)
      .then((res: Response) => {
        expect(res.body).toBeDefined();
        expect(res.body.email).toBe(email);
      });

    await request(app.getHttpServer())
      .get(`/users/${encodeURIComponent(email)}`)
      .expect(200)
      .then((res: Response) => {
        expect(res.body).toBeDefined();
        expect(res.body.email).toBe(email);
      });

    // list users and expect our created user to be present
    await request(app.getHttpServer())
      .get('/users')
      .expect(200)
      .then((res: Response) => {
        expect(Array.isArray(res.body)).toBe(true);
        const found = res.body.find(
          (u: Record<string, unknown>) => (u as { email?: string }).email === email,
        );
        expect(found).toBeDefined();
      });

    // delete the user and ensure it's gone
    await request(app.getHttpServer())
      .delete(`/users/${encodeURIComponent(email)}`)
      .expect(204);

    await request(app.getHttpServer())
      .get(`/users/${encodeURIComponent(email)}`)
      .expect(404);
  });
});
