import { Module } from '@nestjs/common';
import { LlmService } from './llm.service';
import { LlmController } from './llm.controller';
import { LlmRateLimitGuard } from './llm-rate-limit.guard';

@Module({
  controllers: [LlmController],
  providers: [LlmService, LlmRateLimitGuard],
  exports: [LlmService],
})
export class LlmModule {}
