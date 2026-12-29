/** Logs outlive requests and are read by more people, so they must not hold credentials. */
import { ConsoleLogger, INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { clearDatabase, createTestApp, seedWorld, tokenFor } from './support/world';

describe('Logging (e2e)', () => {
  let app: INestApplication;
  let output = '';

  beforeAll(async () => {
    const record = (...args: unknown[]) => {
      output += args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ') + '\n';
      return true;
    };
    for (const method of ['log', 'info', 'debug', 'warn', 'error'] as const) {
      jest.spyOn(console, method).mockImplementation(record);
    }
    jest.spyOn(process.stdout, 'write').mockImplementation(record);
    jest.spyOn(process.stderr, 'write').mockImplementation(record);

    app = await createTestApp();
    app.useLogger(new ConsoleLogger());
    await seedWorld(app.get(PrismaService));
  });
  afterAll(async () => {
    jest.restoreAllMocks();
    await clearDatabase(app.get(PrismaService));
    await app.close();
  });

  it('records requests without tokens, secrets, emails or invite codes', async () => {
    const token = tokenFor('owner');
    const get = (path: string) =>
      request(app.getHttpServer()).get(path).set('Authorization', `Bearer ${token}`);
    await get('/users/owner@example.com').expect(200);
    await get('/invites/srv-code').expect(200);
    await get('/servers/missing').expect(404);

    expect(output).toContain('GET /users/:email 200');
    expect(output).toContain('GET /invites/:code 200');
    expect(output).toContain('GET /servers/:id 404');
    for (const secret of [
      token.slice(0, 10),
      process.env.NEXTAUTH_SECRET!.slice(0, 10),
      'owner@example.com',
      'srv-code',
    ]) {
      expect(output).not.toContain(secret);
    }
  });
});
