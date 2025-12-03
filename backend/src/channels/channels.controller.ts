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
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { ChannelsService } from './channels.service';
import { CreateChannelDto } from './dto/create-channel.dto';

@Controller('channels')
@UseGuards(AuthGuard('jwt'))
export class ChannelsController {
  constructor(private channelsService: ChannelsService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles('owner', 'admin')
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
  @UseGuards(RolesGuard)
  @Roles('owner', 'admin')
  async deleteById(@Param('id') id: string) {
    const c = await this.channelsService.findById(id);
    if (!c) throw new NotFoundException('Channel not found');
    await this.channelsService.deleteById(id);
  }
}

export default ChannelsController;
