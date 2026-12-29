/** Changes to a message, and typing, reach the other people in the channel. */
import { INestApplication } from '@nestjs/common';
import { PrismaService } from '../src/prisma/prisma.service';
import { TestClients } from './support/sockets';
import { clearDatabase, createTestApp, seedWorld } from './support/world';

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60 * 1000);

describe('Live messages (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const clients = new TestClients();

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await clients.listen(app);
  });
  beforeEach(() => seedWorld(prisma));
  afterEach(() => clients.disconnectAll());
  afterAll(async () => {
    await clearDatabase(prisma);
    await app.close();
  });

  it('shows a deletion to everyone in the channel', async () => {
    const author = await clients.join('member', 'pub');
    const reader = await clients.join('insider', 'pub');
    expect(await author.send('message:delete', { messageId: 'pub-msg' })).toEqual({ ok: true });
    await reader.waitFor('message:deleted', { id: 'pub-msg', channelId: 'pub' });
  });

  it('allows an edit for 15 minutes, and shows it to everyone in the channel', async () => {
    const author = await clients.join('member', 'pub');
    const reader = await clients.join('insider', 'pub');
    const editAtAge = async (minutes: number, content: string) => {
      await prisma.message.update({
        where: { id: 'pub-msg' },
        data: { createdAt: minutesAgo(minutes) },
      });
      return author.send('message:edit', { messageId: 'pub-msg', content });
    };

    expect(await editAtAge(14, 'in time')).toMatchObject({ ok: true });
    await reader.waitFor('message:edited', { id: 'pub-msg', content: 'in time' });
    expect(await editAtAge(16, 'too late')).toMatchObject({ ok: false });
    expect((await prisma.message.findUnique({ where: { id: 'pub-msg' } }))?.content).toBe(
      'in time',
    );
  });

  it('clears the typing notice of someone who disconnects before it would expire', async () => {
    const writer = await clients.join('member', 'pub');
    const reader = await clients.join('insider', 'pub');
    await writer.send('typing:start', { channelId: 'pub' });
    await reader.waitFor('typing:update', { userId: 'member', isTyping: true });
    const started = Date.now();
    writer.socket.disconnect();
    await reader.waitFor('typing:update', { userId: 'member', isTyping: false });
    // One second to reconnect, against three for the notice to expire by itself
    expect(Date.now() - started).toBeLessThan(2500);
  });
});
