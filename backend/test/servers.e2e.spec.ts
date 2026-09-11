import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import type { Response } from 'supertest';
import * as jwt from 'jsonwebtoken';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('ServersController (e2e)', () => {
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
      `INSERT INTO "User" (id, email, name) VALUES ('owner-1', 'owner+e2e@example.com', 'Owner');`,
    );

    // Generate JWT token for authentication
    const secret = process.env.NEXTAUTH_SECRET!;
    authToken = jwt.sign(
      { sub: 'owner-1', user: { id: 'owner-1', email: 'owner+e2e@example.com' } },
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
      // Clean up test data (in reverse order of dependencies)
      try {
        await prisma.$executeRawUnsafe(
          `TRUNCATE TABLE "server_members", "Server", "User" CASCADE;`,
        );
      } catch (e) {
        // Ignore errors during cleanup
      }
      await app.close();
    }
  });

  it('POST /servers -> 201 and GET /servers/:id -> 200', async () => {
    const payload = { name: `E2E Server ${Date.now()}` };

    let serverId: string | undefined;

    await request(app.getHttpServer())
      .post('/servers')
      .set('Authorization', `Bearer ${authToken}`)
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
      .set('Authorization', `Bearer ${authToken}`)
      .expect(200)
      .then((res: Response) => {
        expect(res.body).toBeDefined();
        expect(res.body.id).toBe(serverId);
      });

    await request(app.getHttpServer())
      .get('/servers')
      .set('Authorization', `Bearer ${authToken}`)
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
      .set('Authorization', `Bearer ${authToken}`)
      .expect(204);

    await request(app.getHttpServer())
      .get(`/servers/${encodeURIComponent(serverId)}`)
      .set('Authorization', `Bearer ${authToken}`)
      .expect(404);
  });
});
