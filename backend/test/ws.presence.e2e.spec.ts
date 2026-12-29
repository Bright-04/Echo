/** Who is online is only visible to people who share a server. */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { clearDatabase, createTestApp, seedWorld, tokenFor } from './support/world';
import { TestClients, type TestClient } from './support/sockets';

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('Presence (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const clients = new TestClients();

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await clients.listen(app);
  });
  beforeEach(() => seedWorld(prisma));
  afterEach(async () => {
    clients.disconnectAll();
    await pause(1200); // Longer than the offline grace period, so no test inherits who is online
  });
  afterAll(async () => {
    await clearDatabase(prisma);
    await app.close();
  });

  const seenBy = (client: TestClient) => client.got('presence:update').map((p) => p.userId);

  it('tells people who share a server, and nobody else', async () => {
    const owner = await clients.connect('owner');
    const outsider = await clients.connect('outsider');
    await clients.connect('member');
    await owner.waitFor('presence:update', { userId: 'member', status: 'online' });
    await pause(200);
    expect(seenBy(outsider)).not.toContain('member');
    expect(seenBy(outsider)).not.toContain('owner');
  });

  it('tells a new connection who is already online in their servers only', async () => {
    await clients.connect('owner');
    await clients.connect('outsider');
    const member = await clients.connect('member');
    await member.waitFor('presence:update', { userId: 'owner', status: 'online' });
    await pause(200);
    expect(seenBy(member)).not.toContain('outsider');
  });

  it('goes offline once the last tab closes', async () => {
    const owner = await clients.connect('owner');
    const outsider = await clients.connect('outsider');
    const first = await clients.connect('member');
    const second = await clients.connect('member');
    const offline = { userId: 'member', status: 'offline' };

    first.socket.disconnect();
    await pause(1200);
    expect(owner.got('presence:update')).not.toContainEqual(expect.objectContaining(offline));

    second.socket.disconnect();
    await owner.waitFor('presence:update', offline);
    await outsider.settle();
    expect(seenBy(outsider)).not.toContain('member');
  });

  it('introduces a new member and the people already online to each other', async () => {
    const owner = await clients.connect('owner');
    const outsider = await clients.connect('outsider');
    await pause(200);
    expect(seenBy(owner)).not.toContain('outsider');
    await request(app.getHttpServer())
      .post('/invites/srv-code/join')
      .set('Authorization', `Bearer ${tokenFor('outsider')}`)
      .expect(201);
    await owner.waitFor('presence:update', { userId: 'outsider', status: 'online' });
    await outsider.waitFor('presence:update', { userId: 'owner', status: 'online' });
  });
});
