import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateChannelDto } from './dto/create-channel.dto';
@Injectable()
export class ChannelsService {
  constructor(private prisma: PrismaService) {}

  async create(data: CreateChannelDto) {
    // Validate that serverId exists before creating channel
    const server = await this.prisma.server.findUnique({
      where: { id: data.serverId },
    });

    if (!server) {
      throw new NotFoundException(`Server with id ${data.serverId} not found`);
    }

    return this.prisma.channel.create({ data });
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

  async findByServer(serverId: string) {
    return this.prisma.channel.findMany({ where: { serverId }, orderBy: { createdAt: 'asc' } });
  }

  async deleteById(id: string) {
    return this.prisma.channel.delete({ where: { id } });
  }
}

export default ChannelsService;
