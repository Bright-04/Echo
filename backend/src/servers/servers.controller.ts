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
  Patch,
  BadRequestException,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '@nestjs/passport';
import { AccessService } from '../common/access/access.service';
import { ServersService } from './servers.service';
import { CreateServerDto } from './dto/create-server.dto';
import { UpdateServerDto } from './dto/update-server.dto';
import { extractUserId, type JwtUser } from '../common/utils/extract-user';
import { Role } from '@prisma/client';
import { StorageService } from '../storage/storage.service';
import { EvictionService } from '../realtime/eviction.service';

const MAX_ICON_BYTES = 5 * 1024 * 1024;

@Controller('servers')
@UseGuards(AuthGuard('jwt'))
export class ServersController {
  constructor(
    private serversService: ServersService,
    private storageService: StorageService,
    private access: AccessService,
    private eviction: EvictionService,
  ) {}

  @Post()
  async create(@Body() body: CreateServerDto, @Req() req: { user: JwtUser }) {
    const userId = extractUserId(req.user);

    return this.serversService.create(body, userId);
  }

  @Get(':id')
  async findById(@Param('id') id: string, @Req() req: { user: JwtUser }) {
    await this.access.requireServerMember(extractUserId(req.user), id);
    return this.serversService.findById(id);
  }

  @Get()
  async list(@Req() req: { user: JwtUser }) {
    const userId = extractUserId(req.user);
    return this.serversService.findAllForUser(userId);
  }

  @Delete(':id')
  @HttpCode(204)
  async deleteById(@Param('id') id: string, @Req() req: { user: JwtUser }) {
    await this.access.requireServerRole(extractUserId(req.user), id, Role.OWNER);
    const channelIds = await this.serversService.deleteById(id);
    await this.eviction.recheckChannels(channelIds);
  }

  @Get(':id/members')
  async getMembers(@Param('id') id: string, @Req() req: { user: JwtUser }) {
    await this.access.requireServerMember(extractUserId(req.user), id);
    return this.serversService.getServerMembers(id);
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateServerDto,
    @Req() req: { user: JwtUser },
  ) {
    await this.access.requireServerRole(extractUserId(req.user), id, Role.ADMIN);
    return this.serversService.update(id, dto);
  }

  @Post(':id/icon')
  // Interceptors run before the handler, so cap what a caller can make us buffer
  // before their role is checked.
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_ICON_BYTES } }))
  async uploadIcon(
    @Param('id') serverId: string,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: { user: JwtUser },
  ) {
    await this.access.requireServerRole(extractUserId(req.user), serverId, Role.ADMIN);
    const server = await this.serversService.findById(serverId);
    if (!server) throw new NotFoundException('Server not found');

    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    // Upload to storage
    const result = await this.storageService.uploadFile(
      file,
      'server-icons',
      this.storageService.getAvatarValidation(), // Same validation as avatars
    );

    // Delete old icon if exists
    if (server.iconUrl) {
      try {
        const oldPath = server.iconUrl.split('/').slice(-2).join('/');
        await this.storageService.deleteFile(oldPath);
      } catch (error) {
        // Ignore errors when deleting old icon
      }
    }

    // Update server's iconUrl
    const updated = await this.serversService.update(serverId, {
      iconUrl: result.url,
    });

    return updated;
  }

  @Delete(':id/members/:userId')
  @HttpCode(204)
  async kickMember(
    @Param('id') serverId: string,
    @Param('userId') userId: string,
    @Req() req: { user: JwtUser },
  ) {
    const actor = await this.access.requireServerRole(
      extractUserId(req.user),
      serverId,
      Role.ADMIN,
    );
    await this.access.requireOutranks(actor, userId);

    try {
      await this.serversService.removeMember(serverId, userId);
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : 'Failed to remove member',
      );
    }
    await this.eviction.recheckUser(userId);
  }

  @Patch(':id/members/:userId')
  async changeRole(
    @Param('id') serverId: string,
    @Param('userId') userId: string,
    @Body() dto: { role: Role },
    @Req() req: { user: JwtUser },
  ) {
    await this.access.requireServerRole(extractUserId(req.user), serverId, Role.OWNER);

    try {
      return await this.serversService.updateMemberRole(serverId, userId, dto.role);
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : 'Failed to update member role',
      );
    }
  }
}

export default ServersController;
