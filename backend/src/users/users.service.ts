import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export type CreateUserDto = {
  email: string;
  name?: string | null;
  avatarUrl?: string | null;
};

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async create(data: CreateUserDto) {
    return this.prisma.user.create({ data });
  }

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async findAll() {
    return this.prisma.user.findMany({ orderBy: { createdAt: 'asc' } });
  }

  async deleteByEmail(email: string) {
    return this.prisma.user.delete({ where: { email } });
  }
}

export default UsersService;
