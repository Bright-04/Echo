import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { MessagesModule } from '../messages/messages.module';
import { AccessModule } from '../common/access/access.module';
import { UsersModule } from '../users/users.module';
import { PrismaModule } from '../prisma/prisma.module';
import { EvictionService } from './eviction.service';
import { PresenceService } from './presence.service';
import { RealtimeGateway } from './realtime.gateway';
import { RealtimeRooms } from './realtime.rooms';
import { TypingService } from './typing.service';
import { VoiceService } from './voice.service';

@Module({
  imports: [PrismaModule, AuthModule, UsersModule, MessagesModule, AccessModule],
  providers: [
    RealtimeGateway,
    RealtimeRooms,
    PresenceService,
    TypingService,
    VoiceService,
    EvictionService,
  ],
  exports: [PresenceService, VoiceService, EvictionService],
})
export class RealtimeModule {}

export default RealtimeModule;
