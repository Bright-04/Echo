import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Channel Access Control (E2E)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let ownerToken: string;
  let memberToken: string;
  let outsiderToken: string;
  let serverId: string;
  let publicChannelId: string;
  let privateChannelId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);

    // Clean up test data
    await prisma.channelMember.deleteMany({});
    await prisma.channelInvite.deleteMany({});
    await prisma.message.deleteMany({});
    await prisma.channel.deleteMany({});
    await prisma.serverMember.deleteMany({});
    await prisma.serverInvite.deleteMany({});
    await prisma.server.deleteMany({});
    await prisma.user.deleteMany({});

    // Create test users
    const ownerRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'owner@test.com', password: 'pass123', username: 'owner' });
    ownerToken = ownerRes.body.token;

    const memberRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'member@test.com', password: 'pass123', username: 'member' });
    memberToken = memberRes.body.token;

    const outsiderRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'outsider@test.com', password: 'pass123', username: 'outsider' });
    outsiderToken = outsiderRes.body.token;

    // Create server
    const serverRes = await request(app.getHttpServer())
      .post('/servers')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Test Server' });
    serverId = serverRes.body.id;

    // Add member to server
    const members = await prisma.user.findMany({
      where: { username: { in: ['member', 'owner'] } },
    });
    const memberUser = members.find((u) => u.username === 'member');

    await request(app.getHttpServer())
      .post(`/servers/${serverId}/members`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ userId: memberUser!.id });

    // Create public channel
    const publicRes = await request(app.getHttpServer())
      .post('/channels')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ serverId, name: 'public', isPublic: true });
    publicChannelId = publicRes.body.id;

    // Create private channel
    const privateRes = await request(app.getHttpServer())
      .post('/channels')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ serverId, name: 'private', isPublic: false });
    privateChannelId = privateRes.body.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
  });

  describe('Channel Listing', () => {
    it('should return public channels for server members', async () => {
      const res = await request(app.getHttpServer())
        .get(`/channels?serverId=${serverId}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .expect(200);

      expect(res.body).toEqual(
        expect.arrayContaining([expect.objectContaining({ id: publicChannelId, name: 'public' })]),
      );
    });

    it('should not return private channels for non-members', async () => {
      const res = await request(app.getHttpServer())
        .get(`/channels?serverId=${serverId}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .expect(200);

      const channelIds = res.body.map((c: { id: string }) => c.id);
      expect(channelIds).not.toContain(privateChannelId);
    });

    it('should deny access to non-server members', async () => {
      await request(app.getHttpServer())
        .get(`/channels?serverId=${serverId}`)
        .set('Authorization', `Bearer ${outsiderToken}`)
        .expect(403);
    });
  });

  describe('Private Channel Access', () => {
    it('should deny access to private channel details for non-members', async () => {
      await request(app.getHttpServer())
        .get(`/channels/${privateChannelId}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .expect(403);
    });

    it('should allow access to private channel details for members', async () => {
      const members = await prisma.user.findMany({
        where: { username: 'member' },
      });
      const memberUser = members[0];

      // Add member to private channel
      await prisma.channelMember.create({
        data: {
          userId: memberUser.id,
          channelId: privateChannelId,
        },
      });

      const res = await request(app.getHttpServer())
        .get(`/channels/${privateChannelId}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .expect(200);

      expect(res.body.id).toBe(privateChannelId);
    });
  });

  describe('Channel Invites', () => {
    let inviteCode: string;

    it('should allow owner to create channel invite', async () => {
      const res = await request(app.getHttpServer())
        .post(`/channels/${privateChannelId}/invites`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ maxUses: 5 })
        .expect(201);

      expect(res.body).toHaveProperty('code');
      expect(res.body).toHaveProperty('channelId', privateChannelId);
      inviteCode = res.body.code;
    });

    it('should allow server member to join via invite', async () => {
      const res = await request(app.getHttpServer())
        .post(`/channels/join/${inviteCode}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .expect(201);

      expect(res.body.message).toContain('Successfully joined');
    });

    it('should increment invite use count', async () => {
      const invite = await prisma.channelInvite.findUnique({
        where: { code: inviteCode },
      });

      expect(invite?.uses).toBe(1);
    });

    it('should deny non-server members from joining via invite', async () => {
      await request(app.getHttpServer())
        .post(`/channels/join/${inviteCode}`)
        .set('Authorization', `Bearer ${outsiderToken}`)
        .expect(403);
    });

    it('should allow owner to revoke invite', async () => {
      await request(app.getHttpServer())
        .delete(`/channels/${privateChannelId}/invites/${inviteCode}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(204);

      const invite = await prisma.channelInvite.findUnique({
        where: { code: inviteCode },
      });
      expect(invite).toBeNull();
    });
  });

  describe('Channel Member Management', () => {
    it('should allow owner to add members directly', async () => {
      const users = await prisma.user.findMany({
        where: { username: 'member' },
      });
      const memberUser = users[0];

      // First remove existing membership
      await prisma.channelMember.deleteMany({
        where: { userId: memberUser.id, channelId: privateChannelId },
      });

      const res = await request(app.getHttpServer())
        .post(`/channels/${privateChannelId}/members`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ userId: memberUser.id })
        .expect(201);

      expect(res.body).toHaveProperty('userId', memberUser.id);
      expect(res.body).toHaveProperty('channelId', privateChannelId);
    });

    it('should list channel members', async () => {
      const res = await request(app.getHttpServer())
        .get(`/channels/${privateChannelId}/members`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(200);

      expect(res.body.length).toBeGreaterThan(0);
    });

    it('should allow owner to remove members', async () => {
      const users = await prisma.user.findMany({
        where: { username: 'member' },
      });
      const memberUser = users[0];

      await request(app.getHttpServer())
        .delete(`/channels/${privateChannelId}/members/${memberUser.id}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(204);

      const member = await prisma.channelMember.findUnique({
        where: {
          userId_channelId: {
            userId: memberUser.id,
            channelId: privateChannelId,
          },
        },
      });
      expect(member).toBeNull();
    });
  });
});
