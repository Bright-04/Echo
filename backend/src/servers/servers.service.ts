import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateServerDto } from './dto/create-server.dto';
import { UpdateServerDto } from './dto/update-server.dto';
import { Role, type Prisma } from '@prisma/client';

@Injectable()
export class ServersService {
  constructor(private prisma: PrismaService) {}

  async create(data: CreateServerDto, ownerId: string) {
    // Create server and ServerMember in a transaction
    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const server = await tx.server.create({
        data: {
          name: data.name,
          ownerId,
        },
      });

      // Create ServerMember with OWNER role
      await tx.serverMember.create({
        data: {
          userId: ownerId,
          serverId: server.id,
          role: Role.OWNER,
        },
      });

      return server;
    });
  }

  async findById(id: string) {
    return this.prisma.server.findUnique({ where: { id } });
  }

  async findAll() {
    return this.prisma.server.findMany({ orderBy: { createdAt: 'asc' } });
  }

  async findAllForUser(userId: string) {
    // Return only servers where user is a member
    return this.prisma.server.findMany({
      where: {
        members: {
          some: { userId },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  /** Returns the ids of the channels deleted with it. */
  async deleteById(id: string): Promise<string[]> {
    const { channels } = await this.prisma.server.delete({
      where: { id },
      select: { channels: { select: { id: true } } },
    });
    return channels.map((channel) => channel.id);
  }

  async getServerMembers(serverId: string) {
    return this.prisma.serverMember.findMany({
      where: { serverId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            username: true,
            email: true,
            avatarUrl: true,
          },
        },
      },
      orderBy: [
        { role: 'asc' }, // OWNER first, then ADMIN, then MEMBER
        { joinedAt: 'asc' },
      ],
    });
  }

  async update(id: string, data: UpdateServerDto) {
    return this.prisma.server.update({
      where: { id },
      data,
    });
  }

  async removeMember(serverId: string, userId: string) {
    // Check if user is server owner (cannot kick owner)
    const server = await this.findById(serverId);
    if (server?.ownerId === userId) {
      throw new Error('Cannot remove server owner');
    }

    // Private channel memberships go too, or rejoining the server would reopen them
    await this.prisma.$transaction([
      this.prisma.channelMember.deleteMany({ where: { userId, channel: { serverId } } }),
      this.prisma.serverMember.delete({ where: { userId_serverId: { userId, serverId } } }),
    ]);
  }

  async updateMemberRole(serverId: string, userId: string, role: Role) {
    // Check if user is server owner (cannot change owner role)
    const server = await this.findById(serverId);
    if (server?.ownerId === userId) {
      throw new Error('Cannot change server owner role');
    }

    return this.prisma.serverMember.update({
      where: {
        userId_serverId: {
          userId,
          serverId,
        },
      },
      data: { role },
    });
  }
}

export default ServersService;
