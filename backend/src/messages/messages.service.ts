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
            avatarUrl: true,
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
      where: {
        channelId,
        isDeleted: false, // Exclude soft-deleted messages from REST API
      },
      orderBy: { createdAt: 'asc' },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            username: true,
            email: true,
            avatarUrl: true,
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
    return this.prisma.message.update({
      where: { id },
      data: {
        content,
        editedAt: new Date(),
      },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            username: true,
            email: true,
            avatarUrl: true,
          },
        },
      },
    });
  }

  async softDeleteById(id: string) {
    return this.prisma.message.update({
      where: { id },
      data: {
        isDeleted: true,
        content: 'This message was deleted',
      },
    });
  }
}

export default MessagesService;
