/** What a response contains, for people who are allowed to make the request. */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  clearDatabase,
  createTestApp,
  PASSWORD_HASH,
  seedWorld,
  tokenFor,
  type UserId,
} from './support/world';

describe('Privacy (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await seedWorld(prisma);
  });
  afterAll(async () => {
    await clearDatabase(prisma);
    await app.close();
  });

  const get = (path: string, userId: UserId) =>
    request(app.getHttpServer())
      .get(path)
      .set('Authorization', `Bearer ${tokenFor(userId)}`);

  it.each<[string, UserId]>([
    ['/users/insider@example.com', 'insider'],
    ['/servers', 'insider'],
    ['/servers/srv', 'insider'],
    ['/servers/srv/members', 'insider'],
    ['/channels', 'insider'],
    ['/channels/priv', 'insider'],
    ['/channels/priv/members', 'insider'],
    ['/channels/priv/messages', 'insider'],
    ['/channels/priv/invites', 'owner'],
    ['/invites/srv-code', 'insider'],
    ['/invites/servers/srv/list', 'owner'],
  ])('GET %s has no password hash', async (path, userId) => {
    const res = await get(path, userId).expect(200);
    expect(res.text).not.toContain(PASSWORD_HASH);
  });

  it.each(['/channels', '/channels?serverId=srv'])(
    'GET %s shows a private channel only to people in it',
    async (path) => {
      const idsFor = async (userId: UserId) =>
        (await get(path, userId).expect(200)).body.map((channel: { id: string }) => channel.id);
      expect(await idsFor('insider')).toEqual(['pub', 'priv']);
      expect(await idsFor('member')).toEqual(['pub']);
      expect(await idsFor('owner')).toEqual(['pub']);
    },
  );
});
