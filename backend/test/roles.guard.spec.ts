/**
 * Unit tests for RolesGuard
 *
 * Tests the guard logic in isolation without HTTP layer.
 * Mocks PrismaService and ExecutionContext to verify:
 * - Role permission checks
 * - Server context extraction
 * - User authentication validation
 */

import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '../src/common/guards/roles.guard';
import { PrismaService } from '../src/prisma/prisma.service';
import { Role } from '@prisma/client';

describe('RolesGuard (Unit)', () => {
  let guard: RolesGuard;
  let prismaService: {
    serverMember: { findUnique: jest.Mock };
    channel: { findUnique: jest.Mock };
  };
  let reflector: jest.Mocked<Reflector>;

  beforeEach(async () => {
    // Create mock functions
    const mockServerMemberFindUnique = jest.fn();
    const mockChannelFindUnique = jest.fn();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RolesGuard,
        {
          provide: PrismaService,
          useValue: {
            serverMember: {
              findUnique: mockServerMemberFindUnique,
            },
            channel: {
              findUnique: mockChannelFindUnique,
            },
          },
        },
        {
          provide: Reflector,
          useValue: {
            getAllAndOverride: jest.fn(),
          },
        },
      ],
    }).compile();

    guard = module.get<RolesGuard>(RolesGuard);
    prismaService = module.get(PrismaService);
    reflector = module.get(Reflector) as jest.Mocked<Reflector>;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('canActivate', () => {
    it('should allow access when no roles are required', async () => {
      reflector.getAllAndOverride.mockReturnValue([]);

      const context = createMockExecutionContext({});

      const result = await guard.canActivate(context);

      expect(result).toBe(true);
      expect(prismaService.serverMember.findUnique).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException when user is not authenticated', async () => {
      reflector.getAllAndOverride.mockReturnValue(['owner']);

      const context = createMockExecutionContext({
        user: undefined,
      });

      // Disable test mode bypass
      const originalEnv = process.env.NODE_ENV;
      const originalDb = process.env.DATABASE_URL;
      process.env.NODE_ENV = 'production';
      process.env.DATABASE_URL = 'postgresql://localhost:5432/test';

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
      await expect(guard.canActivate(context)).rejects.toThrow('User not authenticated');

      process.env.NODE_ENV = originalEnv;
      process.env.DATABASE_URL = originalDb;
    });

    it('should throw ForbiddenException when userId is missing from token', async () => {
      reflector.getAllAndOverride.mockReturnValue(['owner']);

      const context = createMockExecutionContext({
        user: { email: 'test@example.com' }, // No sub or user.id
      });

      const originalEnv = process.env.NODE_ENV;
      const originalDb = process.env.DATABASE_URL;
      process.env.NODE_ENV = 'production';
      process.env.DATABASE_URL = 'postgresql://localhost:5432/test';

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
      await expect(guard.canActivate(context)).rejects.toThrow('User ID not found in token');

      process.env.NODE_ENV = originalEnv;
      process.env.DATABASE_URL = originalDb;
    });

    it('should throw ForbiddenException when server context not found', async () => {
      reflector.getAllAndOverride.mockReturnValue(['owner']);

      const context = createMockExecutionContext({
        user: { sub: 'user-123' },
        params: {}, // No serverId or channel id
        body: {},
        route: { path: '/unknown' },
      });

      const originalEnv = process.env.NODE_ENV;
      const originalDb = process.env.DATABASE_URL;
      process.env.NODE_ENV = 'production';
      process.env.DATABASE_URL = 'postgresql://localhost:5432/test';

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
      await expect(guard.canActivate(context)).rejects.toThrow(
        'Server context not found for role check',
      );

      process.env.NODE_ENV = originalEnv;
      process.env.DATABASE_URL = originalDb;
    });

    it('should throw ForbiddenException when user is not a server member', async () => {
      reflector.getAllAndOverride.mockReturnValue(['owner']);
      prismaService.serverMember.findUnique.mockResolvedValue(null);

      const context = createMockExecutionContext({
        user: { sub: 'user-123' },
        params: { id: 'server-456' },
        route: { path: '/servers/:id' },
      });

      const originalEnv = process.env.NODE_ENV;
      const originalDb = process.env.DATABASE_URL;
      process.env.NODE_ENV = 'production';
      process.env.DATABASE_URL = 'postgresql://localhost:5432/test';

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
      await expect(guard.canActivate(context)).rejects.toThrow(
        'You are not a member of this server',
      );

      process.env.NODE_ENV = originalEnv;
      process.env.DATABASE_URL = originalDb;
    });

    it('should throw ForbiddenException when user role is insufficient', async () => {
      reflector.getAllAndOverride.mockReturnValue(['owner']);
      prismaService.serverMember.findUnique.mockResolvedValue({
        id: 'membership-1',
        userId: 'user-123',
        serverId: 'server-456',
        role: Role.MEMBER,
        joinedAt: new Date(),
      });

      const context = createMockExecutionContext({
        user: { sub: 'user-123' },
        params: { id: 'server-456' },
        route: { path: '/servers/:id' },
      });

      const originalEnv = process.env.NODE_ENV;
      const originalDb = process.env.DATABASE_URL;
      process.env.NODE_ENV = 'production';
      process.env.DATABASE_URL = 'postgresql://localhost:5432/test';

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
      await expect(guard.canActivate(context)).rejects.toThrow('Insufficient role');

      process.env.NODE_ENV = originalEnv;
      process.env.DATABASE_URL = originalDb;
    });

    it('should allow access when user has OWNER role', async () => {
      reflector.getAllAndOverride.mockReturnValue(['owner']);
      prismaService.serverMember.findUnique.mockResolvedValue({
        id: 'membership-1',
        userId: 'user-123',
        serverId: 'server-456',
        role: Role.OWNER,
        joinedAt: new Date(),
      });

      const context = createMockExecutionContext({
        user: { sub: 'user-123' },
        params: { id: 'server-456' },
        route: { path: '/servers/:id' },
      });

      const originalEnv = process.env.NODE_ENV;
      const originalDb = process.env.DATABASE_URL;
      process.env.NODE_ENV = 'production';
      process.env.DATABASE_URL = 'postgresql://localhost:5432/test';

      const result = await guard.canActivate(context);

      expect(result).toBe(true);
      expect(prismaService.serverMember.findUnique).toHaveBeenCalledWith({
        where: { userId_serverId: { userId: 'user-123', serverId: 'server-456' } },
      });

      process.env.NODE_ENV = originalEnv;
      process.env.DATABASE_URL = originalDb;
    });

    it('should allow ADMIN when required roles include admin', async () => {
      reflector.getAllAndOverride.mockReturnValue(['owner', 'admin']);
      prismaService.serverMember.findUnique.mockResolvedValue({
        id: 'membership-1',
        userId: 'user-123',
        serverId: 'server-456',
        role: Role.ADMIN,
        joinedAt: new Date(),
      });

      const context = createMockExecutionContext({
        user: { sub: 'user-123' },
        params: { id: 'server-456' },
        route: { path: '/servers/:id' },
      });

      const originalEnv = process.env.NODE_ENV;
      const originalDb = process.env.DATABASE_URL;
      process.env.NODE_ENV = 'production';
      process.env.DATABASE_URL = 'postgresql://localhost:5432/test';

      const result = await guard.canActivate(context);

      expect(result).toBe(true);

      process.env.NODE_ENV = originalEnv;
      process.env.DATABASE_URL = originalDb;
    });

    it('should extract serverId from channel and validate permissions', async () => {
      reflector.getAllAndOverride.mockReturnValue(['admin']);

      // Mock channel lookup
      prismaService.channel.findUnique.mockResolvedValue({
        id: 'channel-789',
        serverId: 'server-456',
        name: 'general',
        type: 'text',
        createdAt: new Date(),
      });

      // Mock membership lookup
      prismaService.serverMember.findUnique.mockResolvedValue({
        id: 'membership-1',
        userId: 'user-123',
        serverId: 'server-456',
        role: Role.ADMIN,
        joinedAt: new Date(),
      });

      const context = createMockExecutionContext({
        user: { sub: 'user-123' },
        params: { id: 'channel-789' },
        route: { path: '/channels/:id' },
      });

      const originalEnv = process.env.NODE_ENV;
      const originalDb = process.env.DATABASE_URL;
      process.env.NODE_ENV = 'production';
      process.env.DATABASE_URL = 'postgresql://localhost:5432/test';

      const result = await guard.canActivate(context);

      expect(result).toBe(true);
      expect(prismaService.channel.findUnique).toHaveBeenCalledWith({
        where: { id: 'channel-789' },
        select: { serverId: true },
      });

      process.env.NODE_ENV = originalEnv;
      process.env.DATABASE_URL = originalDb;
    });

    it('should extract serverId from request body for channel creation', async () => {
      reflector.getAllAndOverride.mockReturnValue(['owner', 'admin']);

      prismaService.serverMember.findUnique.mockResolvedValue({
        id: 'membership-1',
        userId: 'user-123',
        serverId: 'server-456',
        role: Role.OWNER,
        joinedAt: new Date(),
      });

      const context = createMockExecutionContext({
        user: { sub: 'user-123' },
        body: { serverId: 'server-456', name: 'new-channel' },
        route: { path: '/channels' },
      });

      const originalEnv = process.env.NODE_ENV;
      const originalDb = process.env.DATABASE_URL;
      process.env.NODE_ENV = 'production';
      process.env.DATABASE_URL = 'postgresql://localhost:5432/test';

      const result = await guard.canActivate(context);

      expect(result).toBe(true);
      expect(prismaService.serverMember.findUnique).toHaveBeenCalledWith({
        where: { userId_serverId: { userId: 'user-123', serverId: 'server-456' } },
      });

      process.env.NODE_ENV = originalEnv;
      process.env.DATABASE_URL = originalDb;
    });
  });
});

/**
 * Helper function to create mock ExecutionContext
 */
function createMockExecutionContext(requestData: {
  user?: unknown;
  params?: Record<string, string>;
  body?: Record<string, unknown>;
  route?: { path?: string };
}): ExecutionContext {
  const request = {
    user: requestData.user,
    params: requestData.params || {},
    body: requestData.body || {},
    route: requestData.route || {},
  };

  return {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: jest.fn(),
      getNext: jest.fn(),
    }),
    getHandler: jest.fn(),
    getClass: jest.fn(),
    getArgs: jest.fn(),
    getArgByIndex: jest.fn(),
    switchToRpc: jest.fn(),
    switchToWs: jest.fn(),
    getType: jest.fn(),
  } as unknown as ExecutionContext;
}
