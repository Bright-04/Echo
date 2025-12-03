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

type JwtUser = { sub?: string; email?: string; user?: { id?: string; email?: string } };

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
    const userId =
      req.user.sub ||
      (req.user.user && typeof req.user.user === 'object'
        ? (req.user.user as Record<string, unknown>).id
        : null);

    if (!userId || typeof userId !== 'string') {
      throw new Error('User ID not found in token');
    }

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
    const userId =
      req.user.sub ||
      (req.user.user && typeof req.user.user === 'object'
        ? (req.user.user as Record<string, unknown>).id
        : null);

    if (!userId || typeof userId !== 'string') {
      throw new Error('User ID not found in token');
    }

    return this.invitesService.joinServerViaInvite(code, userId);
  }

  @Delete(':code')
  @HttpCode(204)
  async deleteInvite(@Param('code') code: string, @Req() req: { user: JwtUser }) {
    const userId =
      req.user.sub ||
      (req.user.user && typeof req.user.user === 'object'
        ? (req.user.user as Record<string, unknown>).id
        : null);

    if (!userId || typeof userId !== 'string') {
      throw new Error('User ID not found in token');
    }

    await this.invitesService.deleteInvite(code, userId);
  }
}
