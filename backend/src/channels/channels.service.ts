import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateChannelDto } from './dto/create-channel.dto';
import { UpdateChannelDto } from './dto/update-channel.dto';
import { CreateChannelInviteDto } from './dto/create-channel-invite.dto';
import { randomBytes } from 'crypto';

@Injectable()
export class ChannelsService {
  constructor(private prisma: PrismaService) {}

  /** A private channel starts with its creator in it, or nobody could open it. */
  async create(data: CreateChannelDto, creatorId: string) {
    // Validate that serverId exists before creating channel
    const server = await this.prisma.server.findUnique({
      where: { id: data.serverId },
    });

    if (!server) {
      throw new NotFoundException(`Server with id ${data.serverId} not found`);
    }

    // Create channel with robust error handling to surface clear causes
    try {
      return await this.prisma.channel.create({
        data: {
          ...data,
          members: data.isPublic === false ? { create: { userId: creatorId } } : undefined,
        },
      });
    } catch (err: unknown) {
      // Prisma error mapping for clearer 4xx responses
      if (err && typeof err === 'object' && 'code' in err) {
        const error = err as { code: string; message: string };
        switch (error.code) {
          case 'P2003': // Foreign key constraint failed
            throw new NotFoundException('Related server not found or invalid');
          case 'P2002': // Unique constraint failed
            throw new BadRequestException('A channel with these attributes already exists');
          case 'P2025': // Record not found
            throw new NotFoundException('Resource not found');
          default:
            throw new BadRequestException(`Prisma error (${error.code}): ${error.message}`);
        }
      }

      const message = err instanceof Error ? err.message : 'Failed to create channel';
      throw new BadRequestException(message);
    }
  }

  async findById(id: string) {
    return this.prisma.channel.findUnique({ where: { id } });
  }

  async findAll() {
    return this.prisma.channel.findMany({ orderBy: { createdAt: 'asc' } });
  }

  async findAllForUser(userId: string) {
    // Return channels from servers where user is a member
    return this.prisma.channel.findMany({
      where: {
        server: {
          members: {
            some: { userId },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async findByServer(serverId: string, userId?: string) {
    if (!userId) {
      // No user context, return only public channels
      return this.prisma.channel.findMany({
        where: { serverId, isPublic: true },
        orderBy: { createdAt: 'asc' },
      });
    }

    // Return public channels + private channels where user is a member
    const publicChannels = await this.prisma.channel.findMany({
      where: { serverId, isPublic: true },
      orderBy: { createdAt: 'asc' },
    });

    const privateChannels = await this.prisma.channel.findMany({
      where: {
        serverId,
        isPublic: false,
        members: {
          some: { userId },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return [...publicChannels, ...privateChannels];
  }

  async deleteById(id: string) {
    return this.prisma.channel.delete({ where: { id } });
  }

  /** Pass `addMemberId` to keep that user in a channel that is becoming private. */
  async update(id: string, data: UpdateChannelDto, addMemberId?: string) {
    return this.prisma.channel.update({
      where: { id },
      data: {
        ...data,
        members: addMemberId
          ? {
              connectOrCreate: {
                where: { userId_channelId: { userId: addMemberId, channelId: id } },
                create: { userId: addMemberId },
              },
            }
          : undefined,
      },
    });
  }

  async findAllAccessibleForUser(userId: string) {
    // Return public channels from user's servers + private channels where user is a member
    const serverChannels = await this.prisma.channel.findMany({
      where: {
        server: {
          members: {
            some: { userId },
          },
        },
        isPublic: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    const privateChannels = await this.prisma.channel.findMany({
      where: {
        members: {
          some: { userId },
        },
        isPublic: false,
      },
      orderBy: { createdAt: 'asc' },
    });

    return [...serverChannels, ...privateChannels];
  }

  // ==================== Channel Invites ====================

  async createInvite(channelId: string, createdBy: string, dto: CreateChannelInviteDto) {
    const code = randomBytes(8).toString('hex');

    return this.prisma.channelInvite.create({
      data: {
        code,
        channelId,
        createdBy,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
        maxUses: dto.maxUses ?? 0,
      },
      include: {
        channel: true,
        creator: {
          select: {
            id: true,
            username: true,
            name: true,
          },
        },
      },
    });
  }

  async listInvites(channelId: string) {
    return this.prisma.channelInvite.findMany({
      where: { channelId },
      include: {
        creator: {
          select: {
            id: true,
            username: true,
            name: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async revokeInvite(channelId: string, code: string) {
    const invite = await this.prisma.channelInvite.findUnique({ where: { code } });
    if (!invite || invite.channelId !== channelId) {
      throw new NotFoundException('Invite not found');
    }

    return this.prisma.channelInvite.delete({ where: { code } });
  }

  // ==================== Channel Members ====================

  async addMember(channelId: string, userId: string) {
    // Check if already a member
    const existing = await this.prisma.channelMember.findUnique({
      where: {
        userId_channelId: {
          userId,
          channelId,
        },
      },
    });

    if (existing) {
      throw new BadRequestException('User is already a member of this channel');
    }

    return this.prisma.channelMember.create({
      data: {
        userId,
        channelId,
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            name: true,
            avatarUrl: true,
          },
        },
      },
    });
  }

  async listMembers(channelId: string) {
    return this.prisma.channelMember.findMany({
      where: { channelId },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            name: true,
            avatarUrl: true,
          },
        },
      },
      orderBy: { joinedAt: 'asc' },
    });
  }

  async removeMember(channelId: string, userId: string) {
    const member = await this.prisma.channelMember.findUnique({
      where: {
        userId_channelId: {
          userId,
          channelId,
        },
      },
    });

    if (!member) {
      throw new NotFoundException('Member not found');
    }

    return this.prisma.channelMember.delete({
      where: {
        userId_channelId: {
          userId,
          channelId,
        },
      },
    });
  }
}

export default ChannelsService;
