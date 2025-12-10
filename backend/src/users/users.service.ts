import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';

export type CreateUserDto = {
  email: string;
  name?: string | null;
  avatarUrl?: string | null;
  username?: string;
  password?: string;
  isAdmin?: boolean;
};

export type UpdateUserDto = {
  name?: string;
  avatarUrl?: string;
  username?: string;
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

  async createWithPassword(data: {
    email: string;
    username: string;
    password: string;
    name?: string;
  }) {
    // Hash password before storing
    const hashedPassword = await bcrypt.hash(data.password, 10);

    return this.prisma.user.create({
      data: {
        email: data.email,
        username: data.username,
        password: hashedPassword,
        name: data.name || data.username,
        isAdmin: false,
      },
    });
  }

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async findByUsername(username: string) {
    return this.prisma.user.findUnique({ where: { username } });
  }

  async findByEmailOrUsername(identifier: string) {
    // Try to find by username first, then by email
    const user = await this.prisma.user.findFirst({
      where: {
        OR: [{ username: identifier }, { email: identifier }],
      },
    });
    return user;
  }

  async validatePassword(user: { password?: string | null }, password: string): Promise<boolean> {
    if (!user.password) return false;
    return bcrypt.compare(password, user.password);
  }

  async findById(id: string) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async findAll() {
    return this.prisma.user.findMany({ orderBy: { createdAt: 'asc' } });
  }

  async updateByEmail(email: string, data: UpdateUserDto) {
    return this.prisma.user.update({
      where: { email },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.avatarUrl !== undefined && { avatarUrl: data.avatarUrl }),
        ...(data.username !== undefined && { username: data.username }),
      },
    });
  }

  async updateById(id: string, data: UpdateUserDto) {
    return this.prisma.user.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.avatarUrl !== undefined && { avatarUrl: data.avatarUrl }),
        ...(data.username !== undefined && { username: data.username }),
      },
    });
  }

  async deleteByEmail(email: string) {
    return this.prisma.user.delete({ where: { email } });
  }
}

export default UsersService;
