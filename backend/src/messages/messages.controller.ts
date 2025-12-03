import {
  Controller,
  Post,
  Body,
  Get,
  Param,
  NotFoundException,
  Delete,
  HttpCode,
  UseGuards,
  Req,
  ForbiddenException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { MessagesService } from './messages.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { UpdateMessageDto } from './dto/update-message.dto';
import { Patch } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

type JwtUser = { sub?: string; email?: string; user?: { id?: string; email?: string } };

@Controller()
@UseGuards(AuthGuard('jwt'))
export class MessagesController {
  constructor(
    private messagesService: MessagesService,
    private prisma: PrismaService,
  ) {}

  @Post('channels/:channelId/messages')
  async create(
    @Param('channelId') channelId: string,
    @Body() body: Omit<CreateMessageDto, 'channelId'>,
    @Req() req: { user: JwtUser },
  ) {
    // Extract userId from JWT
    const userId =
      req.user.sub ||
      (req.user.user && typeof req.user.user === 'object'
        ? (req.user.user as Record<string, unknown>).id
        : null);

    if (!userId || typeof userId !== 'string') {
      throw new ForbiddenException('User ID not found in token');
    }

    // Get channel to find serverId
    const channel = await this.prisma.channel.findUnique({
      where: { id: channelId },
      select: { serverId: true },
    });

    if (!channel) {
      throw new NotFoundException('Channel not found');
    }

    // Verify user is a member of the server
    const membership = await this.prisma.serverMember.findUnique({
      where: {
        userId_serverId: { userId, serverId: channel.serverId },
      },
    });

    if (!membership) {
      throw new ForbiddenException('You must be a member of this server to send messages');
    }

    return this.messagesService.create({ ...body, channelId, authorId: userId });
  }

  @Get('channels/:channelId/messages')
  async list(@Param('channelId') channelId: string, @Req() req: { user: JwtUser }) {
    // Extract userId from JWT
    const userId =
      req.user.sub ||
      (req.user.user && typeof req.user.user === 'object'
        ? (req.user.user as Record<string, unknown>).id
        : null);

    if (!userId || typeof userId !== 'string') {
      throw new ForbiddenException('User ID not found in token');
    }

    // Get channel to find serverId
    const channel = await this.prisma.channel.findUnique({
      where: { id: channelId },
      select: { serverId: true },
    });

    if (!channel) {
      throw new NotFoundException('Channel not found');
    }

    // Verify user is a member of the server
    const membership = await this.prisma.serverMember.findUnique({
      where: {
        userId_serverId: { userId, serverId: channel.serverId },
      },
    });

    if (!membership) {
      throw new ForbiddenException('You must be a member of this server to view messages');
    }

    return this.messagesService.findByChannel(channelId);
  }

  @Delete('messages/:id')
  @HttpCode(204)
  async deleteById(@Param('id') id: string, @Req() req: { user: JwtUser }) {
    const m = await this.messagesService.findById(id);
    if (!m) throw new NotFoundException('Message not found');

    // Extract userId from JWT
    const userId =
      req.user.sub ||
      (req.user.user && typeof req.user.user === 'object'
        ? (req.user.user as Record<string, unknown>).id
        : null);

    if (!userId || typeof userId !== 'string') {
      throw new ForbiddenException('User ID not found in token');
    }

    // Get channel to find serverId
    const channel = await this.prisma.channel.findUnique({
      where: { id: m.channelId },
      select: { serverId: true },
    });

    if (!channel) {
      throw new NotFoundException('Channel not found');
    }

    // Check if user is message author OR server admin/owner
    const isAuthor = m.authorId === userId;
    const membership = await this.prisma.serverMember.findUnique({
      where: {
        userId_serverId: { userId, serverId: channel.serverId },
      },
    });

    const isAdmin = membership && (membership.role === 'ADMIN' || membership.role === 'OWNER');

    if (!isAuthor && !isAdmin) {
      throw new ForbiddenException('You can only delete your own messages or be a server admin');
    }

    await this.messagesService.deleteById(id);
  }

  @Patch('messages/:id')
  async updateMessage(
    @Param('id') id: string,
    @Body() body: UpdateMessageDto,
    @Req() req: { user: JwtUser },
  ) {
    const m = await this.messagesService.findById(id);
    if (!m) throw new NotFoundException('Message not found');

    // Extract userId from JWT
    const userId =
      req.user.sub ||
      (req.user.user && typeof req.user.user === 'object'
        ? (req.user.user as Record<string, unknown>).id
        : null);

    if (!userId || typeof userId !== 'string') {
      throw new ForbiddenException('User ID not found in token');
    }

    // Only message author can edit their message
    if (m.authorId !== userId) {
      throw new ForbiddenException('You can only edit your own messages');
    }

    return this.messagesService.updateContent(id, body.content);
  }
}

export default MessagesController;
