import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import * as Joi from 'joi';
import { configuration } from './config/configuration';
import { HealthController } from './health.controller';
import { ProtectedController } from './protected.controller';
import { AuthService } from './auth/auth.service';
import { AuthModule } from './auth/auth.module';
import { PrismaModule } from './prisma/prisma.module';
import { ServersModule } from './servers/servers.module';
import { ChannelsModule } from './channels/channels.module';
import { MessagesModule } from './messages/messages.module';
import { UsersModule } from './users/users.module';
import { RealtimeModule } from './realtime/realtime.module';
import { InvitesModule } from './invites/invites.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validationSchema: Joi.object({
        NEXTAUTH_SECRET: Joi.string().required(),
        DATABASE_URL: Joi.string().uri().required(),
        PORT: Joi.number().optional(),
      }),
    }),
    // Register typed feature so other modules can `@Inject(configuration.KEY)`
    ConfigModule.forFeature(configuration),
    AuthModule,
    PrismaModule,
    ServersModule,
    UsersModule,
    ChannelsModule,
    MessagesModule,
    RealtimeModule,
    InvitesModule,
  ],
  controllers: [HealthController, ProtectedController],
  providers: [AuthService],
})
export class AppModule {}
