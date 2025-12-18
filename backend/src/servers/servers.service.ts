import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateServerDto } from './dto/create-server.dto';
import { Role } from '@prisma/client';

@Injectable()
export class ServersService {
  constructor(private prisma: PrismaService) {}

  async create(data: CreateServerDto, ownerId: string) {
    // Create server and ServerMember in a transaction
    return this.prisma.$transaction(async (tx) => {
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

  async deleteById(id: string) {
    return this.prisma.server.delete({ where: { id } });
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
}

export default ServersService;
