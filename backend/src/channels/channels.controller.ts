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
} from '@nestjs/common';
import { ChannelsService } from './channels.service';
import { CreateChannelDto } from './dto/create-channel.dto';

@Controller('channels')
export class ChannelsController {
  constructor(private channelsService: ChannelsService) {}

  @Post()
  async create(@Body() body: CreateChannelDto) {
    return this.channelsService.create(body);
  }

  @Get(':id')
  async findById(@Param('id') id: string) {
    const c = await this.channelsService.findById(id);
    if (!c) throw new NotFoundException('Channel not found');
    return c;
  }

  @Get()
  async list(@Query('serverId') serverId?: string) {
    if (serverId) return this.channelsService.findByServer(serverId);
    return this.channelsService.findAll();
  }

  @Delete(':id')
  @HttpCode(204)
  async deleteById(@Param('id') id: string) {
    const c = await this.channelsService.findById(id);
    if (!c) throw new NotFoundException('Channel not found');
    await this.channelsService.deleteById(id);
  }
}

export default ChannelsController;
