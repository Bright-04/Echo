/**
 * RBAC 403 Forbidden E2E Tests
 *
 * Tests that explicitly verify 403 Forbidden responses for insufficient permissions.
 * These tests run with PostgreSQL (not SQLite) to ensure real RBAC enforcement.
 */

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import * as jwt from 'jsonwebtoken';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { Role } from '@prisma/client';

describe('RBAC 403 Forbidden (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  // Test users
  let ownerUser: { id: string; email: string };
  let adminUser: { id: string; email: string };
  let memberUser: { id: string; email: string };
  let outsiderUser: { id: string; email: string };

  // Test resources
  let testServer: { id: string; name: string; ownerId: string };
  let testChannel: { id: string; name: string; serverId: string };

  // JWT tokens
  let ownerToken: string;
  let adminToken: string;
  let memberToken: string;
  let outsiderToken: string;

  beforeAll(async () => {
    process.env.DATABASE_URL = `postgresql://echo:echo@localhost:5432/echo?schema=public`;
    process.env.NEXTAUTH_SECRET = process.env.NEXTAUTH_SECRET || 'test-secret';
    // Force production mode to enable RBAC checks
    process.env.NODE_ENV = 'production';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    prisma = app.get<PrismaService>(PrismaService);

    // Clean up test data
    await prisma.message.deleteMany();
    await prisma.channel.deleteMany();
    await prisma.serverMember.deleteMany();
    await prisma.server.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    // Reset environment
    process.env.NODE_ENV = 'test';
    await app.close();
  });

  beforeEach(async () => {
    // Create test users
    ownerUser = await prisma.user.create({
      data: { email: 'owner-403@test.com', name: 'Owner User' },
    });

    adminUser = await prisma.user.create({
      data: { email: 'admin-403@test.com', name: 'Admin User' },
    });

    memberUser = await prisma.user.create({
      data: { email: 'member-403@test.com', name: 'Member User' },
    });

    outsiderUser = await prisma.user.create({
      data: { email: 'outsider-403@test.com', name: 'Outsider User' },
    });

    // Create test server
    testServer = await prisma.server.create({
      data: { name: '403 Test Server', ownerId: ownerUser.id },
    });

    // Create ServerMember records
    await prisma.serverMember.create({
      data: {
        userId: ownerUser.id,
        serverId: testServer.id,
        role: Role.OWNER,
      },
    });

    await prisma.serverMember.create({
      data: {
        userId: adminUser.id,
        serverId: testServer.id,
        role: Role.ADMIN,
      },
    });

    await prisma.serverMember.create({
      data: {
        userId: memberUser.id,
        serverId: testServer.id,
        role: Role.MEMBER,
      },
    });

    // Create test channel
    testChannel = await prisma.channel.create({
      data: {
        name: '403-test-channel',
        type: 'text',
        serverId: testServer.id,
      },
    });

    // Generate JWT tokens
    const secret = process.env.NEXTAUTH_SECRET!;
    ownerToken = jwt.sign(
      { sub: ownerUser.id, user: { id: ownerUser.id, email: ownerUser.email } },
      secret,
      { expiresIn: '1h' },
    );
    adminToken = jwt.sign(
      { sub: adminUser.id, user: { id: adminUser.id, email: adminUser.email } },
      secret,
      { expiresIn: '1h' },
    );
    memberToken = jwt.sign(
      { sub: memberUser.id, user: { id: memberUser.id, email: memberUser.email } },
      secret,
      { expiresIn: '1h' },
    );
    outsiderToken = jwt.sign(
      { sub: outsiderUser.id, user: { id: outsiderUser.id, email: outsiderUser.email } },
      secret,
      { expiresIn: '1h' },
    );
  });

  afterEach(async () => {
    // Clean up after each test
    await prisma.message.deleteMany();
    await prisma.channel.deleteMany();
    await prisma.serverMember.deleteMany();
    await prisma.server.deleteMany();
    await prisma.user.deleteMany();
  });

  describe('Server DELETE - 403 Forbidden', () => {
    it('should return 403 when ADMIN tries to delete server', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/servers/${testServer.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(403);

      expect(response.body.message).toContain('Insufficient role');

      // Verify server was NOT deleted
      const server = await prisma.server.findUnique({
        where: { id: testServer.id },
      });
      expect(server).not.toBeNull();
    });

    it('should return 403 when MEMBER tries to delete server', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/servers/${testServer.id}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .expect(403);

      expect(response.body.message).toContain('Insufficient role');
    });

    it('should return 403 when non-member tries to delete server', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/servers/${testServer.id}`)
        .set('Authorization', `Bearer ${outsiderToken}`)
        .expect(403);

      expect(response.body.message).toContain('not a member of this server');
    });
  });

  describe('Channel POST - 403 Forbidden', () => {
    it('should return 403 when MEMBER tries to create channel', async () => {
      const newChannel = {
        name: 'member-attempt-channel',
        type: 'text',
        serverId: testServer.id,
      };

      const response = await request(app.getHttpServer())
        .post('/channels')
        .set('Authorization', `Bearer ${memberToken}`)
        .send(newChannel)
        .expect(403);

      expect(response.body.message).toContain('Insufficient role');

      // Verify channel was NOT created
      const channels = await prisma.channel.findMany({
        where: { name: newChannel.name },
      });
      expect(channels).toHaveLength(0);
    });

    it('should return 403 when non-member tries to create channel', async () => {
      const newChannel = {
        name: 'outsider-attempt-channel',
        type: 'text',
        serverId: testServer.id,
      };

      const response = await request(app.getHttpServer())
        .post('/channels')
        .set('Authorization', `Bearer ${outsiderToken}`)
        .send(newChannel)
        .expect(403);

      expect(response.body.message).toContain('not a member of this server');
    });
  });

  describe('Channel DELETE - 403 Forbidden', () => {
    it('should return 403 when MEMBER tries to delete channel', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/channels/${testChannel.id}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .expect(403);

      expect(response.body.message).toContain('Insufficient role');

      // Verify channel was NOT deleted
      const channel = await prisma.channel.findUnique({
        where: { id: testChannel.id },
      });
      expect(channel).not.toBeNull();
    });

    it('should return 403 when non-member tries to delete channel', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/channels/${testChannel.id}`)
        .set('Authorization', `Bearer ${outsiderToken}`)
        .expect(403);

      expect(response.body.message).toContain('not a member of this server');
    });
  });

  describe('Authentication - 401 vs 403', () => {
    it('should return 401 when no token is provided', async () => {
      await request(app.getHttpServer()).delete(`/servers/${testServer.id}`).expect(401);
    });

    it('should return 401 when invalid token is provided', async () => {
      await request(app.getHttpServer())
        .delete(`/servers/${testServer.id}`)
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);
    });

    it('should return 403 (not 401) when valid token but insufficient role', async () => {
      // Valid token but wrong role - should be 403, not 401
      await request(app.getHttpServer())
        .delete(`/servers/${testServer.id}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .expect(403);
    });
  });

  describe('Edge Cases - 403 Forbidden', () => {
    it('should return 403 when server context cannot be determined', async () => {
      // Try to create channel without serverId - guard runs before validation
      const response = await request(app.getHttpServer())
        .post('/channels')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ name: 'no-server-channel', type: 'text' })
        .expect(403); // Guard rejects before validation

      expect(response.body.message).toContain('Server context not found for role check');
    });

    it('should return 403 for non-existent server with valid member role elsewhere', async () => {
      const fakeServerId = 'non-existent-server-id';

      const response = await request(app.getHttpServer())
        .delete(`/servers/${fakeServerId}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(403);

      expect(response.body.message).toContain('not a member of this server');
    });
  });

  describe('Role Hierarchy - 403 Enforcement', () => {
    it('should enforce strict role hierarchy for server deletion', async () => {
      // Only OWNER can delete, ADMIN cannot
      await request(app.getHttpServer())
        .delete(`/servers/${testServer.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(403);

      // MEMBER definitely cannot
      await request(app.getHttpServer())
        .delete(`/servers/${testServer.id}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .expect(403);

      // But OWNER can
      await request(app.getHttpServer())
        .delete(`/servers/${testServer.id}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(204);
    });

    it('should allow both OWNER and ADMIN to manage channels', async () => {
      const ownerChannel = {
        name: 'owner-channel',
        type: 'text',
        serverId: testServer.id,
      };

      const adminChannel = {
        name: 'admin-channel',
        type: 'text',
        serverId: testServer.id,
      };

      // OWNER can create
      await request(app.getHttpServer())
        .post('/channels')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send(ownerChannel)
        .expect(201);

      // ADMIN can create
      await request(app.getHttpServer())
        .post('/channels')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(adminChannel)
        .expect(201);

      // MEMBER cannot create
      await request(app.getHttpServer())
        .post('/channels')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ name: 'member-channel', type: 'text', serverId: testServer.id })
        .expect(403);
    });
  });
});
