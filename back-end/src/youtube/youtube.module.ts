import { Module } from '@nestjs/common';
import { YoutubeService } from './youtube.service';
import { PrismaService } from '../prisma.service';
import { YoutubeController } from './youtube.controller';

@Module({
  controllers: [YoutubeController],
  providers: [YoutubeService, PrismaService],
  exports: [YoutubeService],
})
export class YoutubeModule {}
