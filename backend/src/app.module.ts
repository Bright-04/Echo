import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import * as Joi from 'joi';
import configuration from './config/configuration';
import { HealthController } from './health.controller';
import { ProtectedController } from './protected.controller';
import { AuthService } from './auth/auth.service';
import { AuthModule } from './auth/auth.module';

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
    AuthModule,
  ],
  controllers: [HealthController, ProtectedController],
  providers: [AuthService],
})
export class AppModule {}
