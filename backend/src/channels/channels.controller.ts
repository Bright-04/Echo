import {
  Controller,
  Post,
  Body,
  Get,
  Param,
  NotFoundException,
  Delete,
  HttpCode,
  Query,
  UseGuards,
  Req,
  ForbiddenException,
  BadRequestException,
  Patch,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { ChannelsService } from './channels.service';
import { CreateChannelDto } from './dto/create-channel.dto';
import { UpdateChannelDto } from './dto/update-channel.dto';
import { CreateChannelInviteDto } from './dto/create-channel-invite.dto';
import { PrismaService } from '../prisma/prisma.service';
import { extractUserId, type JwtUser } from '../common/utils/extract-user';
import { RealtimeGateway } from '../realtime/realtime.gateway';

@Controller('channels')
@UseGuards(AuthGuard('jwt'))
export class ChannelsController {
  constructor(
    private channelsService: ChannelsService,
    private prisma: PrismaService,
    private realtimeGateway: RealtimeGateway,
  ) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles('owner', 'admin')
  async create(@Body() body: CreateChannelDto) {
    // Debug: log incoming payload to help diagnose 500s
    // eslint-disable-next-line no-console
    console.log('ChannelsController.create payload', body);
    try {
      return await this.channelsService.create(body);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('ChannelsController.create error', err);
      throw err;
    }
  }

  @Get(':id')
  async findById(@Param('id') id: string, @Req() req: { user: JwtUser }) {
    const c = await this.channelsService.findById(id);
    if (!c) throw new NotFoundException('Channel not found');

    // Verify user has access to this channel
    const userId = extractUserId(req.user);
    const hasAccess = await this.channelsService.checkChannelAccess(id, userId);

    if (!hasAccess) {
      throw new ForbiddenException(
        'You do not have access to this channel. It may be private or you may not be a member of the server.',
      );
    }

    return c;
  }

  @Get()
  async list(@Req() req: { user: JwtUser }, @Query('serverId') serverId?: string) {
    // Extract userId from JWT
    const userId = extractUserId(req.user);

    if (serverId) {
      // Verify user is member of the requested server
      const membership = await this.prisma.serverMember.findUnique({
        where: {
          userId_serverId: {
            userId,
            serverId,
          },
        },
      });

      if (!membership) {
        throw new ForbiddenException('You are not a member of this server');
      }

      return this.channelsService.findByServer(serverId, userId);
    }

    // No serverId: return channels from all servers user is member of
    return this.channelsService.findAllAccessibleForUser(userId);
  }

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(RolesGuard)
  @Roles('owner', 'admin')
  async deleteById(@Param('id') id: string) {
    const c = await this.channelsService.findById(id);
    if (!c) throw new NotFoundException('Channel not found');

    // RolesGuard already verified membership and permissions
    await this.channelsService.deleteById(id);
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles('owner', 'admin')
  async update(@Param('id') id: string, @Body() dto: UpdateChannelDto) {
    const channel = await this.channelsService.findById(id);
    if (!channel) throw new NotFoundException('Channel not found');
    return this.channelsService.update(id, dto);
  }

  // ==================== Channel Invites ====================

  @Post(':id/invites')
  @UseGuards(RolesGuard)
  @Roles('owner', 'admin')
  async createInvite(
    @Param('id') channelId: string,
    @Body() dto: CreateChannelInviteDto,
    @Req() req: { user: JwtUser },
  ) {
    const channel = await this.channelsService.findById(channelId);
    if (!channel) throw new NotFoundException('Channel not found');

    const userId = extractUserId(req.user);
    return this.channelsService.createInvite(channelId, userId, dto);
  }

  @Get(':id/invites')
  @UseGuards(RolesGuard)
  @Roles('owner', 'admin')
  async listInvites(@Param('id') channelId: string) {
    const channel = await this.channelsService.findById(channelId);
    if (!channel) throw new NotFoundException('Channel not found');

    return this.channelsService.listInvites(channelId);
  }

  @Delete(':id/invites/:code')
  @HttpCode(204)
  @UseGuards(RolesGuard)
  @Roles('owner', 'admin')
  async revokeInvite(@Param('id') channelId: string, @Param('code') code: string) {
    const channel = await this.channelsService.findById(channelId);
    if (!channel) throw new NotFoundException('Channel not found');

    await this.channelsService.revokeInvite(code);
  }

  @Post('join/:code')
  async joinViaInvite(@Param('code') code: string, @Req() req: { user: JwtUser }) {
    const userId = extractUserId(req.user);

    const invite = await this.prisma.channelInvite.findUnique({
      where: { code },
      include: {
        channel: {
          include: { server: true },
        },
      },
    });

    if (!invite) {
      throw new NotFoundException('Invalid or expired invite code');
    }

    // Check if expired
    if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
      throw new BadRequestException('Invite code has expired');
    }

    // Check max uses
    if (invite.maxUses && invite.maxUses > 0 && invite.uses >= invite.maxUses) {
      throw new BadRequestException('Invite code has reached maximum uses');
    }

    // Check if user is member of the server
    const serverMembership = await this.prisma.serverMember.findUnique({
      where: {
        userId_serverId: {
          userId,
          serverId: invite.channel.serverId,
        },
      },
    });

    if (!serverMembership) {
      throw new ForbiddenException(
        'You must be a member of the server before joining private channels',
      );
    }

    // Check if already a member
    const existingMember = await this.prisma.channelMember.findUnique({
      where: {
        userId_channelId: {
          userId,
          channelId: invite.channelId,
        },
      },
    });

    if (existingMember) {
      return { message: 'Already a member of this channel', channel: invite.channel };
    }

    // Add user to channel
    await this.prisma.channelMember.create({
      data: {
        userId,
        channelId: invite.channelId,
      },
    });

    // Increment use count
    await this.prisma.channelInvite.update({
      where: { code },
      data: { uses: { increment: 1 } },
    });

    return { message: 'Successfully joined channel', channel: invite.channel };
  }

  // ==================== Channel Members ====================

  @Post(':id/members')
  @UseGuards(RolesGuard)
  @Roles('owner', 'admin')
  async addMember(@Param('id') channelId: string, @Body('userId') targetUserId: string) {
    const channel = await this.channelsService.findById(channelId);
    if (!channel) throw new NotFoundException('Channel not found');

    if (!targetUserId) {
      throw new BadRequestException('userId is required');
    }

    // Verify target user is a server member
    const serverMembership = await this.prisma.serverMember.findUnique({
      where: {
        userId_serverId: {
          userId: targetUserId,
          serverId: channel.serverId,
        },
      },
    });

    if (!serverMembership) {
      throw new BadRequestException('User is not a member of this server');
    }

    return this.channelsService.addMember(channelId, targetUserId);
  }

  @Get(':id/members')
  async listMembers(@Param('id') channelId: string, @Req() req: { user: JwtUser }) {
    const channel = await this.channelsService.findById(channelId);
    if (!channel) throw new NotFoundException('Channel not found');

    const userId = extractUserId(req.user);

    // Verify user has access to this channel
    const hasAccess = await this.channelsService.checkChannelAccess(channelId, userId);
    if (!hasAccess) {
      throw new ForbiddenException('You do not have access to this channel');
    }

    return this.channelsService.listMembers(channelId);
  }

  @Delete(':id/members/:userId')
  @HttpCode(204)
  @UseGuards(RolesGuard)
  @Roles('owner', 'admin')
  async removeMember(@Param('id') channelId: string, @Param('userId') targetUserId: string) {
    const channel = await this.channelsService.findById(channelId);
    if (!channel) throw new NotFoundException('Channel not found');

    await this.channelsService.removeMember(channelId, targetUserId);
  }

  // ==================== Voice Channel State ====================

  @Get(':id/voice-state')
  async getVoiceState(@Param('id') channelId: string, @Req() req: { user: JwtUser }) {
    const channel = await this.channelsService.findById(channelId);
    if (!channel) throw new NotFoundException('Channel not found');

    const userId = extractUserId(req.user);

    // Verify user has access to this channel
    const hasAccess = await this.channelsService.checkChannelAccess(channelId, userId);
    if (!hasAccess) {
      throw new ForbiddenException('You do not have access to this channel');
    }

    // Get users currently in the voice channel
    const userIds = this.realtimeGateway.getVoiceChannelUsers(channelId);

    // Fetch user details
    const users = await Promise.all(
      userIds.map(async (id) => {
        const user = await this.prisma.user.findUnique({
          where: { id },
          select: {
            id: true,
            name: true,
            username: true,
            email: true,
            avatarUrl: true,
          },
        });
        return user
          ? {
              userId: user.id,
              username: user.name || user.username || user.email?.split('@')[0] || 'Unknown',
              avatarUrl: user.avatarUrl,
            }
          : null;
      }),
    );

    return {
      channelId,
      participants: users.filter((u) => u !== null),
    };
  }
}

export default ChannelsController;
