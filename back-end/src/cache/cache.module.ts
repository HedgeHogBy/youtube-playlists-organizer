import { Module } from '@nestjs/common';
import { CacheService } from './cache.service';
import { PrismaService } from '../prisma.service';
import { CacheController } from './cache.controller';

@Module({
  controllers: [CacheController],
  providers: [CacheService, PrismaService],
  exports: [CacheService],
})
export class CacheModule {}
