import {
  Controller,
  Post,
  Body,
  Get,
  Param,
  NotFoundException,
  Delete,
  HttpCode,
} from '@nestjs/common';
import { ServersService } from './servers.service';
import { CreateServerDto } from './dto/create-server.dto';

@Controller('servers')
export class ServersController {
  constructor(private serversService: ServersService) {}

  @Post()
  async create(@Body() body: CreateServerDto) {
    return this.serversService.create(body);
  }

  @Get(':id')
  async findById(@Param('id') id: string) {
    const s = await this.serversService.findById(id);
    if (!s) throw new NotFoundException('Server not found');
    return s;
  }

  @Get()
  async list() {
    return this.serversService.findAll();
  }

  @Delete(':id')
  @HttpCode(204)
  async deleteById(@Param('id') id: string) {
    const s = await this.serversService.findById(id);
    if (!s) throw new NotFoundException('Server not found');
    await this.serversService.deleteById(id);
  }
}

export default ServersController;
