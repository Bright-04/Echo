import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMessageDto } from './dto/create-message.dto';
@Injectable()
export class MessagesService {
  constructor(private prisma: PrismaService) {}

  async create(data: CreateMessageDto) {
    return this.prisma.message.create({ data });
  }

  async findById(id: string) {
    return this.prisma.message.findUnique({ where: { id } });
  }

  async findByChannel(channelId: string) {
    return this.prisma.message.findMany({ where: { channelId }, orderBy: { createdAt: 'asc' } });
  }

  async deleteById(id: string) {
    return this.prisma.message.delete({ where: { id } });
  }
}

export default MessagesService;
