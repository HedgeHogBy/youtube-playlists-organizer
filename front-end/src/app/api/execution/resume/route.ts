/**
 * Execution Resume API routes
 * Requirements: 11.6
 * 
 * POST /api/execution/resume - Resume paused execution
 */

import { type NextRequest, NextResponse } from 'next/server';

import { auth, type YouTubeSession } from '@/lib/next-auth';
import { 
  resumeExecution,
  isValidExecutionState,
  canResumeExecution,
  getExecutionProgress,
  getRemainingOperationsCount,
  type ResumeExecutionResult,
} from '@/lib/execution';
import { isAppError } from '@/lib/youtube';
import type { ExecutionState, CategorySuggestion, AppError, ExecutionResult } from '@/lib/types';

/**
 * Request body for POST /api/execution/resume
 */
interface ResumeRequest {
  /** The execution state to resume from */
  executionState: ExecutionState;
  /** The original category suggestions (needed for playlist names) */
  categories: CategorySuggestion[];
}

/**
 * Response type for POST /api/execution/resume
 */
interface ResumeResponse {
  /** Whether execution completed successfully */
  success: boolean;
  /** Final execution state */
  state: ExecutionState;
  /** Execution result summary */
  result: ExecutionResult;
  /** Progress percentage (0-100) */
  progress: number;
  /** Number of remaining operations */
  remainingOperations: number;
}

/**
 * Error response type
 */
interface ErrorResponse {
  error: string;
  message: string;
  retryable?: boolean;
  retryAfter?: number;
}

/**
 * POST /api/execution/resume
 * 
 * Resumes a paused execution from the last successful operation.
 * Requirement 11.6: Preserve operation state and provide "Resume" option
 */
export async function POST(
  request: NextRequest
): Promise<NextResponse<ResumeResponse | ErrorResponse>> {
  try {
    // Get the session to access the access token
    const session = await auth() as YouTubeSession | null;
    
    if (!session?.accessToken) {
      return NextResponse.json(
        {
          error: 'UNAUTHORIZED',
          message: 'Authentication required. Please sign in with YouTube.',
        },
        { status: 401 }
      );
    }

    // Check for refresh error
    if (session.error === 'RefreshAccessTokenError') {
      return NextResponse.json(
        {
          error: 'AUTH_EXPIRED',
          message: 'Your session has expired. Please sign in again.',
        },
        { status: 401 }
      );
    }

    // Parse request body
    let body: ResumeRequest;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          error: 'INVALID_REQUEST',
          message: 'Invalid request body. Expected JSON.',
        },
        { status: 400 }
      );
    }

    // Validate execution state
    if (!body.executionState || !isValidExecutionState(body.executionState)) {
      return NextResponse.json(
        {
          error: 'INVALID_REQUEST',
          message: 'Invalid execution state provided.',
        },
        { status: 400 }
      );
    }

    // Validate categories
    if (!body.categories || !Array.isArray(body.categories) || body.categories.length === 0) {
      return NextResponse.json(
        {
          error: 'INVALID_REQUEST',
          message: 'Categories array is required.',
        },
        { status: 400 }
      );
    }

    // Check if execution can be resumed
    if (!canResumeExecution(body.executionState)) {
      return NextResponse.json(
        {
          error: 'INVALID_STATE',
          message: 'Execution cannot be resumed. It may be completed or have no pending operations.',
        },
        { status: 400 }
      );
    }

    // Resume execution
    const resumeResult: ResumeExecutionResult = await resumeExecution(
      body.executionState,
      session.accessToken,
      body.categories,
      {
        stopOnError: false, // Continue with remaining operations on error
      }
    );

    return NextResponse.json({
      success: resumeResult.success,
      state: resumeResult.state,
      result: resumeResult.result,
      progress: getExecutionProgress(resumeResult.state),
      remainingOperations: getRemainingOperationsCount(resumeResult.state),
    });
  } catch (error) {
    console.error('Error resuming execution:', error);

    if (isAppError(error)) {
      const appError = error as AppError;
      return NextResponse.json(
        {
          error: appError.code,
          message: appError.userMessage,
          retryable: appError.retryable,
          retryAfter: appError.retryAfter,
        },
        { status: getStatusCodeForError(appError) }
      );
    }

    return NextResponse.json(
      {
        error: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred while resuming execution.',
      },
      { status: 500 }
    );
  }
}

/**
 * Maps AppError codes to HTTP status codes
 */
function getStatusCodeForError(error: AppError): number {
  switch (error.code) {
    case 'AUTH_EXPIRED':
    case 'AUTH_REVOKED':
      return 401;
    case 'YOUTUBE_QUOTA':
    case 'YOUTUBE_RATE_LIMIT':
      return 429;
    case 'NETWORK_ERROR':
      return 503;
    case 'EXECUTION_INTERRUPTED':
      return 409;
    default:
      return 500;
  }
}
