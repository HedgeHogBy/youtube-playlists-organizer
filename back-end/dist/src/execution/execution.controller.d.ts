import { ExecutionService } from './execution.service';
import type { Request } from 'express';
import type { ExecutionState } from '../types';
export declare class ExecutionController {
    private readonly executionService;
    constructor(executionService: ExecutionService);
    saveExecutionState(req: Request, state: ExecutionState): Promise<{
        success: boolean;
    }>;
    getExecutionState(req: Request, executionId: string): Promise<ExecutionState | null>;
    clearExecutionState(req: Request, executionId: string): Promise<{
        success: boolean;
    }>;
    getActiveExecution(req: Request): Promise<{
        executionId: string | null;
    }>;
}
