import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import * as jwt from 'jsonwebtoken';
import * as path from 'path';
import * as fs from 'fs';

describe('File Upload E2E Tests', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authToken: string;
  let userId: string;
  let messageId: string;
  let channelId: string;
  let serverId: string;

  const secret = process.env.TEST_NEXTAUTH_SECRET || process.env.NEXTAUTH_SECRET || 'test-secret';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }));
    await app.init();

    prisma = app.get<PrismaService>(PrismaService);

    // Create test user
    const user = await prisma.user.create({
      data: {
        email: 'upload-test@example.com',
        name: 'Upload Test User',
        username: 'uploadtester',
      },
    });
    userId = user.id;

    // Create test server with user as owner
    const server = await prisma.server.create({
      data: {
        name: 'Upload Test Server',
        ownerId: userId,
      },
    });
    serverId = server.id;

    // Add user as server member
    await prisma.serverMember.create({
      data: {
        userId,
        serverId,
        role: 'OWNER',
      },
    });

    // Create test channel
    const channel = await prisma.channel.create({
      data: {
        name: 'test-uploads',
        serverId,
      },
    });
    channelId = channel.id;

    // Create test message
    const message = await prisma.message.create({
      data: {
        content: 'Test message for attachments',
        channelId,
        authorId: userId,
      },
    });
    messageId = message.id;

    // Generate JWT token
    authToken = jwt.sign(
      {
        sub: userId,
        email: user.email,
        username: user.username,
        isAdmin: false,
      },
      secret,
      { expiresIn: '1h' },
    );
  });

  afterAll(async () => {
    // Cleanup
    await prisma.attachment.deleteMany({});
    await prisma.message.deleteMany({});
    await prisma.channel.deleteMany({});
    await prisma.serverMember.deleteMany({});
    await prisma.server.deleteMany({});
    await prisma.user.deleteMany({});
    await app.close();
  });

  describe('POST /users/:id/avatar', () => {
    it('should upload avatar successfully', async () => {
      // Create a test image buffer
      const testImagePath = path.join(__dirname, 'fixtures', 'test-avatar.png');
      let imageBuffer: Buffer;

      // If test fixture doesn't exist, create a minimal PNG
      if (fs.existsSync(testImagePath)) {
        imageBuffer = fs.readFileSync(testImagePath);
      } else {
        // Minimal 1x1 PNG image (base64 decoded)
        imageBuffer = Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
          'base64',
        );
      }

      const response = await request(app.getHttpServer())
        .post(`/users/${userId}/avatar`)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', imageBuffer, 'avatar.png')
        .expect(201);

      expect(response.body).toHaveProperty('message', 'Avatar uploaded successfully');
      expect(response.body).toHaveProperty('avatarUrl');
      expect(response.body.avatarUrl).toContain('avatars/');

      // Verify user record was updated
      const updatedUser = await prisma.user.findUnique({ where: { id: userId } });
      expect(updatedUser?.avatarUrl).toBe(response.body.avatarUrl);
    });

    it('should reject upload without authentication', async () => {
      const imageBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64',
      );

      await request(app.getHttpServer())
        .post(`/users/${userId}/avatar`)
        .attach('file', imageBuffer, 'avatar.png')
        .expect(401);
    });

    it('should reject upload for different user', async () => {
      const otherUser = await prisma.user.create({
        data: {
          email: 'other-upload@example.com',
          name: 'Other User',
          username: 'otheruser',
        },
      });

      const imageBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64',
      );

      await request(app.getHttpServer())
        .post(`/users/${otherUser.id}/avatar`)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', imageBuffer, 'avatar.png')
        .expect(403);

      await prisma.user.delete({ where: { id: otherUser.id } });
    });

    it('should reject non-image file', async () => {
      const textBuffer = Buffer.from('This is not an image', 'utf-8');

      const response = await request(app.getHttpServer())
        .post(`/users/${userId}/avatar`)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', textBuffer, 'document.txt')
        .expect(400);

      expect(response.body.message).toContain('not allowed');
    });

    it('should reject file exceeding size limit', async () => {
      // Create a buffer larger than 5MB
      const largeBuffer = Buffer.alloc(6 * 1024 * 1024);

      const response = await request(app.getHttpServer())
        .post(`/users/${userId}/avatar`)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', largeBuffer, 'large.png')
        .expect(400);

      expect(response.body.message).toContain('exceeds maximum');
    });
  });

  describe('POST /messages/:id/attachments', () => {
    it('should upload attachment successfully', async () => {
      const imageBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64',
      );

      const response = await request(app.getHttpServer())
        .post(`/messages/${messageId}/attachments`)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', imageBuffer, 'attachment.png')
        .expect(201);

      expect(response.body).toHaveProperty('message', 'Attachment uploaded successfully');
      expect(response.body).toHaveProperty('attachment');
      expect(response.body.attachment).toHaveProperty('url');
      expect(response.body.attachment).toHaveProperty('filename');
      expect(response.body.attachment).toHaveProperty('mimeType', 'image/png');
      expect(response.body.attachment).toHaveProperty('size');
      expect(response.body.attachment).toHaveProperty('messageId', messageId);
    });

    it('should reject attachment upload for non-author', async () => {
      const otherUser = await prisma.user.create({
        data: {
          email: 'other-attach@example.com',
          name: 'Other Attach User',
          username: 'otherattacher',
        },
      });

      const otherToken = jwt.sign(
        {
          sub: otherUser.id,
          email: otherUser.email,
          username: otherUser.username,
          isAdmin: false,
        },
        secret,
        { expiresIn: '1h' },
      );

      const imageBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64',
      );

      await request(app.getHttpServer())
        .post(`/messages/${messageId}/attachments`)
        .set('Authorization', `Bearer ${otherToken}`)
        .attach('file', imageBuffer, 'attachment.png')
        .expect(403);

      await prisma.user.delete({ where: { id: otherUser.id } });
    });

    it('should allow PDF attachments', async () => {
      const pdfBuffer = Buffer.from('%PDF-1.4 mock pdf content');

      const response = await request(app.getHttpServer())
        .post(`/messages/${messageId}/attachments`)
        .set('Authorization', `Bearer ${authToken}`)
        .field('mimeType', 'application/pdf')
        .attach('file', pdfBuffer, 'document.pdf')
        .expect(201);

      expect(response.body.attachment).toHaveProperty('mimeType', 'application/pdf');
    });
  });

  describe('GET /messages/:id/attachments', () => {
    it('should list all attachments for a message', async () => {
      const response = await request(app.getHttpServer())
        .get(`/messages/${messageId}/attachments`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
      expect(response.body[0]).toHaveProperty('url');
      expect(response.body[0]).toHaveProperty('filename');
    });

    it('should reject non-member access', async () => {
      const outsider = await prisma.user.create({
        data: {
          email: 'outsider@example.com',
          name: 'Outsider',
          username: 'outsider',
        },
      });

      const outsiderToken = jwt.sign(
        {
          sub: outsider.id,
          email: outsider.email,
          username: outsider.username,
          isAdmin: false,
        },
        secret,
        { expiresIn: '1h' },
      );

      await request(app.getHttpServer())
        .get(`/messages/${messageId}/attachments`)
        .set('Authorization', `Bearer ${outsiderToken}`)
        .expect(403);

      await prisma.user.delete({ where: { id: outsider.id } });
    });
  });

  describe('DELETE /attachments/:id', () => {
    it('should delete attachment as author', async () => {
      // Create attachment to delete
      const attachment = await prisma.attachment.create({
        data: {
          messageId,
          filename: 'to-delete.png',
          url: 'http://localhost:4000/uploads/attachments/to-delete.png',
          mimeType: 'image/png',
          size: 1024,
        },
      });

      await request(app.getHttpServer())
        .delete(`/attachments/${attachment.id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(204);

      const deleted = await prisma.attachment.findUnique({ where: { id: attachment.id } });
      expect(deleted).toBeNull();
    });

    it('should reject delete by non-author non-admin', async () => {
      const attachment = await prisma.attachment.create({
        data: {
          messageId,
          filename: 'protected.png',
          url: 'http://localhost:4000/uploads/attachments/protected.png',
          mimeType: 'image/png',
          size: 1024,
        },
      });

      const outsider = await prisma.user.create({
        data: {
          email: 'delete-outsider@example.com',
          name: 'Delete Outsider',
          username: 'deleteoutsider',
        },
      });

      const outsiderToken = jwt.sign(
        {
          sub: outsider.id,
          email: outsider.email,
          username: outsider.username,
          isAdmin: false,
        },
        secret,
        { expiresIn: '1h' },
      );

      await request(app.getHttpServer())
        .delete(`/attachments/${attachment.id}`)
        .set('Authorization', `Bearer ${outsiderToken}`)
        .expect(403);

      await prisma.user.delete({ where: { id: outsider.id } });
      await prisma.attachment.delete({ where: { id: attachment.id } });
    });
  });
});
