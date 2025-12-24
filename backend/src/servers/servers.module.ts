import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { StorageModule } from '../storage/storage.module';
import { ServersService } from './servers.service';
import { ServersController } from './servers.controller';
import { RolesGuard } from '../common/guards/roles.guard';

@Module({
  imports: [PrismaModule, StorageModule],
  providers: [ServersService, RolesGuard],
  controllers: [ServersController],
  exports: [ServersService],
})
export class ServersModule {}

export default ServersModule;
