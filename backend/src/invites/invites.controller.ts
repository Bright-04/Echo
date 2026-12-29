import {
  Controller,
  Post,
  Get,
  Delete,
  Param,
  Body,
  UseGuards,
  Req,
  HttpCode,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { InvitesService } from './invites.service';
import { CreateInviteDto } from './dto/create-invite.dto';
import { AccessService } from '../common/access/access.service';
import { PresenceService } from '../realtime/presence.service';
import { extractUserId, type JwtUser } from '../common/utils/extract-user';

@Controller('invites')
@UseGuards(AuthGuard('jwt'))
export class InvitesController {
  constructor(
    private invitesService: InvitesService,
    private access: AccessService,
    private presence: PresenceService,
  ) {}

  @Post('servers/:serverId')
  async createInvite(
    @Param('serverId') serverId: string,
    @Body() dto: CreateInviteDto,
    @Req() req: { user: JwtUser },
  ) {
    const userId = extractUserId(req.user);
    await this.access.requireServerRole(userId, serverId, 'ADMIN');
    return this.invitesService.createInvite(serverId, userId, dto);
  }

  @Get('servers/:serverId/list')
  async getServerInvites(@Param('serverId') serverId: string, @Req() req: { user: JwtUser }) {
    await this.access.requireServerRole(extractUserId(req.user), serverId, 'ADMIN');
    return this.invitesService.getServerInvites(serverId);
  }

  @Get(':code')
  async getInvite(@Param('code') code: string) {
    return this.invitesService.getInviteByCode(code);
  }

  @Post(':code/join')
  async joinServer(@Param('code') code: string, @Req() req: { user: JwtUser }) {
    const userId = extractUserId(req.user);
    const member = await this.invitesService.joinServerViaInvite(code, userId);
    await this.presence.announce(userId);
    return member;
  }

  @Delete(':code')
  @HttpCode(204)
  async deleteInvite(@Param('code') code: string, @Req() req: { user: JwtUser }) {
    const invite = await this.invitesService.getInviteByCode(code);
    await this.access.requireServerRole(extractUserId(req.user), invite.serverId, 'ADMIN');
    await this.invitesService.deleteInvite(code);
  }
}
