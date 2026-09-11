import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import type { Response } from 'supertest';
import * as jwt from 'jsonwebtoken';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('UsersController (e2e)', () => {
  let app: INestApplication;
  let authToken: string;

  beforeAll(async () => {
    // Test environment defaults are set directly in jest.setup.ts

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    // create table
    const prisma = moduleRef.get(PrismaService);
    // Database schema already exists, no need to create tables

    // Create a test user and generate token
    await prisma.user.create({
      data: { id: 'test-user-1', email: 'test@example.com', name: 'Test User' },
    });

    const secret = process.env.NEXTAUTH_SECRET!;
    authToken = jwt.sign(
      { sub: 'test-user-1', user: { id: 'test-user-1', email: 'test@example.com' } },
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
        await prisma.$executeRawUnsafe(`TRUNCATE TABLE "User" CASCADE;`);
      } catch (e) {
        // Ignore errors during cleanup
      }
      await app.close();
    }
  });

  it('POST /users -> 201 and GET /users/:email -> 200', async () => {
    const email = `e2e+${Date.now()}@example.com`;
    const payload = { email, name: 'E2E User' };

    await request(app.getHttpServer())
      .post('/users')
      .set('Authorization', `Bearer ${authToken}`)
      .send(payload)
      .expect(201)
      .then((res: Response) => {
        expect(res.body).toBeDefined();
        expect(res.body.email).toBe(email);
      });

    await request(app.getHttpServer())
      .get(`/users/${encodeURIComponent(email)}`)
      .set('Authorization', `Bearer ${authToken}`)
      .expect(200)
      .then((res: Response) => {
        expect(res.body).toBeDefined();
        expect(res.body.email).toBe(email);
      });

    // GET /users returns current user's profile
    await request(app.getHttpServer())
      .get('/users')
      .set('Authorization', `Bearer ${authToken}`)
      .expect(200)
      .then((res: Response) => {
        expect(res.body).toBeDefined();
        expect(res.body.email).toBe('test@example.com'); // The auth token user
      });

    // Users can only delete their own account, so test deleting the authenticated user
    await request(app.getHttpServer())
      .delete(`/users/${encodeURIComponent('test@example.com')}`)
      .set('Authorization', `Bearer ${authToken}`)
      .expect(204);

    await request(app.getHttpServer())
      .get(`/users/${encodeURIComponent('test@example.com')}`)
      .expect(404);
  });
});
