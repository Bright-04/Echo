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
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { extractUserId, type JwtUser } from '../common/utils/extract-user';

@Controller('invites')
@UseGuards(AuthGuard('jwt'))
export class InvitesController {
  constructor(private invitesService: InvitesService) {}

  @Post('servers/:serverId')
  @UseGuards(RolesGuard)
  @Roles('owner', 'admin')
  async createInvite(
    @Param('serverId') serverId: string,
    @Body() dto: CreateInviteDto,
    @Req() req: { user: JwtUser },
  ) {
    const userId = extractUserId(req.user);

    return this.invitesService.createInvite(serverId, userId, dto);
  }

  @Get('servers/:serverId/list')
  @UseGuards(RolesGuard)
  @Roles('owner', 'admin')
  async getServerInvites(@Param('serverId') serverId: string) {
    return this.invitesService.getServerInvites(serverId);
  }

  @Get(':code')
  async getInvite(@Param('code') code: string) {
    return this.invitesService.getInviteByCode(code);
  }

  @Post(':code/join')
  async joinServer(@Param('code') code: string, @Req() req: { user: JwtUser }) {
    const userId = extractUserId(req.user);

    return this.invitesService.joinServerViaInvite(code, userId);
  }

  @Delete(':code')
  @HttpCode(204)
  async deleteInvite(@Param('code') code: string, @Req() req: { user: JwtUser }) {
    const userId = extractUserId(req.user);

    await this.invitesService.deleteInvite(code, userId);
  }
}
