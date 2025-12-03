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

type JwtUser = { sub?: string; email?: string; user?: { id?: string; email?: string } };

@Controller('servers')
@UseGuards(AuthGuard('jwt'))
export class ServersController {
  constructor(private serversService: ServersService) {}

  @Post()
  async create(@Body() body: CreateServerDto, @Req() req: { user: JwtUser }) {
    // Extract userId from JWT payload
    const userId =
      req.user.sub ||
      (req.user.user && typeof req.user.user === 'object'
        ? (req.user.user as Record<string, unknown>).id
        : null);

    if (!userId || typeof userId !== 'string') {
      throw new Error('User ID not found in token');
    }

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
    // Extract userId from JWT
    const userId =
      req.user.sub ||
      (req.user.user && typeof req.user.user === 'object'
        ? (req.user.user as Record<string, unknown>).id
        : null);

    if (!userId || typeof userId !== 'string') {
      throw new Error('User ID not found in token');
    }

    return this.serversService.findAllForUser(userId);
  }

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(RolesGuard)
  @Roles('owner')
  async deleteById(@Param('id') id: string, @Req() req: { user: JwtUser }) {
    const s = await this.serversService.findById(id);
    if (!s) throw new NotFoundException('Server not found');

    // Verify user is member before deleting (RolesGuard will check OWNER role)
    const userId =
      req.user.sub ||
      (req.user.user && typeof req.user.user === 'object'
        ? (req.user.user as Record<string, unknown>).id
        : null);

    if (!userId || typeof userId !== 'string') {
      throw new Error('User ID not found in token');
    }

    await this.serversService.deleteById(id);
  }
}

export default ServersController;
