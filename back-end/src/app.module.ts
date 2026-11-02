import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma.module';
import { AuthModule } from './auth/auth.module';
import { YoutubeModule } from './youtube/youtube.module';
import { LlmModule } from './llm/llm.module';
import { BackupModule } from './backup/backup.module';
import { CacheModule } from './cache/cache.module';
import { ExecutionModule } from './execution/execution.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    YoutubeModule,
    LlmModule,
    BackupModule,
    CacheModule,
    ExecutionModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
