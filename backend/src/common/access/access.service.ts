import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Channel, Role, ServerMember } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

const RANK: Record<Role, number> = { MEMBER: 0, ADMIN: 1, OWNER: 2 };

export type ChannelAccess = { channel: Channel; membership: ServerMember };

/**
 * Every authorization decision, for REST and WebSocket alike.
 *
 * Callers pass the id of the resource being acted on. The server a channel or
 * message belongs to always comes from the database, never from the request.
 *
 * A missing resource throws 404. One the caller may not use throws 403.
 */
@Injectable()
export class AccessService {
  constructor(private prisma: PrismaService) {}

  async requireServerMember(userId: string, serverId: string): Promise<ServerMember> {
    const membership = await this.findMembership(userId, serverId);
    if (membership) return membership;

    const server = await this.prisma.server.findUnique({
      where: { id: serverId },
      select: { id: true },
    });
    if (!server) throw new NotFoundException('Server not found');
    throw new ForbiddenException('You are not a member of this server');
  }

  async requireServerRole(userId: string, serverId: string, minimum: Role): Promise<ServerMember> {
    const membership = await this.requireServerMember(userId, serverId);
    if (RANK[membership.role] < RANK[minimum]) {
      throw new ForbiddenException(
        `Insufficient role: requires ${minimum.toLowerCase()}, you have ${membership.role.toLowerCase()}`,
      );
    }
    return membership;
  }

  /** The target must be a member of the actor's server with a strictly lower role. */
  async requireOutranks(actor: ServerMember, targetUserId: string): Promise<ServerMember> {
    const target = await this.findMembership(targetUserId, actor.serverId);
    if (!target) throw new NotFoundException('Member not found');
    if (RANK[target.role] >= RANK[actor.role]) {
      throw new ForbiddenException('You can only manage members with a lower role than yours');
    }
    return target;
  }

  /** Read and post. Admins and owners get no implicit access to private channels. */
  async requireChannelAccess(userId: string, channelId: string): Promise<ChannelAccess> {
    const channel = await this.findChannel(channelId);
    const membership = await this.requireServerMember(userId, channel.serverId);
    if (!channel.isPublic) {
      const channelMember = await this.prisma.channelMember.findUnique({
        where: { userId_channelId: { userId, channelId } },
      });
      if (!channelMember) {
        throw new ForbiddenException('You do not have access to this private channel');
      }
    }
    return { channel, membership };
  }

  /** Edit, delete, members and invites: admin or owner, whether or not they are in the channel. */
  async requireChannelManage(userId: string, channelId: string): Promise<ChannelAccess> {
    const channel = await this.findChannel(channelId);
    const membership = await this.requireServerRole(userId, channel.serverId, 'ADMIN');
    return { channel, membership };
  }

  /** The author, or an admin or owner of the server the message is in. */
  async canManageMessage(
    userId: string,
    message: { authorId: string | null; channelId: string },
  ): Promise<boolean> {
    if (message.authorId === userId) return true;
    const { serverId } = await this.findChannel(message.channelId);
    const membership = await this.findMembership(userId, serverId);
    return membership !== null && RANK[membership.role] >= RANK.ADMIN;
  }

  private findMembership(userId: string, serverId: string) {
    return this.prisma.serverMember.findUnique({
      where: { userId_serverId: { userId, serverId } },
    });
  }

  private async findChannel(id: string): Promise<Channel> {
    const channel = await this.prisma.channel.findUnique({ where: { id } });
    if (!channel) throw new NotFoundException('Channel not found');
    return channel;
  }
}
