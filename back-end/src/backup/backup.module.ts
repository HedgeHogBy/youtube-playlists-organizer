import { Module } from '@nestjs/common';
import { BackupService } from './backup.service';
import { PrismaService } from '../prisma.service';
import { BackupController } from './backup.controller';

@Module({
  controllers: [BackupController],
  providers: [BackupService, PrismaService],
  exports: [BackupService],
})
export class BackupModule {}
