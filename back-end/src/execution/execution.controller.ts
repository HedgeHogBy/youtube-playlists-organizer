import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  UseGuards,
  Req,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ExecutionService } from './execution.service';
import type { AuthenticatedRequest } from '../auth/auth.types';
import type { ExecutionState } from '../types';

@Controller('api/execution')
@UseGuards(AuthGuard('jwt'))
export class ExecutionController {
  constructor(private readonly executionService: ExecutionService) {}

  @Post('state')
  async saveExecutionState(
    @Req() req: AuthenticatedRequest,
    @Body('state') state: ExecutionState,
  ) {
    const userId = req.user?.id ?? '';
    await this.executionService.saveExecutionState(userId, state);
    return { success: true };
  }

  @Get('state/:executionId')
  async getExecutionState(
    @Req() req: AuthenticatedRequest,
    @Param('executionId') executionId: string,
  ) {
    const userId = req.user?.id ?? '';
    return this.executionService.getExecutionState(userId, executionId);
  }

  @Delete('state/:executionId')
  async clearExecutionState(
    @Req() req: AuthenticatedRequest,
    @Param('executionId') executionId: string,
  ) {
    const userId = req.user?.id ?? '';
    await this.executionService.clearExecutionState(userId, executionId);
    return { success: true };
  }

  @Get('active')
  async getActiveExecution(@Req() req: AuthenticatedRequest) {
    const userId = req.user?.id ?? '';
    const executionId = await this.executionService.hasActiveExecution(userId);
    return { executionId };
  }
}
