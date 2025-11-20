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
import { MessagesService } from './messages.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { UpdateMessageDto } from './dto/update-message.dto';
import { Patch } from '@nestjs/common';

@Controller()
export class MessagesController {
  constructor(private messagesService: MessagesService) {}

  @Post('channels/:channelId/messages')
  async create(
    @Param('channelId') channelId: string,
    @Body() body: Omit<CreateMessageDto, 'channelId'>,
  ) {
    return this.messagesService.create({ ...body, channelId });
  }

  @Get('channels/:channelId/messages')
  async list(@Param('channelId') channelId: string) {
    return this.messagesService.findByChannel(channelId);
  }

  @Delete('messages/:id')
  @HttpCode(204)
  async deleteById(@Param('id') id: string) {
    const m = await this.messagesService.findById(id);
    if (!m) throw new NotFoundException('Message not found');
    await this.messagesService.deleteById(id);
  }

  @Patch('messages/:id')
  async updateMessage(@Param('id') id: string, @Body() body: UpdateMessageDto) {
    const m = await this.messagesService.findById(id);
    if (!m) throw new NotFoundException('Message not found');
    return this.messagesService.updateContent(id, body.content);
  }
}

export default MessagesController;
