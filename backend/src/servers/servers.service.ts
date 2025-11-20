import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export type CreateServerDto = {
  name: string;
  ownerId: string;
};

@Injectable()
export class ServersService {
  constructor(private prisma: PrismaService) {}

  async create(data: CreateServerDto) {
    return this.prisma.server.create({ data });
  }

  async findById(id: string) {
    return this.prisma.server.findUnique({ where: { id } });
  }

  async findAll() {
    return this.prisma.server.findMany({ orderBy: { createdAt: 'asc' } });
  }

  async deleteById(id: string) {
    return this.prisma.server.delete({ where: { id } });
  }
}

export default ServersService;
