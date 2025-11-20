import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { ProtectedController } from './protected.controller';
import { AuthService } from './auth/auth.service';

@Module({
  imports: [],
  controllers: [HealthController, ProtectedController],
  providers: [AuthService],
})
export class AppModule {}
