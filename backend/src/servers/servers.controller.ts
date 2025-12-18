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
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { ServersService } from './servers.service';
import { CreateServerDto } from './dto/create-server.dto';
import { extractUserId, type JwtUser } from '../common/utils/extract-user';

@Controller('servers')
@UseGuards(AuthGuard('jwt'))
export class ServersController {
  constructor(private serversService: ServersService) {}

  @Post()
  async create(@Body() body: CreateServerDto, @Req() req: { user: JwtUser }) {
    const userId = extractUserId(req.user);

    return this.serversService.create(body, userId);
  }

  @Get(':id')
  async findById(@Param('id') id: string) {
    const s = await this.serversService.findById(id);
    if (!s) throw new NotFoundException('Server not found');
    return s;
  }

  @Get()
  async list(@Req() req: { user: JwtUser }) {
    const userId = extractUserId(req.user);
    return this.serversService.findAllForUser(userId);
  }

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(RolesGuard)
  @Roles('owner')
  async deleteById(@Param('id') id: string) {
    const s = await this.serversService.findById(id);
    if (!s) throw new NotFoundException('Server not found');

    // RolesGuard will verify user is OWNER before allowing deletion
    await this.serversService.deleteById(id);
  }

  @Get(':id/members')
  async getMembers(@Param('id') id: string) {
    const server = await this.serversService.findById(id);
    if (!server) throw new NotFoundException('Server not found');
    return this.serversService.getServerMembers(id);
  }
}

export default ServersController;
