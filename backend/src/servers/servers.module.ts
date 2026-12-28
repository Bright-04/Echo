import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { StorageModule } from '../storage/storage.module';
import { ServersService } from './servers.service';
import { ServersController } from './servers.controller';
import { AccessModule } from '../common/access/access.module';

@Module({
  imports: [PrismaModule, StorageModule, AccessModule],
  providers: [ServersService],
  controllers: [ServersController],
  exports: [ServersService],
})
export class ServersModule {}

export default ServersModule;
