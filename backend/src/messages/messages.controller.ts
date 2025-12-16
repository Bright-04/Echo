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
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { FileInterceptor } from '@nestjs/platform-express';
import { MessagesService } from './messages.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { UpdateMessageDto } from './dto/update-message.dto';
import { Patch } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { extractUserId, type JwtUser } from '../common/utils/extract-user';
import { StorageService } from '../storage/storage.service';

@Controller()
@UseGuards(AuthGuard('jwt'))
export class MessagesController {
  constructor(
    private messagesService: MessagesService,
    private prisma: PrismaService,
    private storageService: StorageService,
  ) {}

  @Post('channels/:channelId/messages')
  async create(
    @Param('channelId') channelId: string,
    @Body() body: Omit<CreateMessageDto, 'channelId'>,
    @Req() req: { user: JwtUser },
  ) {
    // Extract userId from JWT
    const userId = extractUserId(req.user);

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
    const userId = extractUserId(req.user);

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

    await this.messagesService.softDeleteById(id);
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
    const userId = extractUserId(req.user);

    // Only message author can edit their message
    if (m.authorId !== userId) {
      throw new ForbiddenException('You can only edit your own messages');
    }

    // Check if message is within 15-minute edit window
    const now = new Date();
    const createdAt = new Date(m.createdAt);
    const fifteenMinutesInMs = 15 * 60 * 1000;
    const timeSinceCreation = now.getTime() - createdAt.getTime();

    if (timeSinceCreation > fifteenMinutesInMs) {
      throw new ForbiddenException('Messages can only be edited within 15 minutes of creation');
    }

    // Check if message is deleted
    if (m.isDeleted) {
      throw new ForbiddenException('Cannot edit deleted messages');
    }

    return this.messagesService.updateContent(id, body.content);
  }

  @Post('messages/:id/attachments')
  @UseInterceptors(FileInterceptor('file'))
  async uploadAttachment(
    @Param('id') messageId: string,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: { user: JwtUser },
  ) {
    // Verify message exists and user is author
    const message = await this.messagesService.findById(messageId);
    if (!message) {
      throw new NotFoundException('Message not found');
    }

    const userId = extractUserId(req.user);
    if (message.authorId !== userId) {
      throw new ForbiddenException('You can only add attachments to your own messages');
    }

    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    // Upload to storage
    const result = await this.storageService.uploadFile(
      file,
      'attachments',
      this.storageService.getAttachmentValidation(),
    );

    // Create attachment record in database
    const attachment = await this.prisma.attachment.create({
      data: {
        messageId,
        filename: result.filename,
        url: result.url,
        mimeType: result.mimeType,
        size: result.size,
      },
    });

    return {
      message: 'Attachment uploaded successfully',
      attachment,
    };
  }

  @Get('messages/:id/attachments')
  async getAttachments(@Param('id') messageId: string, @Req() req: { user: JwtUser }) {
    // Verify message exists
    const message = await this.messagesService.findById(messageId);
    if (!message) {
      throw new NotFoundException('Message not found');
    }

    // Get channel to verify user has access
    const channel = await this.prisma.channel.findUnique({
      where: { id: message.channelId },
      select: { serverId: true },
    });

    if (!channel) {
      throw new NotFoundException('Channel not found');
    }

    const userId = extractUserId(req.user);
    const membership = await this.prisma.serverMember.findUnique({
      where: {
        userId_serverId: { userId, serverId: channel.serverId },
      },
    });

    if (!membership) {
      throw new ForbiddenException('You must be a member of this server to view attachments');
    }

    // Get all attachments for the message
    const attachments = await this.prisma.attachment.findMany({
      where: { messageId },
      orderBy: { createdAt: 'asc' },
    });

    return attachments;
  }

  @Delete('attachments/:id')
  @HttpCode(204)
  async deleteAttachment(@Param('id') attachmentId: string, @Req() req: { user: JwtUser }) {
    // Get attachment
    const attachment = await this.prisma.attachment.findUnique({
      where: { id: attachmentId },
      include: { message: true },
    });

    if (!attachment) {
      throw new NotFoundException('Attachment not found');
    }

    const userId = extractUserId(req.user);

    // Verify user is message author or server admin/owner
    const isAuthor = attachment.message.authorId === userId;

    const channel = await this.prisma.channel.findUnique({
      where: { id: attachment.message.channelId },
      select: { serverId: true },
    });

    if (!channel) {
      throw new NotFoundException('Channel not found');
    }

    const membership = await this.prisma.serverMember.findUnique({
      where: {
        userId_serverId: { userId, serverId: channel.serverId },
      },
    });

    const isAdmin = membership && (membership.role === 'ADMIN' || membership.role === 'OWNER');

    if (!isAuthor && !isAdmin) {
      throw new ForbiddenException('You can only delete your own attachments or be a server admin');
    }

    // Delete from storage
    try {
      const filePath = attachment.url.split('/').slice(-2).join('/');
      await this.storageService.deleteFile(filePath);
    } catch (error) {
      // Log error but continue with database deletion
      console.error('Failed to delete file from storage:', error);
    }

    // Delete from database
    await this.prisma.attachment.delete({ where: { id: attachmentId } });
  }
}

export default MessagesController;
