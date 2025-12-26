import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateInviteDto } from './dto/create-invite.dto';
import { Role, Prisma } from '@prisma/client';

@Injectable()
export class InvitesService {
  constructor(private prisma: PrismaService) {}

  private generateInviteCode(length = 8): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    let code = '';
    for (let i = 0; i < length; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }

  async createInvite(serverId: string, createdById: string, dto: CreateInviteDto) {
    // Verify user has OWNER or ADMIN role
    const membership = await this.prisma.serverMember.findUnique({
      where: {
        userId_serverId: { userId: createdById, serverId },
      },
    });

    if (!membership || (membership.role !== Role.OWNER && membership.role !== Role.ADMIN)) {
      throw new ForbiddenException('Only server owners and admins can create invites');
    }

    // Generate unique invite code
    let code = this.generateInviteCode();
    let attempts = 0;
    while (attempts < 10) {
      const existing = await this.prisma.serverInvite.findUnique({ where: { code } });
      if (!existing) break;
      code = this.generateInviteCode();
      attempts++;
    }

    if (attempts >= 10) {
      throw new Error('Failed to generate unique invite code');
    }

    return this.prisma.serverInvite.create({
      data: {
        serverId,
        createdById,
        code,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
        maxUses: dto.maxUses,
      },
      include: {
        server: { select: { id: true, name: true } },
      },
    });
  }

  async getInviteByCode(code: string) {
    const invite = await this.prisma.serverInvite.findUnique({
      where: { code },
      include: {
        server: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
      },
    });

    if (!invite) {
      throw new NotFoundException('Invite not found');
    }

    return invite;
  }

  async validateInvite(code: string): Promise<{ valid: boolean; reason?: string }> {
    const invite = await this.prisma.serverInvite.findUnique({
      where: { code },
    });

    if (!invite) {
      return { valid: false, reason: 'Invite not found' };
    }

    if (invite.expiresAt && new Date() > invite.expiresAt) {
      return { valid: false, reason: 'Invite expired' };
    }

    if (invite.maxUses && invite.usesCount >= invite.maxUses) {
      return { valid: false, reason: 'Invite usage limit reached' };
    }

    return { valid: true };
  }

  async joinServerViaInvite(code: string, userId: string) {
    // Move all validation and join logic inside transaction to prevent race conditions
    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const invite = await tx.serverInvite.findUnique({
        where: { code },
      });

      if (!invite) {
        throw new NotFoundException('Invite not found');
      }

      // Validate invite expiry
      if (invite.expiresAt && new Date() > invite.expiresAt) {
        throw new BadRequestException('Invite expired');
      }

      // Validate usage limit
      if (invite.maxUses && invite.usesCount >= invite.maxUses) {
        throw new BadRequestException('Invite usage limit reached');
      }

      // Check if user is already a member
      const existingMember = await tx.serverMember.findUnique({
        where: {
          userId_serverId: { userId, serverId: invite.serverId },
        },
      });

      if (existingMember) {
        throw new BadRequestException('You are already a member of this server');
      }

      // Create membership and increment usage count atomically
      const member = await tx.serverMember.create({
        data: {
          userId,
          serverId: invite.serverId,
          role: Role.MEMBER,
        },
        include: {
          server: { select: { id: true, name: true } },
        },
      });

      await tx.serverInvite.update({
        where: { code },
        data: { usesCount: { increment: 1 } },
      });

      return member;
    });
  }

  async deleteInvite(code: string, userId: string) {
    const invite = await this.prisma.serverInvite.findUnique({
      where: { code },
    });

    if (!invite) {
      throw new NotFoundException('Invite not found');
    }

    // Verify user has OWNER or ADMIN role
    const membership = await this.prisma.serverMember.findUnique({
      where: {
        userId_serverId: { userId, serverId: invite.serverId },
      },
    });

    if (!membership || (membership.role !== Role.OWNER && membership.role !== Role.ADMIN)) {
      throw new ForbiddenException('Only server owners and admins can delete invites');
    }

    return this.prisma.serverInvite.delete({ where: { code } });
  }

  async getServerInvites(serverId: string) {
    return this.prisma.serverInvite.findMany({
      where: { serverId },
      include: {
        createdBy: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
