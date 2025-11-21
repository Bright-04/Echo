import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ServersService } from './servers.service';
import { ServersController } from './servers.controller';
import { RolesGuard } from '../common/guards/roles.guard';

@Module({
  imports: [PrismaModule],
  providers: [ServersService, RolesGuard],
  controllers: [ServersController],
  exports: [ServersService],
})
export class ServersModule {}

export default ServersModule;
