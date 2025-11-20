import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { ProtectedController } from './protected.controller';

@Module({
  imports: [],
  controllers: [HealthController, ProtectedController],
  providers: [],
})
export class AppModule {}
