import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as jwt from 'jsonwebtoken';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/prisma/prisma.service';

/**
 * One server with every kind of caller, plus a second server owned by the
 * outsider so cross-server attacks have somewhere to start from.
 *
 * - owner, admin, admin2, member, insider belong to `srv`
 * - insider is the only member of the private channel
 * - outsider owns `srv-other` and has no relation to `srv`
 */
export const PASSWORD_HASH = '$2b$10$abcdefghijklmnopqrstuuJ9Zz0Zz0Zz0Zz0Zz0Zz0Zz0Zz0Zz0Zz';

const USERS = ['owner', 'admin', 'admin2', 'member', 'insider', 'outsider'] as const;
export type UserId = (typeof USERS)[number];

export async function createTestApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.init();
  return app;
}

export function tokenFor(userId: UserId): string {
  return jwt.sign({ sub: userId }, process.env.NEXTAUTH_SECRET!, { expiresIn: '1h' });
}

export async function clearDatabase(prisma: PrismaService): Promise<void> {
  // Servers, channels, messages, attachments, members and invites all cascade from User.
  await prisma.user.deleteMany();
}

export async function seedWorld(prisma: PrismaService): Promise<void> {
  await clearDatabase(prisma);
  await prisma.user.createMany({
    data: USERS.map((id) => ({
      id,
      email: `${id}@example.com`,
      username: id,
      name: id,
      password: PASSWORD_HASH,
    })),
  });
  await prisma.server.createMany({
    data: [
      { id: 'srv', name: 'Main', ownerId: 'owner' },
      { id: 'srv-other', name: 'Other', ownerId: 'outsider' },
    ],
  });
  await prisma.serverMember.createMany({
    data: [
      { serverId: 'srv', userId: 'owner', role: 'OWNER' },
      { serverId: 'srv', userId: 'admin', role: 'ADMIN' },
      { serverId: 'srv', userId: 'admin2', role: 'ADMIN' },
      { serverId: 'srv', userId: 'member', role: 'MEMBER' },
      { serverId: 'srv', userId: 'insider', role: 'MEMBER' },
      { serverId: 'srv-other', userId: 'outsider', role: 'OWNER' },
    ],
  });
  await prisma.channel.createMany({
    data: [
      { id: 'pub', serverId: 'srv', name: 'general', isPublic: true, voiceEnabled: true },
      { id: 'priv', serverId: 'srv', name: 'staff', isPublic: false, voiceEnabled: true },
      { id: 'other-chan', serverId: 'srv-other', name: 'general', isPublic: true },
    ],
  });
  await prisma.channelMember.create({ data: { channelId: 'priv', userId: 'insider' } });
  await prisma.message.createMany({
    data: [
      { id: 'pub-msg', channelId: 'pub', authorId: 'member', content: 'hello' },
      { id: 'priv-msg', channelId: 'priv', authorId: 'insider', content: 'secret' },
    ],
  });
  await prisma.attachment.create({
    data: {
      id: 'priv-att',
      messageId: 'priv-msg',
      filename: 'plan.txt',
      url: 'http://localhost:4000/uploads/attachments/does-not-exist.txt',
      mimeType: 'text/plain',
      size: 1,
    },
  });
  await prisma.channelInvite.create({
    data: { code: 'priv-code', channelId: 'priv', createdBy: 'owner' },
  });
  await prisma.serverInvite.create({
    data: { code: 'srv-code', serverId: 'srv', createdById: 'owner' },
  });
}
