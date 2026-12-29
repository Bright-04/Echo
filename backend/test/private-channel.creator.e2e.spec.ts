/** Whoever makes a channel private must still be able to open it. */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { clearDatabase, createTestApp, seedWorld, tokenFor, type UserId } from './support/world';

describe('Private channel creator (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });
  beforeEach(() => seedWorld(prisma));
  afterAll(async () => {
    await clearDatabase(prisma);
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const as = (userId: UserId): [string, string] => ['Authorization', `Bearer ${tokenFor(userId)}`];
  const membersOf = async (channelId: string) =>
    (await prisma.channelMember.findMany({ where: { channelId } })).map((m) => m.userId).sort();

  async function createChannel(body: object): Promise<string> {
    const res = await http()
      .post('/channels')
      .set(...as('admin'))
      .send({ serverId: 'srv', name: 'new', ...body })
      .expect(201);
    return res.body.id;
  }

  it('lets the creator open and list a private channel they just made', async () => {
    const id = await createChannel({ isPublic: false });
    await http()
      .get(`/channels/${id}`)
      .set(...as('admin'))
      .expect(200);
    const list = await http()
      .get('/channels?serverId=srv')
      .set(...as('admin'))
      .expect(200);
    expect(list.body.map((c: { id: string }) => c.id)).toContain(id);
  });

  it('adds only the creator', async () => {
    expect(await membersOf(await createChannel({ isPublic: false }))).toEqual(['admin']);
  });

  it('adds nobody to a public channel', async () => {
    expect(await membersOf(await createChannel({}))).toEqual([]);
  });

  it('keeps access for the admin who turns a public channel private', async () => {
    await http()
      .patch('/channels/pub')
      .set(...as('admin'))
      .send({ isPublic: false })
      .expect(200);
    await http()
      .get('/channels/pub')
      .set(...as('admin'))
      .expect(200);
    expect(await membersOf('pub')).toEqual(['admin']);
  });

  it('copes with a channel going private, public, then private again', async () => {
    for (const isPublic of [false, true, false]) {
      await http()
        .patch('/channels/pub')
        .set(...as('admin'))
        .send({ isPublic })
        .expect(200);
    }
    expect(await membersOf('pub')).toEqual(['admin']);
  });

  it.each([{ name: 'renamed' }, { isPublic: false }])(
    'does not add an admin who edits an already private channel with %j',
    async (body) => {
      await http()
        .patch('/channels/priv')
        .set(...as('admin'))
        .send(body)
        .expect(200);
      expect(await membersOf('priv')).toEqual(['insider']);
    },
  );
});
