import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type {
  ExecutionState,
  CompletedOperation,
  PendingOperation,
} from '../types';

@Injectable()
export class ExecutionService {
  constructor(private readonly prisma: PrismaService) {}

  async saveExecutionState(
    userId: string,
    state: ExecutionState,
  ): Promise<void> {
    await this.prisma.executionState.upsert({
      where: { stateId: state.executionId },
      update: {
        userId,
        status: state.status,
        completedOps: state.completedOperations as any,
        pendingOps: state.pendingOperations as any,
        lastSuccessful: state.lastSuccessfulIndex,
      },
      create: {
        userId,
        stateId: state.executionId,
        status: state.status,
        completedOps: state.completedOperations as any,
        pendingOps: state.pendingOperations as any,
        lastSuccessful: state.lastSuccessfulIndex,
      },
    });
  }

  async getExecutionState(
    userId: string,
    executionId: string,
  ): Promise<ExecutionState | null> {
    const state = await this.prisma.executionState.findUnique({
      where: { stateId: executionId },
    });

    if (!state || state.userId !== userId) {
      return null;
    }

    return {
      executionId: state.stateId,
      status: state.status as ExecutionState['status'],
      completedOperations:
        state.completedOps as unknown as CompletedOperation[],
      pendingOperations: state.pendingOps as unknown as PendingOperation[],
      lastSuccessfulIndex: state.lastSuccessful,
    };
  }

  async clearExecutionState(
    userId: string,
    executionId: string,
  ): Promise<void> {
    const state = await this.prisma.executionState.findUnique({
      where: { stateId: executionId },
    });

    if (state && state.userId === userId) {
      await this.prisma.executionState.delete({
        where: { stateId: executionId },
      });
    }
  }

  async hasActiveExecution(userId: string): Promise<string | null> {
    const active = await this.prisma.executionState.findFirst({
      where: {
        userId,
        status: { in: ['in_progress', 'paused'] },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return active ? active.stateId : null;
  }
}
