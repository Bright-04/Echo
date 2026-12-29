/** GET /channels/:id/messages returns the newest page, oldest message first. */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { clearDatabase, createTestApp, seedWorld, tokenFor } from './support/world';

type Page = { items: { id: string }[]; nextCursor: string | null };

describe('Message pagination (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });
  beforeEach(async () => {
    await seedWorld(prisma);
    await prisma.message.deleteMany({ where: { channelId: 'pub' } });
  });
  afterAll(async () => {
    await clearDatabase(prisma);
    await app.close();
  });

  const get = (query = '') =>
    request(app.getHttpServer())
      .get(`/channels/pub/messages${query}`)
      .set('Authorization', `Bearer ${tokenFor('member')}`);

  async function page(query = ''): Promise<{ ids: string[]; nextCursor: string | null }> {
    const res = await get(query).expect(200);
    const body = res.body as Page;
    return { ids: body.items.map((m) => m.id), nextCursor: body.nextCursor };
  }

  /** m01 is the oldest. Pass `sameInstant` to give every message one timestamp. */
  async function seedMessages(count: number, sameInstant = false): Promise<void> {
    await prisma.message.createMany({
      data: Array.from({ length: count }, (_, i) => ({
        id: `m${String(i + 1).padStart(2, '0')}`,
        channelId: 'pub',
        authorId: 'member',
        content: `message ${i + 1}`,
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, sameInstant ? 0 : i)),
      })),
    });
  }

  it('returns an empty page for an empty channel', async () => {
    expect(await page()).toEqual({ ids: [], nextCursor: null });
  });

  it('returns the 50 newest by default', async () => {
    await seedMessages(60);
    const { ids, nextCursor } = await page();
    expect(ids).toHaveLength(50);
    expect([ids[0], ids[49]]).toEqual(['m11', 'm60']);
    expect(nextCursor).toBe('m11');
  });

  it('walks back to the first message without gaps or repeats', async () => {
    await seedMessages(5);
    expect(await page('?limit=2')).toEqual({ ids: ['m04', 'm05'], nextCursor: 'm04' });
    expect(await page('?limit=2&before=m04')).toEqual({ ids: ['m02', 'm03'], nextCursor: 'm02' });
    expect(await page('?limit=2&before=m02')).toEqual({ ids: ['m01'], nextCursor: null });
  });

  it('has no next cursor when the page exactly reaches the start', async () => {
    await seedMessages(2);
    expect(await page('?limit=2')).toEqual({ ids: ['m01', 'm02'], nextCursor: null });
  });

  it('does not skip messages that share a timestamp', async () => {
    await seedMessages(3, true);
    expect(await page('?limit=2')).toEqual({ ids: ['m02', 'm03'], nextCursor: 'm02' });
    expect(await page('?limit=2&before=m02')).toEqual({ ids: ['m01'], nextCursor: null });
  });

  it('leaves out deleted messages, and still accepts one as the cursor', async () => {
    await seedMessages(4);
    await prisma.message.update({ where: { id: 'm03' }, data: { isDeleted: true } });
    expect((await page()).ids).toEqual(['m01', 'm02', 'm04']);
    expect((await page('?before=m03')).ids).toEqual(['m01', 'm02']);
  });

  it.each(['?limit=0', '?limit=101', '?limit=abc', '?before=missing'])(
    'rejects %s',
    async (query) => {
      await get(query).expect(400);
    },
  );

  it('rejects a cursor from another channel', async () => {
    await get('?before=priv-msg').expect(400);
  });
});
