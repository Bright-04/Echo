import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as jwt from 'jsonwebtoken';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Invites (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token1: string;
  let token2: string;
  let token3: string;
  let user1Id: string;
  let user2Id: string;
  let user3Id: string;
  let serverId: string;

  beforeAll(async () => {
    // Use main echo database
    process.env.DATABASE_URL = `postgresql://echo:echo@localhost:5432/echo?schema=public`;
    // Force production mode to enable RBAC checks
    process.env.NODE_ENV = 'production';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    prisma = app.get<PrismaService>(PrismaService);
    await prisma.$connect();

    // Clean up existing data
    await prisma.serverInvite.deleteMany({});
    await prisma.serverMember.deleteMany({});
    await prisma.message.deleteMany({});
    await prisma.channel.deleteMany({});
    await prisma.server.deleteMany({});
    await prisma.user.deleteMany({});

    // Create test users
    const user1 = await prisma.user.create({
      data: { email: 'owner@test.com', name: 'Owner' },
    });
    user1Id = user1.id;

    const user2 = await prisma.user.create({
      data: { email: 'admin@test.com', name: 'Admin' },
    });
    user2Id = user2.id;

    const user3 = await prisma.user.create({
      data: { email: 'member@test.com', name: 'Member' },
    });
    user3Id = user3.id;

    // Generate JWT tokens (mock NextAuth tokens)
    const secret = process.env.NEXTAUTH_SECRET || 'test-secret';
    token1 = jwt.sign({ sub: user1Id, email: user1.email }, secret);
    token2 = jwt.sign({ sub: user2Id, email: user2.email }, secret);
    token3 = jwt.sign({ sub: user3Id, email: user3.email }, secret);

    // Create a server with user1 as owner
    const serverRes = await request(app.getHttpServer())
      .post('/servers')
      .set('Authorization', `Bearer ${token1}`)
      .send({ name: 'Test Server' })
      .expect(201);
    serverId = serverRes.body.id;

    // Add user2 as admin
    await prisma.serverMember.create({
      data: {
        userId: user2Id,
        serverId,
        role: 'ADMIN',
      },
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
    // Restore test mode
    process.env.NODE_ENV = 'test';
  });

  describe('POST /invites/servers/:serverId (Create Invite)', () => {
    it('should create an invite as OWNER', async () => {
      const res = await request(app.getHttpServer())
        .post(`/invites/servers/${serverId}`)
        .set('Authorization', `Bearer ${token1}`)
        .send({})
        .expect(201);

      expect(res.body).toHaveProperty('id');
      expect(res.body).toHaveProperty('code');
      expect(res.body.code).toHaveLength(8);
      expect(res.body.serverId).toBe(serverId);
      expect(res.body.createdById).toBe(user1Id);
      expect(res.body.usesCount).toBe(0);
    });

    it('should create an invite as ADMIN', async () => {
      const res = await request(app.getHttpServer())
        .post(`/invites/servers/${serverId}`)
        .set('Authorization', `Bearer ${token2}`)
        .send({})
        .expect(201);

      expect(res.body).toHaveProperty('code');
      expect(res.body.serverId).toBe(serverId);
      expect(res.body.createdById).toBe(user2Id);
    });

    it('should create an invite with expiration date', async () => {
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const res = await request(app.getHttpServer())
        .post(`/invites/servers/${serverId}`)
        .set('Authorization', `Bearer ${token1}`)
        .send({ expiresAt })
        .expect(201);

      expect(res.body.expiresAt).toBeTruthy();
    });

    it('should create an invite with max uses', async () => {
      const res = await request(app.getHttpServer())
        .post(`/invites/servers/${serverId}`)
        .set('Authorization', `Bearer ${token1}`)
        .send({ maxUses: 5 })
        .expect(201);

      expect(res.body.maxUses).toBe(5);
      expect(res.body.usesCount).toBe(0);
    });

    it('should reject invite creation by non-member', async () => {
      await request(app.getHttpServer())
        .post(`/invites/servers/${serverId}`)
        .set('Authorization', `Bearer ${token3}`)
        .send({})
        .expect(403);
    });

    it('should reject invite creation without authentication', async () => {
      await request(app.getHttpServer()).post(`/invites/servers/${serverId}`).send({}).expect(401);
    });
  });

  describe('GET /invites/:code (Get Invite)', () => {
    let inviteCode: string;

    beforeAll(async () => {
      const res = await request(app.getHttpServer())
        .post(`/invites/servers/${serverId}`)
        .set('Authorization', `Bearer ${token1}`)
        .send({})
        .expect(201);
      inviteCode = res.body.code;
    });

    it('should get invite details by code', async () => {
      const res = await request(app.getHttpServer())
        .get(`/invites/${inviteCode}`)
        .set('Authorization', `Bearer ${token3}`)
        .expect(200);

      expect(res.body.code).toBe(inviteCode);
      expect(res.body.server).toHaveProperty('name');
      expect(res.body.createdBy).toHaveProperty('name');
    });

    it('should return 404 for non-existent invite code', async () => {
      await request(app.getHttpServer())
        .get('/invites/INVALID123')
        .set('Authorization', `Bearer ${token3}`)
        .expect(404);
    });
  });

  describe('POST /invites/:code/join (Join Server)', () => {
    let inviteCode: string;

    beforeEach(async () => {
      // Clean up user3's membership before each test
      await prisma.serverMember.deleteMany({
        where: { userId: user3Id, serverId },
      });

      const res = await request(app.getHttpServer())
        .post(`/invites/servers/${serverId}`)
        .set('Authorization', `Bearer ${token1}`)
        .send({})
        .expect(201);
      inviteCode = res.body.code;
    });

    it('should join server via invite', async () => {
      const res = await request(app.getHttpServer())
        .post(`/invites/${inviteCode}/join`)
        .set('Authorization', `Bearer ${token3}`)
        .expect(201);

      expect(res.body.userId).toBe(user3Id);
      expect(res.body.serverId).toBe(serverId);
      expect(res.body.role).toBe('MEMBER');

      // Verify invite usage count incremented
      const invite = await prisma.serverInvite.findUnique({ where: { code: inviteCode } });
      expect(invite?.usesCount).toBe(1);
    });

    it('should reject joining if already a member', async () => {
      // First join
      await request(app.getHttpServer())
        .post(`/invites/${inviteCode}/join`)
        .set('Authorization', `Bearer ${token3}`)
        .expect(201);

      // Try to join again
      await request(app.getHttpServer())
        .post(`/invites/${inviteCode}/join`)
        .set('Authorization', `Bearer ${token3}`)
        .expect(400);
    });

    it('should reject joining with expired invite', async () => {
      // Create expired invite
      const expiredInvite = await prisma.serverInvite.create({
        data: {
          serverId,
          createdById: user1Id,
          code: 'EXPIRED1',
          expiresAt: new Date(Date.now() - 1000), // expired 1 second ago
        },
      });

      await request(app.getHttpServer())
        .post(`/invites/${expiredInvite.code}/join`)
        .set('Authorization', `Bearer ${token3}`)
        .expect(400);
    });

    it('should reject joining when max uses reached', async () => {
      // Create invite with maxUses = 1
      const limitedInvite = await prisma.serverInvite.create({
        data: {
          serverId,
          createdById: user1Id,
          code: 'LIMITED1',
          maxUses: 1,
          usesCount: 1, // already reached limit
        },
      });

      await request(app.getHttpServer())
        .post(`/invites/${limitedInvite.code}/join`)
        .set('Authorization', `Bearer ${token3}`)
        .expect(400);
    });

    it('should reject joining without authentication', async () => {
      await request(app.getHttpServer()).post(`/invites/${inviteCode}/join`).expect(401);
    });
  });

  describe('DELETE /invites/:code (Delete Invite)', () => {
    let inviteCode: string;

    beforeEach(async () => {
      const res = await request(app.getHttpServer())
        .post(`/invites/servers/${serverId}`)
        .set('Authorization', `Bearer ${token1}`)
        .send({})
        .expect(201);
      inviteCode = res.body.code;
    });

    it('should delete invite as OWNER', async () => {
      await request(app.getHttpServer())
        .delete(`/invites/${inviteCode}`)
        .set('Authorization', `Bearer ${token1}`)
        .expect(204);

      // Verify invite is deleted
      const invite = await prisma.serverInvite.findUnique({ where: { code: inviteCode } });
      expect(invite).toBeNull();
    });

    it('should delete invite as ADMIN', async () => {
      await request(app.getHttpServer())
        .delete(`/invites/${inviteCode}`)
        .set('Authorization', `Bearer ${token2}`)
        .expect(204);
    });

    it('should reject deletion by non-privileged member', async () => {
      // Ensure user3 is a regular member (not privileged)
      await prisma.serverMember.deleteMany({
        where: { userId: user3Id, serverId },
      });
      await prisma.serverMember.create({
        data: {
          userId: user3Id,
          serverId,
          role: 'MEMBER',
        },
      });

      await request(app.getHttpServer())
        .delete(`/invites/${inviteCode}`)
        .set('Authorization', `Bearer ${token3}`)
        .expect(403);
    });

    it('should return 404 for non-existent invite', async () => {
      await request(app.getHttpServer())
        .delete('/invites/INVALID123')
        .set('Authorization', `Bearer ${token1}`)
        .expect(404);
    });
  });

  describe('GET /invites/servers/:serverId/invites (List Server Invites)', () => {
    beforeAll(async () => {
      // Create multiple invites
      await request(app.getHttpServer())
        .post(`/invites/servers/${serverId}`)
        .set('Authorization', `Bearer ${token1}`)
        .send({})
        .expect(201);

      await request(app.getHttpServer())
        .post(`/invites/servers/${serverId}`)
        .set('Authorization', `Bearer ${token2}`)
        .send({ maxUses: 10 })
        .expect(201);
    });

    it('should list all server invites as OWNER', async () => {
      const res = await request(app.getHttpServer())
        .get(`/invites/servers/${serverId}/list`)
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0);
      res.body.forEach((invite: Record<string, unknown>) => {
        expect(invite).toHaveProperty('code');
        expect(invite).toHaveProperty('createdBy');
        expect(invite.serverId).toBe(serverId);
      });
    });

    it('should list invites as ADMIN', async () => {
      const res = await request(app.getHttpServer())
        .get(`/invites/servers/${serverId}/list`)
        .set('Authorization', `Bearer ${token2}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
    });

    it('should reject listing by non-privileged member', async () => {
      // Ensure user3 is a regular MEMBER (not OWNER/ADMIN)
      await prisma.serverMember.deleteMany({
        where: { userId: user3Id, serverId },
      });
      await prisma.serverMember.create({
        data: {
          userId: user3Id,
          serverId,
          role: 'MEMBER',
        },
      });

      await request(app.getHttpServer())
        .get(`/invites/servers/${serverId}/list`)
        .set('Authorization', `Bearer ${token3}`)
        .expect(403);
    });
  });
});
