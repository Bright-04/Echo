/** Call signalling only passes between two people in the same call. */
import { INestApplication } from '@nestjs/common';
import { PrismaService } from '../src/prisma/prisma.service';
import { clearDatabase, createTestApp, seedWorld } from './support/world';
import { TestClients } from './support/sockets';

describe('Voice signalling (e2e)', () => {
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
    // A dropped caller keeps their place for a moment, which the next test would inherit
    await clients.sendAll('voice:leave', { channelId: 'pub' });
    clients.disconnectAll();
  });
  afterAll(async () => {
    await clearDatabase(prisma);
    await app.close();
  });

  const SIGNALS: [string, object][] = [
    ['voice:offer', { offer: { sdp: 'x' } }],
    ['voice:answer', { answer: { sdp: 'x' } }],
    ['voice:ice-candidate', { candidate: { candidate: 'x' } }],
  ];
  const refused = { ok: false, error: 'Both users must be in this call' };

  it('tells the call who joined, and the newcomer who was there', async () => {
    const member = await clients.connect('member');
    const owner = await clients.connect('owner');
    expect(await member.send('voice:join', { channelId: 'pub' })).toEqual({ ok: true, users: [] });
    const ack = await owner.send('voice:join', { channelId: 'pub' });
    expect(ack.users).toEqual([{ userId: 'member', username: 'member' }]);
    await member.waitFor('voice:user-joined', { userId: 'owner', username: 'owner' });
    expect(owner.got('voice:user-joined')).toEqual([]);
  });

  it.each(SIGNALS)('passes %s between two people in the call', async (event, payload) => {
    const member = await clients.connect('member');
    const owner = await clients.connect('owner');
    await member.send('voice:join', { channelId: 'pub' });
    await owner.send('voice:join', { channelId: 'pub' });
    const ack = await owner.send(event, { channelId: 'pub', targetUserId: 'member', ...payload });
    expect(ack).toEqual({ ok: true });
    expect(await member.waitFor(event)).toEqual({
      channelId: 'pub',
      fromUserId: 'owner',
      ...payload,
    });
  });

  it.each(SIGNALS)('refuses %s from someone outside the call', async (event, payload) => {
    const member = await clients.connect('member');
    await member.send('voice:join', { channelId: 'pub' });
    const outsider = await clients.connect('outsider');
    const body = { channelId: 'pub', targetUserId: 'member', ...payload };
    expect(await outsider.send(event, body)).toEqual(refused);
    await member.settle();
    expect(member.got(event)).toEqual([]);
  });

  it.each(SIGNALS)('refuses %s to someone outside the call', async (event, payload) => {
    const owner = await clients.connect('owner');
    await owner.send('voice:join', { channelId: 'pub' });
    const member = await clients.join('member', 'pub');
    const body = { channelId: 'pub', targetUserId: 'member', ...payload };
    expect(await owner.send(event, body)).toEqual(refused);
    await member.settle();
    expect(member.got(event)).toEqual([]);
  });

  it.each([
    ['voice:leave', 'voice:user-left'],
    ['typing:stop', 'typing:update'],
  ])('announces nothing for %s from someone who never joined', async (event, announced) => {
    const member = await clients.connect('member');
    await member.send('voice:join', { channelId: 'pub' });
    const outsider = await clients.connect('outsider');
    await outsider.send(event, { channelId: 'pub' });
    await new Promise((resolve) => setTimeout(resolve, 100)); // typing looks up the name first
    await member.settle();
    expect(member.got(announced)).toEqual([]);
  });
});
