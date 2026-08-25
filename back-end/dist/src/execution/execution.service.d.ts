import { PrismaService } from '../prisma.service';
import type { ExecutionState } from '../types';
export declare class ExecutionService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    saveExecutionState(userId: string, state: ExecutionState): Promise<void>;
    getExecutionState(userId: string, executionId: string): Promise<ExecutionState | null>;
    clearExecutionState(userId: string, executionId: string): Promise<void>;
    hasActiveExecution(userId: string): Promise<string | null>;
}
