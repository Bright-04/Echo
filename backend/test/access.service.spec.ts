/** AccessService rules, checked against a real database. */
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AccessModule } from '../src/common/access/access.module';
import { AccessService } from '../src/common/access/access.service';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { clearDatabase, seedWorld } from './support/world';

describe('AccessService', () => {
  let module: TestingModule;
  let access: AccessService;
  let prisma: PrismaService;

  beforeAll(async () => {
    module = await Test.createTestingModule({ imports: [AccessModule, PrismaModule] }).compile();
    access = module.get(AccessService);
    prisma = module.get(PrismaService);
    await seedWorld(prisma);
  });
  afterAll(async () => {
    await clearDatabase(prisma);
    await module.close();
  });

  describe('requireServerMember', () => {
    it('returns the membership', async () => {
      await expect(access.requireServerMember('admin', 'srv')).resolves.toMatchObject({
        userId: 'admin',
        serverId: 'srv',
        role: 'ADMIN',
      });
    });

    it('is forbidden for a non-member', async () => {
      await expect(access.requireServerMember('outsider', 'srv')).rejects.toThrow(
        new ForbiddenException('You are not a member of this server'),
      );
    });

    it('is not found for a missing server', async () => {
      await expect(access.requireServerMember('owner', 'nope')).rejects.toThrow(
        new NotFoundException('Server not found'),
      );
    });
  });

  describe('requireServerRole', () => {
    it.each([
      ['owner', 'OWNER'],
      ['owner', 'ADMIN'],
      ['admin', 'ADMIN'],
      ['member', 'MEMBER'],
    ] as const)('%s satisfies %s', async (userId, minimum) => {
      await expect(access.requireServerRole(userId, 'srv', minimum)).resolves.toMatchObject({
        userId,
      });
    });

    it.each([
      ['admin', 'OWNER'],
      ['member', 'ADMIN'],
    ] as const)('%s does not satisfy %s', async (userId, minimum) => {
      await expect(access.requireServerRole(userId, 'srv', minimum)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('requireOutranks', () => {
    it.each([
      ['owner', 'admin', true],
      ['admin', 'member', true],
      ['admin', 'admin2', false],
      ['admin', 'owner', false],
      ['owner', 'owner', false],
    ])('%s over %s -> %s', async (actorId, targetId, allowed) => {
      const actor = await access.requireServerMember(actorId, 'srv');
      const attempt = access.requireOutranks(actor, targetId);
      if (allowed) await expect(attempt).resolves.toMatchObject({ userId: targetId });
      else await expect(attempt).rejects.toThrow(ForbiddenException);
    });

    it('is not found when the target is not in the server', async () => {
      const actor = await access.requireServerMember('owner', 'srv');
      await expect(access.requireOutranks(actor, 'outsider')).rejects.toThrow(NotFoundException);
    });
  });

  describe('requireChannelAccess', () => {
    it('lets any server member into a public channel', async () => {
      const { channel, membership } = await access.requireChannelAccess('member', 'pub');
      expect(channel).toMatchObject({ id: 'pub', serverId: 'srv' });
      expect(membership.userId).toBe('member');
    });

    it('lets a channel member into a private channel', async () => {
      await expect(access.requireChannelAccess('insider', 'priv')).resolves.toBeDefined();
    });

    it.each(['member', 'admin', 'owner'])('keeps %s out of a private channel', async (userId) => {
      await expect(access.requireChannelAccess(userId, 'priv')).rejects.toThrow(
        new ForbiddenException('You do not have access to this private channel'),
      );
    });

    it('keeps out a channel member who has left the server', async () => {
      await prisma.channelMember.create({ data: { channelId: 'priv', userId: 'outsider' } });
      await expect(access.requireChannelAccess('outsider', 'priv')).rejects.toThrow(
        new ForbiddenException('You are not a member of this server'),
      );
    });

    it('is not found for a missing channel', async () => {
      await expect(access.requireChannelAccess('owner', 'nope')).rejects.toThrow(
        new NotFoundException('Channel not found'),
      );
    });
  });

  describe('requireChannelManage', () => {
    it('lets an admin manage a private channel they are not in', async () => {
      const { channel } = await access.requireChannelManage('admin', 'priv');
      expect(channel.id).toBe('priv');
    });

    it('is forbidden for a plain member of the channel', async () => {
      await expect(access.requireChannelManage('insider', 'priv')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('is forbidden for the owner of a different server', async () => {
      await expect(access.requireChannelManage('outsider', 'pub')).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('canManageMessage', () => {
    const message = { authorId: 'member', channelId: 'pub' };

    it.each([
      ['member', true],
      ['admin', true],
      ['owner', true],
      ['insider', false],
      ['outsider', false],
    ])('%s -> %s', async (userId, allowed) => {
      await expect(access.canManageMessage(userId, message)).resolves.toBe(allowed);
    });
  });
});
