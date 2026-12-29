/** Losing access to a channel must also cut off sockets that are already in it. */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AccessService } from '../src/common/access/access.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { clearDatabase, createTestApp, seedWorld, tokenFor, type UserId } from './support/world';
import { TestClients, type TestClient } from './support/sockets';

describe('WebSocket access revocation (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const clients = new TestClients();

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await clients.listen(app);
  });
  beforeEach(() => seedWorld(prisma));
  afterEach(() => {
    jest.restoreAllMocks();
    clients.disconnectAll();
  });
  afterAll(async () => {
    await clearDatabase(prisma);
    await app.close();
  });

  const call = (method: 'get' | 'post' | 'patch' | 'delete', path: string, userId: UserId) =>
    request(app.getHttpServer())
      [method](path)
      .set('Authorization', `Bearer ${tokenFor(userId)}`);
  const kick = (userId: UserId) =>
    call('delete', `/servers/srv/members/${userId}`, 'admin').expect(204);

  /** `sender` posts; `removed` must miss it while `sender` itself still gets it. */
  async function expectCutOff(removed: TestClient, sender: TestClient, channelId: string) {
    await sender.send('message:send', { channelId, content: 'after' });
    await sender.waitFor('message:new', { content: 'after' });
    await removed.settle();
    expect(removed.got('message:new')).toEqual([]);
    expect(removed.got('channel:removed')).toEqual([{ channelId }]);
  }

  it('stops messages to a member kicked from the server', async () => {
    const member = await clients.join('member', 'pub');
    const owner = await clients.join('owner', 'pub');
    await kick('member');
    await expectCutOff(member, owner, 'pub');
  });

  it('stops messages on every tab the kicked member has open', async () => {
    const tabs = [await clients.join('member', 'pub'), await clients.join('member', 'pub')];
    const owner = await clients.join('owner', 'pub');
    await kick('member');
    for (const tab of tabs) await expectCutOff(tab, owner, 'pub');
  });

  it('leaves everyone else connected', async () => {
    await clients.join('member', 'pub');
    const insider = await clients.join('insider', 'pub');
    const owner = await clients.join('owner', 'pub');
    await kick('member');
    await owner.send('message:send', { channelId: 'pub', content: 'after' });
    await insider.waitFor('message:new', { content: 'after' });
    expect(insider.got('channel:removed')).toEqual([]);
  });

  it('stops messages to someone removed from a private channel', async () => {
    await prisma.channelMember.create({ data: { channelId: 'priv', userId: 'admin2' } });
    const insider = await clients.join('insider', 'priv');
    const admin2 = await clients.join('admin2', 'priv');
    await call('delete', '/channels/priv/members/insider', 'admin').expect(204);
    await expectCutOff(insider, admin2, 'priv');
  });

  it('stops messages to people not invited when a channel turns private', async () => {
    const member = await clients.join('member', 'pub');
    const admin = await clients.join('admin', 'pub');
    await call('patch', '/channels/pub', 'admin').send({ isPublic: false }).expect(200);
    await expectCutOff(member, admin, 'pub');
  });

  it.each([
    ['channel', '/channels/pub'],
    ['server', '/servers/srv'],
  ])('tells people in the channel when the %s is deleted', async (_what, path) => {
    const member = await clients.join('member', 'pub');
    await call('delete', path, 'owner').expect(204);
    await member.waitFor('channel:removed', { channelId: 'pub' });
  });

  it('refuses a join that was approved just before the kick', async () => {
    const access = app.get(AccessService);
    const original = access.requireChannelAccess.bind(access);
    jest.spyOn(access, 'requireChannelAccess').mockImplementationOnce(async (...args) => {
      const approved = await original(...args);
      await kick('member');
      return approved;
    });
    const member = await clients.connect('member');
    const owner = await clients.connect('owner');
    expect(await member.send('join:channel', { channelId: 'pub' })).toMatchObject({ ok: false });
    await owner.send('message:send', { channelId: 'pub', content: 'after' });
    await member.settle();
    expect(member.got('message:new')).toEqual([]);
  });

  it('takes a kicked member out of the call', async () => {
    const member = await clients.connect('member');
    const owner = await clients.connect('owner');
    await member.send('voice:join', { channelId: 'pub' });
    await owner.send('voice:join', { channelId: 'pub' });
    await kick('member');
    await owner.waitFor('voice:user-left', { channelId: 'pub', userId: 'member' });
    const state = await call('get', '/channels/pub/voice-state', 'owner').expect(200);
    expect(state.body.participants.map((p: { userId: string }) => p.userId)).toEqual(['owner']);
  });

  it('forgets private channels, so rejoining the server does not reopen them', async () => {
    await kick('insider');
    const listed = await call('get', '/channels', 'insider').expect(200);
    expect(listed.body).toEqual([]);
    await call('post', '/invites/srv-code/join', 'insider').expect(201);
    await call('get', '/channels/priv', 'insider').expect(403);
  });
});
