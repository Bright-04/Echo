import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ServersService } from './servers.service';
import { ServersController } from './servers.controller';

@Module({
  imports: [PrismaModule],
  providers: [ServersService],
  controllers: [ServersController],
  exports: [ServersService],
})
export class ServersModule {}

export default ServersModule;
