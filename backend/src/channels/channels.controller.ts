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
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { ChannelsService } from './channels.service';
import { CreateChannelDto } from './dto/create-channel.dto';
import { PrismaService } from '../prisma/prisma.service';

type JwtUser = { sub?: string; email?: string; user?: { id?: string; email?: string } };

@Controller('channels')
@UseGuards(AuthGuard('jwt'))
export class ChannelsController {
  constructor(
    private channelsService: ChannelsService,
    private prisma: PrismaService,
  ) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles('owner', 'admin')
  async create(@Body() body: CreateChannelDto) {
    return this.channelsService.create(body);
  }

  @Get(':id')
  async findById(@Param('id') id: string, @Req() req: { user: JwtUser }) {
    const c = await this.channelsService.findById(id);
    if (!c) throw new NotFoundException('Channel not found');

    // Verify user is member of the server this channel belongs to
    const userId =
      req.user.sub ||
      (req.user.user && typeof req.user.user === 'object'
        ? (req.user.user as Record<string, unknown>).id
        : null);

    if (!userId || typeof userId !== 'string') {
      throw new ForbiddenException('User ID not found in token');
    }

    const membership = await this.prisma.serverMember.findUnique({
      where: {
        userId_serverId: {
          userId,
          serverId: c.serverId,
        },
      },
    });

    if (!membership) {
      throw new ForbiddenException('You are not a member of this server');
    }

    return c;
  }

  @Get()
  async list(@Req() req: { user: JwtUser }, @Query('serverId') serverId?: string) {
    // Extract userId from JWT
    const userId =
      req.user.sub ||
      (req.user.user && typeof req.user.user === 'object'
        ? (req.user.user as Record<string, unknown>).id
        : null);

    if (!userId || typeof userId !== 'string') {
      throw new ForbiddenException('User ID not found in token');
    }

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

      return this.channelsService.findByServer(serverId);
    }

    // No serverId: return channels from all servers user is member of
    return this.channelsService.findAllForUser(userId);
  }

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(RolesGuard)
  @Roles('owner', 'admin')
  async deleteById(@Param('id') id: string, @Req() req: { user: JwtUser }) {
    const c = await this.channelsService.findById(id);
    if (!c) throw new NotFoundException('Channel not found');

    // Verify user is member of the server before deleting
    const userId =
      req.user.sub ||
      (req.user.user && typeof req.user.user === 'object'
        ? (req.user.user as Record<string, unknown>).id
        : null);

    if (!userId || typeof userId !== 'string') {
      throw new ForbiddenException('User ID not found in token');
    }

    const membership = await this.prisma.serverMember.findUnique({
      where: {
        userId_serverId: {
          userId,
          serverId: c.serverId,
        },
      },
    });

    if (!membership) {
      throw new ForbiddenException('You are not a member of this server');
    }

    // RolesGuard will check if user has owner/admin role
    await this.channelsService.deleteById(id);
  }
}

export default ChannelsController;
