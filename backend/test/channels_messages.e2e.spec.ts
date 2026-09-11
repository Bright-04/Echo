import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import type { Response } from 'supertest';
import * as jwt from 'jsonwebtoken';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('ChannelsController & MessagesController (e2e)', () => {
  let app: INestApplication;
  let authToken: string;

  beforeAll(async () => {
    // Test environment defaults are set directly in jest.setup.ts

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    const prisma = moduleRef.get(PrismaService);
    // Database schema already exists, no need to create tables

    // insert a user to reference as owner
    await prisma.$executeRawUnsafe(
      `INSERT INTO "User" (id, email, name) VALUES ('owner-chan-1', 'owner+chan@example.com', 'OwnerChan');`,
    );

    // Generate JWT token for authentication
    const secret = process.env.NEXTAUTH_SECRET!;
    authToken = jwt.sign(
      { sub: 'owner-chan-1', user: { id: 'owner-chan-1', email: 'owner+chan@example.com' } },
      secret,
      { expiresIn: '1h' },
    );

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();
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

  it('Create server -> channel -> messages lifecycle', async () => {
    const serverPayload = { name: `Server ${Date.now()}` };
    let serverId: string | undefined;

    await request(app.getHttpServer())
      .post('/servers')
      .set('Authorization', `Bearer ${authToken}`)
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
      .set('Authorization', `Bearer ${authToken}`)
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
      .set('Authorization', `Bearer ${authToken}`)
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
      .set('Authorization', `Bearer ${authToken}`)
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
      .set('Authorization', `Bearer ${authToken}`)
      .expect(204);

    await request(app.getHttpServer())
      .get(`/channels/${encodeURIComponent(channelId)}/messages`)
      .set('Authorization', `Bearer ${authToken}`)
      .expect(200)
      .then((res: Response) => {
        const found = res.body.find(
          (m: Record<string, unknown>) => (m as { id?: string }).id === msgId,
        );
        expect(found).toBeUndefined();
      });
  });
});
