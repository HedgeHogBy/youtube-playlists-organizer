// Error handling utilities
// Requirements: 1.7, 2.9, 8.5

import { type AppError, ErrorCodes, type ErrorCode } from './types';

/**
 * Creates a standardized AppError object
 */
export function createAppError(
  code: ErrorCode,
  message: string,
  userMessage: string,
  retryable: boolean = false,
  retryAfter?: number,
): AppError {
  return {
    code,
    message,
    userMessage,
    retryable,
    retryAfter,
  };
}

/**
 * Converts various error types into AppError
 */
export function normalizeError(error: unknown): AppError {
  // Already an AppError
  if (isAppError(error)) {
    return error;
  }

  // Network errors
  if (error instanceof TypeError && error.message.includes('fetch')) {
    return createAppError(
      ErrorCodes.NETWORK_ERROR,
      error.message,
      'Network connection failed. Please check your internet connection and try again.',
      true,
    );
  }

  // YouTube API errors
  if (isYouTubeAPIError(error)) {
    return handleYouTubeError(error);
  }

  // Generic error
  if (error instanceof Error) {
    return createAppError(
      ErrorCodes.UNKNOWN_ERROR,
      error.message,
      'An unexpected error occurred. Please try again.',
      true,
    );
  }

  // Unknown error type
  return createAppError(
    ErrorCodes.UNKNOWN_ERROR,
    String(error),
    'An unexpected error occurred. Please try again.',
    true,
  );
}

/**
 * Type guard for AppError
 */
export function isAppError(error: unknown): error is AppError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    'message' in error &&
    'userMessage' in error &&
    'retryable' in error
  );
}

/**
 * Type guard for YouTube API errors
 */
function isYouTubeAPIError(
  error: unknown,
): error is { status: number; message: string } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    typeof (error as { status: unknown }).status === 'number'
  );
}

/**
 * Handles YouTube API specific errors
 */
function handleYouTubeError(error: {
  status: number;
  message: string;
}): AppError {
  switch (error.status) {
    case 401:
      return createAppError(
        ErrorCodes.AUTH_EXPIRED,
        'YouTube authentication expired',
        'Your YouTube session has expired. Please reconnect your account.',
        false,
      );

    case 403:
      // Check if it's a quota error
      if (error.message.includes('quota')) {
        return createAppError(
          ErrorCodes.YOUTUBE_QUOTA,
          'YouTube API quota exceeded',
          'YouTube API quota has been exceeded. Please try again tomorrow.',
          false,
        );
      }
      return createAppError(
        ErrorCodes.AUTH_REVOKED,
        'YouTube access revoked',
        'Access to your YouTube account has been revoked. Please reconnect your account.',
        false,
      );

    case 429:
      return createAppError(
        ErrorCodes.YOUTUBE_RATE_LIMIT,
        'YouTube API rate limit exceeded',
        'Too many requests. Please wait a moment and try again.',
        true,
        60, // Retry after 60 seconds
      );

    case 404:
      return createAppError(
        ErrorCodes.RESOURCE_NOT_FOUND,
        'YouTube resource not found',
        'The requested playlist or video was not found.',
        false,
      );

    case 500:
    case 502:
    case 503:
      return createAppError(
        ErrorCodes.YOUTUBE_SERVER_ERROR,
        'YouTube server error',
        'YouTube is experiencing issues. Please try again later.',
        true,
      );

    default:
      return createAppError(
        ErrorCodes.YOUTUBE_API_ERROR,
        error.message || 'YouTube API error',
        'An error occurred while communicating with YouTube. Please try again.',
        true,
      );
  }
}

/**
 * Gets a user-friendly error message for display
 */
export function getUserErrorMessage(error: unknown): string {
  const appError = normalizeError(error);
  return appError.userMessage;
}

/**
 * Checks if an error is retryable
 */
export function isRetryableError(error: unknown): boolean {
  const appError = normalizeError(error);
  return appError.retryable;
}

/**
 * Gets the retry delay in seconds for rate-limited errors
 */
export function getRetryDelay(error: unknown): number | undefined {
  const appError = normalizeError(error);
  return appError.retryAfter;
}

/**
 * Maps AppError codes to HTTP status codes
 */
export function getStatusCodeForError(error: AppError): number {
  switch (error.code) {
    case 'AUTH_EXPIRED':
    case 'AUTH_REVOKED':
    case 'YOUTUBE_UNAUTHORIZED':
    case 'UNAUTHORIZED':
      return 401;
    case 'YOUTUBE_QUOTA':
    case 'YOUTUBE_RATE_LIMIT':
    case 'LLM_RATE_LIMIT':
      return 429;
    case 'NETWORK_ERROR':
    case 'TIER_UNAVAILABLE':
    case 'LLM_UNAVAILABLE':
      return 503;
    case 'NOT_FOUND':
    case 'RESOURCE_NOT_FOUND':
      return 404;
    case 'INVALID_REQUEST':
    case 'INVALID_API_KEY':
    case 'INVALID_SNAPSHOT':
    case 'TOKEN_LIMIT_EXCEEDED':
      return 400;
    case 'EXECUTION_INTERRUPTED':
      return 409;
    default:
      return 500;
  }
}
