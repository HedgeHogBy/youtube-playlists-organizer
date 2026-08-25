import { type AppError, type ErrorCode } from './types';
export declare function createAppError(code: ErrorCode, message: string, userMessage: string, retryable?: boolean, retryAfter?: number): AppError;
export declare function normalizeError(error: unknown): AppError;
export declare function isAppError(error: unknown): error is AppError;
export declare function getUserErrorMessage(error: unknown): string;
export declare function isRetryableError(error: unknown): boolean;
export declare function getRetryDelay(error: unknown): number | undefined;
export declare function getStatusCodeForError(error: AppError): number;
