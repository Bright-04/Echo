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
    // Use upsert to avoid throwing when a user with the same email
    // already exists (create-or-return-existing). This makes the
    // endpoint idempotent for client-side "create if missing" flows.
    return this.prisma.user.upsert({
      where: { email: data.email },
      update: {},
      create: data,
    });
  }

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async findById(id: string) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async findAll() {
    return this.prisma.user.findMany({ orderBy: { createdAt: 'asc' } });
  }

  async deleteByEmail(email: string) {
    return this.prisma.user.delete({ where: { email } });
  }
}

export default UsersService;
