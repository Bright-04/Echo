import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { ProtectedController } from './protected.controller';
import { AuthService } from './auth/auth.service';
import { JwtAuthGuard } from './auth/jwt.guard';

@Module({
  imports: [],
  controllers: [HealthController, ProtectedController],
  providers: [AuthService, JwtAuthGuard],
})
export class AppModule {}
