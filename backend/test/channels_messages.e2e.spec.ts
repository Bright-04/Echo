import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { Response } from 'supertest';
import * as path from 'path';
import * as fs from 'fs';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { ServersModule } from '../src/servers/servers.module';
import { ChannelsModule } from '../src/channels/channels.module';
import { MessagesModule } from '../src/messages/messages.module';

describe('Channels & Messages (e2e)', () => {
  let app: INestApplication;
  const dbFile = path.join(__dirname, '..', 'tmp', 'channels-messages-e2e.db');

  beforeAll(async () => {
    process.env.DATABASE_URL = `file:${dbFile.replace(/\\/g, '/')}`;
    fs.mkdirSync(path.dirname(dbFile), { recursive: true });

    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, ServersModule, ChannelsModule, MessagesModule],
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
      `CREATE TABLE IF NOT EXISTS Server (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        ownerId TEXT NOT NULL,
        createdAt DATETIME NOT NULL DEFAULT (datetime('now'))
      );`,
    );

    await prisma.$executeRawUnsafe(
      `CREATE TABLE IF NOT EXISTS Channel (
        id TEXT PRIMARY KEY,
        serverId TEXT NOT NULL,
        name TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT ('text'),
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
      console.debug('Could not remove e2e DB file:', (e as Error).message ?? e);
    }
  });

  it('Create server -> channel -> messages lifecycle', async () => {
    const serverPayload = { name: `Server ${Date.now()}`, ownerId: 'owner-chan-1' };
    let serverId: string | undefined;

    await request(app.getHttpServer())
      .post('/servers')
      .send(serverPayload)
      .expect(201)
      .then((res: Response) => {
        expect(res.body).toBeDefined();
        serverId = res.body.id;
      });

    if (!serverId) throw new Error('serverId missing');

    const channelPayload = { serverId, name: 'general' };
    let channelId: string | undefined;

    await request(app.getHttpServer())
      .post('/channels')
      .send(channelPayload)
      .expect(201)
      .then((res: Response) => {
        expect(res.body).toBeDefined();
        channelId = res.body.id;
      });

    if (!channelId) throw new Error('channelId missing');

    const msgPayload = { authorId: 'owner-chan-1', content: 'Hello world' };
    let msgId: string | undefined;

    await request(app.getHttpServer())
      .post(`/channels/${encodeURIComponent(channelId)}/messages`)
      .send(msgPayload)
      .expect(201)
      .then((res: Response) => {
        expect(res.body).toBeDefined();
        expect(res.body.content).toBe(msgPayload.content);
        msgId = res.body.id;
      });

    if (!msgId) throw new Error('message id missing');

    await request(app.getHttpServer())
      .get(`/channels/${encodeURIComponent(channelId)}/messages`)
      .expect(200)
      .then((res: Response) => {
        expect(Array.isArray(res.body)).toBe(true);
        const found = res.body.find(
          (m: Record<string, unknown>) => (m as { id?: string }).id === msgId,
        );
        expect(found).toBeDefined();
      });

    await request(app.getHttpServer())
      .delete(`/messages/${encodeURIComponent(msgId)}`)
      .expect(204);

    await request(app.getHttpServer())
      .get(`/channels/${encodeURIComponent(channelId)}/messages`)
      .expect(200)
      .then((res: Response) => {
        const found = res.body.find(
          (m: Record<string, unknown>) => (m as { id?: string }).id === msgId,
        );
        expect(found).toBeUndefined();
      });
  });
});
