import type { ExecutionState, PendingOperation, ExecutionResult, CategorySuggestion, AppError } from '../types';
import { type TokenRefreshCallback } from '../youtube/youtube.api';
export declare function generateExecutionId(): string;
export declare function createExecutionState(categories: CategorySuggestion[], sourcePlaylistItemIds?: string[]): ExecutionState;
export declare function createRetryExecutionState(state: ExecutionState, failedOps: {
    operation: string;
    error: string;
    retryable: boolean;
}[], categories?: CategorySuggestion[]): ExecutionState;
export declare function saveExecutionState(state: ExecutionState): void;
export declare function getExecutionState(executionId?: string): ExecutionState | null;
export declare function clearExecutionState(executionId?: string): void;
export declare function markOperationCompleted(state: ExecutionState, operationIndex: number, playlistId?: string): ExecutionState;
export declare function updateExecutionStatus(state: ExecutionState, status: ExecutionState['status']): ExecutionState;
export declare function canResumeExecution(state: ExecutionState | null): boolean;
export declare function getNextPendingOperation(state: ExecutionState): PendingOperation | null;
export declare function getRemainingOperationsCount(state: ExecutionState): number;
export declare function getCompletedOperationsCount(state: ExecutionState): number;
export declare function getExecutionProgress(state: ExecutionState): number;
export interface ResumeExecutionOptions {
    onTokenRefresh?: TokenRefreshCallback;
    onProgress?: (completed: number, total: number, currentOperation: PendingOperation) => void;
    onOperationError?: (operation: PendingOperation, error: AppError) => void;
    stopOnError?: boolean;
}
export interface ResumeExecutionResult {
    state: ExecutionState;
    result: ExecutionResult;
    success: boolean;
}
export declare function resumeExecution(state: ExecutionState, accessToken: string, categories: CategorySuggestion[], options?: ResumeExecutionOptions): Promise<ResumeExecutionResult>;
export declare function isValidExecutionState(state: unknown): state is ExecutionState;
export interface ExecutionService {
    saveExecutionState(state: ExecutionState): void;
    getExecutionState(executionId?: string): ExecutionState | null;
    resumeExecution(state: ExecutionState, accessToken: string, categories: CategorySuggestion[], options?: ResumeExecutionOptions): Promise<ResumeExecutionResult>;
}
