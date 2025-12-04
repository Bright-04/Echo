import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { extractUserId, type JwtUser } from '../utils/extract-user';

/**
 * RolesGuard checks for roles metadata and queries ServerMember table
 * to determine the user's role in the server context.
 *
 * Extracts serverId from:
 * 1. Route param `id` (for /servers/:id endpoints)
 * 2. Route param `serverId` (explicit server context)
 * 3. Channel relation (for /channels/:id endpoints)
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) return true;

    const request = context.switchToHttp().getRequest();
    const jwtUser = request.user as JwtUser;

    // Extract and validate userId using centralized helper
    const userId = extractUserId(jwtUser);

    console.log('RolesGuard: JWT user payload', {
      sub: jwtUser?.sub,
      email: jwtUser?.email,
      userObject: jwtUser?.user,
      extractedUserId: userId,
    });

    // Determine serverId from route context
    const serverId = await this.extractServerId(request);
    if (!serverId) {
      // If no serverId found, deny access (RBAC requires server context)
      throw new ForbiddenException('Server context not found for role check');
    }

    // Query ServerMember for user's role in this server
    const membership = await this.prisma.serverMember.findUnique({
      where: { userId_serverId: { userId, serverId } },
    });

    console.log('RolesGuard: Checking permissions', {
      userId,
      serverId,
      requiredRoles,
      membershipFound: !!membership,
      userRole: membership?.role,
    });

    if (!membership) {
      throw new ForbiddenException('You are not a member of this server');
    }

    // Check if user's role matches any of the required roles
    const userRole = membership.role.toLowerCase();
    const hasPermission = requiredRoles.some((r) => r.toLowerCase() === userRole);

    if (!hasPermission) {
      throw new ForbiddenException(
        `Insufficient role: requires ${requiredRoles.join(' or ')}, you have ${userRole}`,
      );
    }

    return true;
  }

  /**
   * Extract serverId from request params, body, or related resources
   */
  private async extractServerId(request: {
    params?: Record<string, string>;
    query?: Record<string, string | string[]>;
    body?: Record<string, unknown>;
    route?: { path?: string };
  }): Promise<string | null> {
    // Direct server endpoint: /servers/:id
    if (request.params?.id && request.route?.path?.includes('/servers')) {
      return request.params.id;
    }

    // Explicit serverId in route params
    if (request.params?.serverId) {
      return request.params.serverId;
    }

    // Query parameter: /channels?serverId=xxx
    if (request.query?.serverId && typeof request.query.serverId === 'string') {
      return request.query.serverId;
    }

    // Channel creation: POST /channels with serverId in body
    if (request.body?.serverId && typeof request.body.serverId === 'string') {
      return request.body.serverId;
    }

    // Channel endpoint: /channels/:id - fetch channel to get serverId
    if (request.params?.id && request.route?.path?.includes('/channels')) {
      const channel = await this.prisma.channel.findUnique({
        where: { id: request.params.id },
        select: { serverId: true },
      });
      return channel?.serverId || null;
    }

    return null;
  }
}
