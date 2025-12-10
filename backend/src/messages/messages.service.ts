import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMessageDto } from './dto/create-message.dto';
@Injectable()
export class MessagesService {
  constructor(private prisma: PrismaService) {}

  async create(data: CreateMessageDto) {
    return this.prisma.message.create({
      data,
      include: {
        author: {
          select: {
            id: true,
            name: true,
            username: true,
            email: true,
          },
        },
      },
    });
  }

  async findById(id: string) {
    return this.prisma.message.findUnique({ where: { id } });
  }

  async findByChannel(channelId: string) {
    return this.prisma.message.findMany({
      where: { channelId },
      orderBy: { createdAt: 'asc' },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            username: true,
            email: true,
          },
        },
        attachments: {
          select: {
            id: true,
            filename: true,
            url: true,
            mimeType: true,
            size: true,
            createdAt: true,
          },
        },
      },
    });
  }

  async deleteById(id: string) {
    return this.prisma.message.delete({ where: { id } });
  }

  async updateContent(id: string, content: string) {
    return this.prisma.message.update({ where: { id }, data: { content } });
  }
}

export default MessagesService;
