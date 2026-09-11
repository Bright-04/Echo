import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import * as jwt from 'jsonwebtoken';

describe('JwtAuthGuard (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    // Test environment defaults are set directly in jest.setup.ts
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('/health (GET) should return 200', async () => {
    await request(app.getHttpServer()).get('/health').expect(200);
  });

  it('/api/protected should 401 without token', async () => {
    await request(app.getHttpServer()).get('/api/protected').expect(401);
  });

  it('/api/protected should return user payload with valid token', async () => {
    const token = jwt.sign(
      { sub: 'test-user-id', email: 'test@example.com', user: { email: 'test@example.com' } },
      process.env.NEXTAUTH_SECRET!,
      {
        expiresIn: '1h',
      },
    );

    const res = await request(app.getHttpServer())
      .get('/api/protected')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body).toBeDefined();
    expect(res.body.ok).toBe(true);
    expect(res.body.user).toBeDefined();
  });
});
