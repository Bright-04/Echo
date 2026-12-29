import { BadRequestException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const DEFAULT_PAGE_SIZE = 50;

@Injectable()
export class MessagesService {
  constructor(private prisma: PrismaService) {}

  async create(data: { channelId: string; authorId: string; content: string }) {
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

  /**
   * The newest messages, or the ones just older than `before`. Items run oldest
   * to newest. `nextCursor` is the `before` for the next page back, or null at
   * the start of the channel.
   */
  async findPage(
    channelId: string,
    { before, limit = DEFAULT_PAGE_SIZE }: { before?: string; limit?: number },
  ) {
    const newestFirst = await this.prisma.message.findMany({
      where: {
        channelId,
        isDeleted: false, // Exclude soft-deleted messages from REST API
        ...(before && (await this.olderThan(channelId, before))),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1, // One extra tells us whether an older page exists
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

    const hasOlder = newestFirst.length > limit;
    const items = newestFirst.slice(0, limit).reverse();
    return { items, nextCursor: hasOlder ? items[0].id : null };
  }

  /** Compares by id as well, so messages sharing a timestamp are not skipped. */
  private async olderThan(channelId: string, messageId: string): Promise<Prisma.MessageWhereInput> {
    const cursor = await this.findById(messageId);
    if (!cursor || cursor.channelId !== channelId) {
      throw new BadRequestException('Unknown message cursor');
    }
    return {
      createdAt: { lte: cursor.createdAt },
      OR: [{ createdAt: { lt: cursor.createdAt } }, { id: { lt: cursor.id } }],
    };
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
