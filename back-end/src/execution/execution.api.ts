// Execution state management
// Requirements: 11.6 - Preserve operation state and provide resume capability

import type {
  ExecutionState,
  CompletedOperation,
  PendingOperation,
  ExecutionResult,
  CategorySuggestion,
  AppError,
} from '../types';
import { ErrorCodes } from '../types';
import {
  createPlaylist,
  addVideoToPlaylist,
  removeVideoFromPlaylist,
  type TokenRefreshCallback,
} from '../youtube/youtube.api';

// ============================================
// Storage Keys
// ============================================

const EXECUTION_STATE_STORAGE_KEY = 'youtube-organizer-execution-state';

// ============================================
// Execution State Creation
// ============================================

/**
 * Generates a unique execution ID
 * @returns A unique execution ID string
 */
export function generateExecutionId(): string {
  return `exec-${Date.now()}-${crypto.randomUUID()}`;
}

/**
 * Creates a new execution state from categories
 * Requirements: 11.6 - Create execution state with pending operations
 *
 * @param categories - The approved category suggestions
 * @param sourcePlaylistItemIds - Optional array of playlist item IDs to remove from source
 * @returns A new ExecutionState with all operations as pending
 */
export function createExecutionState(
  categories: CategorySuggestion[],
  sourcePlaylistItemIds?: string[],
): ExecutionState {
  const executionId = generateExecutionId();
  const pendingOperations: PendingOperation[] = [];

  // Add create_playlist operations for each category
  for (const category of categories) {
    // If category doesn't have a matching playlist, we need to create one
    if (!category.matchingPlaylistId) {
      pendingOperations.push({
        type: 'create_playlist',
        categoryId: category.id,
      });
    }

    // Add add_video operations for each video in the category
    for (const videoId of category.videoIds) {
      pendingOperations.push({
        type: 'add_video',
        categoryId: category.id,
        playlistId: category.matchingPlaylistId, // May be undefined, will be set after playlist creation
        videoId,
      });
    }
  }

  // Add remove_video operations if source playlist items are provided
  if (sourcePlaylistItemIds && sourcePlaylistItemIds.length > 0) {
    for (const playlistItemId of sourcePlaylistItemIds) {
      pendingOperations.push({
        type: 'remove_video',
        videoId: playlistItemId, // Using videoId field to store playlistItemId for removal
      });
    }
  }

  return {
    executionId,
    status: 'in_progress',
    completedOperations: [],
    pendingOperations,
    lastSuccessfulIndex: -1,
  };
}

/**
 * Creates a retry execution state based on failed operations
 */
export function createRetryExecutionState(
  state: ExecutionState,
  failedOps: { operation: string; error: string; retryable: boolean }[],
  categories?: CategorySuggestion[],
): ExecutionState {
  const pendingOperations: PendingOperation[] = [];

  for (const failedOp of failedOps) {
    const operationStr = failedOp.operation;
    let opType: 'create_playlist' | 'add_video' | 'remove_video' | null = null;
    let videoId: string | undefined;
    let categoryName: string | undefined;

    // Parse the operation string format
    if (operationStr === 'create_playlist') {
      opType = 'create_playlist';
    } else if (operationStr.startsWith('Create/populate playlist: ')) {
      opType = 'create_playlist';
      categoryName = operationStr.substring(
        'Create/populate playlist: '.length,
      );
    } else if (operationStr.startsWith('add_video: ')) {
      opType = 'add_video';
      videoId = operationStr.substring('add_video: '.length);
    } else if (
      operationStr.startsWith('Add video ') &&
      operationStr.includes(' to ')
    ) {
      opType = 'add_video';
      const match = operationStr.match(/^Add video (.+?) to (.+)$/);
      if (match) {
        videoId = match[1];
        categoryName = match[2];
      }
    } else if (operationStr.startsWith('remove_video: ')) {
      opType = 'remove_video';
      videoId = operationStr.substring('remove_video: '.length);
    } else if (
      operationStr === 'Remove video from source playlist' ||
      operationStr === 'Remove videos from source playlist'
    ) {
      opType = 'remove_video';
    }

    if (!opType) {
      continue;
    }

    // Try to find matching operation in previous pendingOperations
    const matchingPending = state.pendingOperations.find(
      (op) => op.type === opType && (videoId ? op.videoId === videoId : true),
    );

    if (matchingPending) {
      pendingOperations.push({ ...matchingPending });
      continue;
    }

    // If not found in pending, reconstruct it from completed or categories
    switch (opType) {
      case 'create_playlist': {
        let categoryId: string | undefined;
        if (categoryName && categories) {
          categoryId = categories.find(
            (c) => c.name.toLowerCase() === categoryName!.toLowerCase(),
          )?.id;
        }

        if (!categoryId && categories) {
          // Find first category that does not have a completed create_playlist operation in completedOperations
          categoryId = categories.find(
            (c) =>
              !state.completedOperations.some(
                (op) =>
                  op.type === 'create_playlist' &&
                  op.playlistId === c.matchingPlaylistId,
              ),
          )?.id;
        }

        pendingOperations.push({
          type: 'create_playlist',
          categoryId,
        });
        break;
      }

      case 'add_video': {
        let categoryId: string | undefined;
        let playlistId: string | undefined;

        if (categories && videoId) {
          const category = categories.find((c) => c.videoIds.includes(videoId!));
          if (category) {
            categoryId = category.id;
            playlistId = category.matchingPlaylistId;

            if (!playlistId) {
              // Try to find completed add_video operation for this video or category
              const completedAdd = state.completedOperations.find(
                (op) =>
                  op.type === 'add_video' &&
                  op.playlistId &&
                  category.videoIds.includes(op.videoId || ''),
              );
              playlistId = completedAdd?.playlistId;

              if (!playlistId) {
                // Find any completed create_playlist in the state
                const completedCreate = state.completedOperations.find(
                  (op) => op.type === 'create_playlist',
                );
                playlistId = completedCreate?.playlistId;
              }
            }
          }
        }

        pendingOperations.push({
          type: 'add_video',
          categoryId,
          playlistId,
          videoId,
        });
        break;
      }

      case 'remove_video': {
        pendingOperations.push({
          type: 'remove_video',
          videoId,
        });
        break;
      }
    }
  }

  return {
    executionId: state.executionId,
    status: 'in_progress',
    completedOperations: [...state.completedOperations],
    pendingOperations,
    lastSuccessfulIndex: state.lastSuccessfulIndex,
  };
}

// ============================================
// Execution State Persistence
// ============================================

/**
 * Saves execution state to storage
 * Requirements: 11.6 - Preserve operation state
 *
 * @param state - The execution state to save
 */
export function saveExecutionState(state: ExecutionState): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    // Server-side or no localStorage available
    return;
  }

  try {
    const serialized = JSON.stringify(state);
    window.localStorage.setItem(EXECUTION_STATE_STORAGE_KEY, serialized);
  } catch (error) {
    console.error('Failed to save execution state:', error);
  }
}

/**
 * Retrieves execution state from storage
 * Requirements: 11.6 - Retrieve preserved operation state
 *
 * @param executionId - Optional execution ID to match
 * @returns The stored execution state, or null if not found
 */
export function getExecutionState(executionId?: string): ExecutionState | null {
  if (typeof window === 'undefined' || !window.localStorage) {
    // Server-side or no localStorage available
    return null;
  }

  try {
    const serialized = window.localStorage.getItem(EXECUTION_STATE_STORAGE_KEY);
    if (!serialized) {
      return null;
    }

    const state = JSON.parse(serialized) as ExecutionState;

    // If executionId is provided, verify it matches
    if (executionId && state.executionId !== executionId) {
      return null;
    }

    return state;
  } catch (error) {
    console.error('Failed to retrieve execution state:', error);
    return null;
  }
}

/**
 * Clears execution state from storage
 *
 * @param executionId - Optional execution ID to match before clearing
 */
export function clearExecutionState(executionId?: string): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }

  try {
    if (executionId) {
      const current = getExecutionState();
      if (current && current.executionId !== executionId) {
        return; // Don't clear if IDs don't match
      }
    }
    window.localStorage.removeItem(EXECUTION_STATE_STORAGE_KEY);
  } catch (error) {
    console.error('Failed to clear execution state:', error);
  }
}

// ============================================
// Execution State Updates
// ============================================

/**
 * Marks an operation as completed and updates the state
 * Requirements: 11.6 - Track completed operations
 *
 * @param state - Current execution state
 * @param operationIndex - Index of the completed operation in pendingOperations
 * @param playlistId - The playlist ID (for create_playlist operations)
 * @returns Updated execution state
 */
export function markOperationCompleted(
  state: ExecutionState,
  operationIndex: number,
  playlistId?: string,
): ExecutionState {
  if (operationIndex < 0 || operationIndex >= state.pendingOperations.length) {
    return state;
  }

  const operation = state.pendingOperations[operationIndex];
  const completedOperation: CompletedOperation = {
    type: operation.type,
    playlistId: playlistId || operation.playlistId || '',
    videoId: operation.videoId,
    timestamp: new Date().toISOString(),
  };

  // Create new pending operations array without the completed one
  const newPendingOperations = state.pendingOperations.filter(
    (_, index) => index !== operationIndex,
  );

  // If this was a create_playlist operation, update subsequent add_video operations
  // with the new playlist ID
  if (
    operation.type === 'create_playlist' &&
    playlistId &&
    operation.categoryId
  ) {
    for (let i = 0; i < newPendingOperations.length; i++) {
      const pending = newPendingOperations[i];
      if (
        pending.type === 'add_video' &&
        pending.categoryId === operation.categoryId &&
        !pending.playlistId
      ) {
        newPendingOperations[i] = {
          ...pending,
          playlistId,
        };
      }
    }
  }

  return {
    ...state,
    completedOperations: [...state.completedOperations, completedOperation],
    pendingOperations: newPendingOperations,
    lastSuccessfulIndex: state.lastSuccessfulIndex + 1,
  };
}

/**
 * Updates execution state status
 *
 * @param state - Current execution state
 * @param status - New status
 * @returns Updated execution state
 */
export function updateExecutionStatus(
  state: ExecutionState,
  status: ExecutionState['status'],
): ExecutionState {
  return {
    ...state,
    status,
  };
}

/**
 * Checks if execution can be resumed
 * Requirements: 11.6 - Provide resume capability
 *
 * @param state - Execution state to check
 * @returns true if the execution can be resumed
 */
export function canResumeExecution(state: ExecutionState | null): boolean {
  if (!state) {
    return false;
  }

  // Can resume if status is paused or in_progress with pending operations
  return (
    (state.status === 'paused' || state.status === 'in_progress') &&
    state.pendingOperations.length > 0
  );
}

/**
 * Gets the next pending operation
 *
 * @param state - Current execution state
 * @returns The next pending operation, or null if none
 */
export function getNextPendingOperation(
  state: ExecutionState,
): PendingOperation | null {
  if (state.pendingOperations.length === 0) {
    return null;
  }
  return state.pendingOperations[0];
}

/**
 * Gets the count of remaining operations
 *
 * @param state - Current execution state
 * @returns Number of pending operations
 */
export function getRemainingOperationsCount(state: ExecutionState): number {
  return state.pendingOperations.length;
}

/**
 * Gets the count of completed operations
 *
 * @param state - Current execution state
 * @returns Number of completed operations
 */
export function getCompletedOperationsCount(state: ExecutionState): number {
  return state.completedOperations.length;
}

/**
 * Calculates execution progress as a percentage
 *
 * @param state - Current execution state
 * @returns Progress percentage (0-100)
 */
export function getExecutionProgress(state: ExecutionState): number {
  const total =
    state.completedOperations.length + state.pendingOperations.length;
  if (total === 0) {
    return 100;
  }
  return Math.round((state.completedOperations.length / total) * 100);
}

// ============================================
// Execution Resume Logic
// ============================================

/**
 * Options for resuming execution
 */
export interface ResumeExecutionOptions {
  /** Token refresh callback for 401 handling */
  onTokenRefresh?: TokenRefreshCallback;
  /** Progress callback */
  onProgress?: (
    completed: number,
    total: number,
    currentOperation: PendingOperation,
  ) => void;
  /** Called when an operation fails */
  onOperationError?: (operation: PendingOperation, error: AppError) => void;
  /** Whether to stop on first error (default: false - continue with remaining) */
  stopOnError?: boolean;
}

/**
 * Result of resume execution
 */
export interface ResumeExecutionResult {
  /** Final execution state */
  state: ExecutionState;
  /** Execution result summary */
  result: ExecutionResult;
  /** Whether execution completed successfully */
  success: boolean;
}

/**
 * Map to track created playlists by category ID during execution
 */
type PlaylistMap = Map<
  string,
  { playlistId: string; playlistUrl: string; categoryName: string }
>;

/**
 * Resumes execution from the last successful operation
 * Requirements: 11.6 - Continue from last successful operation
 *
 * @param state - Execution state to resume from
 * @param accessToken - OAuth access token
 * @param categories - Original category suggestions (for playlist names)
 * @param options - Resume options
 * @returns Resume execution result
 */
export async function resumeExecution(
  state: ExecutionState,
  accessToken: string,
  categories: CategorySuggestion[],
  options: ResumeExecutionOptions = {},
): Promise<ResumeExecutionResult> {
  const {
    onTokenRefresh,
    onProgress,
    onOperationError,
    stopOnError = false,
  } = options;

  // Create a map of category ID to category for quick lookup
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  // Track created playlists
  const playlistMap: PlaylistMap = new Map();

  // Pre-compute lookups for O(1) performance
  // Map playlistId -> Set of categoryIds from pending add_video operations
  const pendingPlaylistToCategories = new Map<string, Set<string>>();
  for (const p of state.pendingOperations) {
    if (p.type === 'add_video' && p.playlistId && p.categoryId) {
      let catSet = pendingPlaylistToCategories.get(p.playlistId);
      if (!catSet) {
        catSet = new Set<string>();
        pendingPlaylistToCategories.set(p.playlistId, catSet);
      }
      catSet.add(p.categoryId);
    }
  }

  // Set of playlistIds from completed add_video operations
  const completedPlaylistHasAddVideo = new Set<string>();
  for (const p of state.completedOperations) {
    if (p.type === 'add_video' && p.playlistId) {
      completedPlaylistHasAddVideo.add(p.playlistId);
    }
  }

  // Initialize from existing completed operations
  for (const completed of state.completedOperations) {
    if (completed.type === 'create_playlist' && completed.playlistId) {
      const pendingCats = pendingPlaylistToCategories.get(completed.playlistId);
      const hasCompleted = completedPlaylistHasAddVideo.has(
        completed.playlistId,
      );

      let category: CategorySuggestion | undefined;

      // Optimize O(C) find operation:
      // If we have a completed add_video for this playlist, the original logic
      // returns the first category. Otherwise, find the category in the Set.
      if (hasCompleted && categories.length > 0) {
        category = categories[0];
      } else if (pendingCats && pendingCats.size > 0) {
        category = categories.find((c) => pendingCats.has(c.id));
      }

      if (category) {
        playlistMap.set(category.id, {
          playlistId: completed.playlistId,
          playlistUrl: `https://www.youtube.com/playlist?list=${completed.playlistId}`,
          categoryName: category.name,
        });
      }
    }
  }

  // Track results
  const failedOperations: ExecutionResult['failedOperations'] = [];
  let removedFromSource = 0;
  let currentState: ExecutionState = { ...state, status: 'in_progress' };

  // Save initial state
  saveExecutionState(currentState);

  const totalOperations =
    currentState.completedOperations.length +
    currentState.pendingOperations.length;

  // Process pending operations
  while (currentState.pendingOperations.length > 0) {
    const operation = currentState.pendingOperations[0];

    // Report progress
    if (onProgress) {
      onProgress(
        currentState.completedOperations.length,
        totalOperations,
        operation,
      );
    }

    try {
      let playlistId: string | undefined;

      switch (operation.type) {
        case 'create_playlist': {
          const category = operation.categoryId
            ? categoryMap.get(operation.categoryId)
            : null;
          if (!category) {
            throw {
              code: ErrorCodes.NETWORK_ERROR,
              message: `Category not found: ${operation.categoryId}`,
              userMessage: 'Failed to find category for playlist creation.',
              retryable: false,
            } as AppError;
          }

          // Check if we already have a playlist for this category (from matching)
          if (category.matchingPlaylistId) {
            playlistId = category.matchingPlaylistId;
          } else {
            // Create new playlist
            const playlist = await createPlaylist(accessToken, category.name, {
              onTokenRefresh,
            });
            playlistId = playlist.id;
          }

          // Store in playlist map
          playlistMap.set(category.id, {
            playlistId,
            playlistUrl: `https://www.youtube.com/playlist?list=${playlistId}`,
            categoryName: category.name,
          });
          break;
        }

        case 'add_video': {
          // Get the playlist ID - either from operation or from playlist map
          playlistId = operation.playlistId;
          if (!playlistId && operation.categoryId) {
            const playlistInfo = playlistMap.get(operation.categoryId);
            playlistId = playlistInfo?.playlistId;
          }

          if (!playlistId) {
            throw {
              code: ErrorCodes.NETWORK_ERROR,
              message: `Playlist ID not found for video: ${operation.videoId}`,
              userMessage: 'Failed to find playlist for video addition.',
              retryable: false,
            } as AppError;
          }

          if (!operation.videoId) {
            throw {
              code: ErrorCodes.NETWORK_ERROR,
              message: 'Video ID is required for add_video operation',
              userMessage: 'Failed to add video - no video ID provided.',
              retryable: false,
            } as AppError;
          }

          await addVideoToPlaylist(accessToken, playlistId, operation.videoId, {
            onTokenRefresh,
          });
          break;
        }

        case 'remove_video': {
          if (!operation.videoId) {
            throw {
              code: ErrorCodes.NETWORK_ERROR,
              message:
                'Playlist item ID is required for remove_video operation',
              userMessage:
                'Failed to remove video - no playlist item ID provided.',
              retryable: false,
            } as AppError;
          }

          await removeVideoFromPlaylist(accessToken, operation.videoId, {
            onTokenRefresh,
          });
          removedFromSource++;
          break;
        }
      }

      // Mark operation as completed
      currentState = markOperationCompleted(currentState, 0, playlistId);
      saveExecutionState(currentState);
    } catch (error) {
      const appError: AppError = isAppError(error)
        ? error
        : {
            code: ErrorCodes.NETWORK_ERROR,
            message: error instanceof Error ? error.message : 'Unknown error',
            userMessage: 'An unexpected error occurred.',
            retryable: true,
          };

      // Record the failure
      failedOperations.push({
        operation: `${operation.type}${operation.videoId ? `: ${operation.videoId}` : ''}`,
        error: appError.userMessage,
        retryable: appError.retryable,
      });

      // Notify about the error
      if (onOperationError) {
        onOperationError(operation, appError);
      }

      if (stopOnError) {
        // Pause execution
        currentState = updateExecutionStatus(currentState, 'paused');
        saveExecutionState(currentState);
        break;
      } else {
        // Skip this operation and continue
        // Remove the failed operation from pending
        currentState = {
          ...currentState,
          pendingOperations: currentState.pendingOperations.slice(1),
        };
        saveExecutionState(currentState);
      }
    }
  }

  // Determine final status
  const finalStatus: ExecutionState['status'] =
    currentState.pendingOperations.length === 0
      ? failedOperations.length > 0
        ? 'completed' // Completed with some failures
        : 'completed'
      : 'paused';

  currentState = updateExecutionStatus(currentState, finalStatus);
  saveExecutionState(currentState);

  // Build execution result
  const createdPlaylists: ExecutionResult['createdPlaylists'] = [];
  const playlistMapEntries = Array.from(playlistMap.entries());
  for (const [categoryId, playlistInfo] of playlistMapEntries) {
    const category = categoryMap.get(categoryId);
    if (category) {
      // Count videos added to this playlist
      const videosAdded = currentState.completedOperations.filter(
        (op) =>
          op.type === 'add_video' && op.playlistId === playlistInfo.playlistId,
      ).length;

      createdPlaylists.push({
        categoryName: playlistInfo.categoryName,
        playlistId: playlistInfo.playlistId,
        playlistUrl: playlistInfo.playlistUrl,
        videosAdded,
      });
    }
  }

  const result: ExecutionResult = {
    createdPlaylists,
    failedOperations,
    removedFromSource,
  };

  // Clear state if completed successfully
  if (finalStatus === 'completed' && failedOperations.length === 0) {
    clearExecutionState(currentState.executionId);
  }

  return {
    state: currentState,
    result,
    success: finalStatus === 'completed' && failedOperations.length === 0,
  };
}

/**
 * Type guard for AppError
 */
function isAppError(error: unknown): error is AppError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    'message' in error &&
    'userMessage' in error &&
    'retryable' in error
  );
}

// ============================================
// Execution State Validation
// ============================================

/**
 * Validates an execution state object
 *
 * @param state - Object to validate
 * @returns true if valid ExecutionState
 */
export function isValidExecutionState(state: unknown): state is ExecutionState {
  if (!state || typeof state !== 'object') {
    return false;
  }

  const s = state as Record<string, unknown>;

  // Check required fields
  if (typeof s.executionId !== 'string' || s.executionId.length === 0) {
    return false;
  }

  if (
    !['in_progress', 'paused', 'completed', 'failed'].includes(
      s.status as string,
    )
  ) {
    return false;
  }

  if (!Array.isArray(s.completedOperations)) {
    return false;
  }

  if (!Array.isArray(s.pendingOperations)) {
    return false;
  }

  if (typeof s.lastSuccessfulIndex !== 'number') {
    return false;
  }

  // Validate completed operations
  for (const op of s.completedOperations) {
    if (!isValidCompletedOperation(op)) {
      return false;
    }
  }

  // Validate pending operations
  for (const op of s.pendingOperations) {
    if (!isValidPendingOperation(op)) {
      return false;
    }
  }

  return true;
}

/**
 * Validates a completed operation object
 */
function isValidCompletedOperation(op: unknown): op is CompletedOperation {
  if (!op || typeof op !== 'object') {
    return false;
  }

  const o = op as Record<string, unknown>;

  if (
    !['create_playlist', 'add_video', 'remove_video'].includes(o.type as string)
  ) {
    return false;
  }

  if (typeof o.playlistId !== 'string') {
    return false;
  }

  if (typeof o.timestamp !== 'string') {
    return false;
  }

  // videoId is optional
  if (o.videoId !== undefined && typeof o.videoId !== 'string') {
    return false;
  }

  return true;
}

/**
 * Validates a pending operation object
 */
function isValidPendingOperation(op: unknown): op is PendingOperation {
  if (!op || typeof op !== 'object') {
    return false;
  }

  const o = op as Record<string, unknown>;

  if (
    !['create_playlist', 'add_video', 'remove_video'].includes(o.type as string)
  ) {
    return false;
  }

  // All other fields are optional
  if (o.categoryId !== undefined && typeof o.categoryId !== 'string') {
    return false;
  }

  if (o.playlistId !== undefined && typeof o.playlistId !== 'string') {
    return false;
  }

  if (o.videoId !== undefined && typeof o.videoId !== 'string') {
    return false;
  }

  return true;
}

/**
 * Exports execution state interface for external use
 */
export interface ExecutionService {
  saveExecutionState(state: ExecutionState): void;
  getExecutionState(executionId?: string): ExecutionState | null;
  resumeExecution(
    state: ExecutionState,
    accessToken: string,
    categories: CategorySuggestion[],
    options?: ResumeExecutionOptions,
  ): Promise<ResumeExecutionResult>;
}
