import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { Response } from 'supertest';
import * as path from 'path';
import * as fs from 'fs';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { ServersModule } from '../src/servers/servers.module';

describe('ServersController (e2e)', () => {
  let app: INestApplication;
  const dbFile = path.join(__dirname, '..', 'tmp', 'servers-e2e.db');

  beforeAll(async () => {
    process.env.DATABASE_URL = `file:${dbFile.replace(/\\/g, '/')}`;
    fs.mkdirSync(path.dirname(dbFile), { recursive: true });

    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, ServersModule],
    }).compile();

    const prisma = moduleRef.get(PrismaService);
    // create required tables: User and Server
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
      `CREATE TABLE IF NOT EXISTS Server (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        ownerId TEXT NOT NULL,
        createdAt DATETIME NOT NULL DEFAULT (datetime('now'))
      );`,
    );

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
      console.debug('Could not remove e2e DB file:', (e as Error).message ?? e);
    }
  });

  it('POST /servers -> 201 and GET /servers/:id -> 200', async () => {
    const payload = { name: `E2E Server ${Date.now()}`, ownerId: 'owner-1' };

    let serverId: string | undefined;

    await request(app.getHttpServer())
      .post('/servers')
      .send(payload)
      .expect(201)
      .then((res: Response) => {
        expect(res.body).toBeDefined();
        expect(res.body.name).toBe(payload.name);
        serverId = res.body.id;
      });

    if (!serverId) throw new Error('Server ID not returned');

    await request(app.getHttpServer())
      .get(`/servers/${encodeURIComponent(serverId)}`)
      .expect(200)
      .then((res: Response) => {
        expect(res.body).toBeDefined();
        expect(res.body.id).toBe(serverId);
      });

    await request(app.getHttpServer())
      .get('/servers')
      .expect(200)
      .then((res: Response) => {
        expect(Array.isArray(res.body)).toBe(true);
        const found = res.body.find(
          (s: Record<string, unknown>) => (s as { id?: string }).id === serverId,
        );
        expect(found).toBeDefined();
      });

    await request(app.getHttpServer())
      .delete(`/servers/${encodeURIComponent(serverId)}`)
      .expect(204);

    await request(app.getHttpServer())
      .get(`/servers/${encodeURIComponent(serverId)}`)
      .expect(404);
  });
});
