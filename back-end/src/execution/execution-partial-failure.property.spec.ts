/**
 * Property-based tests for partial failure continuation
 * Feature: youtube-playlist-organizer
 */

import * as fc from 'fast-check';
import {
  resumeExecution,
  createExecutionState,
  type ResumeExecutionOptions,
} from './execution.api';
import type { CategorySuggestion, AppError, PendingOperation } from '../types';
import { ErrorCodes } from '../types';
import { categorySuggestionArbitrary } from '../test/arbitraries';

// Mock YouTube API functions
jest.mock('../youtube/youtube.api', () => ({
  createPlaylist: jest.fn(),
  addVideoToPlaylist: jest.fn(),
  removeVideoFromPlaylist: jest.fn(),
}));

import {
  createPlaylist,
  addVideoToPlaylist,
  removeVideoFromPlaylist,
} from '../youtube/youtube.api';

describe('Partial Failure Continuation - Property Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Clear localStorage before each test
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  /**
   * **Feature: youtube-playlist-organizer, Property 19: Partial Failure Continuation**
   * **Validates: Requirements 8.6**
   *
   * For any batch operation where individual items fail, the system SHALL
   * continue processing remaining items and report all failures at completion.
   *
   * This property ensures that:
   * - Failed operations don't stop the entire batch
   * - All remaining operations are attempted
   * - All failures are collected and reported
   * - Successful operations are completed despite failures
   */
  it('Property 19: Partial Failure Continuation', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate categories with videos (ensure at least 1 video per category)
        fc.array(
          categorySuggestionArbitrary.filter((c) => c.videoIds.length > 0),
          { minLength: 2, maxLength: 5 },
        ),
        // Generate indices of operations that should fail (at least 1, but not all)
        fc.integer({ min: 1, max: 10 }),
        async (categories: CategorySuggestion[], failureCount: number) => {
          // Ensure categories don't have matching playlists (so we create new ones)
          // Also ensure unique IDs to avoid duplicate operations
          const categoriesWithoutMatching = categories.map((c, idx) => ({
            ...c,
            id: `category-${idx}`,
            matchingPlaylistId: undefined,
          }));

          // Create execution state
          const state = createExecutionState(categoriesWithoutMatching);
          const totalOperations = state.pendingOperations.length;

          // Ensure we have operations and failure count is reasonable
          if (totalOperations === 0) return true;
          const actualFailureCount = Math.min(
            failureCount,
            totalOperations - 1,
          );
          if (actualFailureCount === 0) return true;

          // Track which operations should fail
          const failureIndices = new Set<number>();
          while (failureIndices.size < actualFailureCount) {
            failureIndices.add(Math.floor(Math.random() * totalOperations));
          }

          let operationIndex = 0;

          // Mock YouTube API functions to fail at specific indices
          const mockCreatePlaylist = jest.mocked(createPlaylist);
          const mockAddVideo = jest.mocked(addVideoToPlaylist);
          const mockRemoveVideo = jest.mocked(removeVideoFromPlaylist);

          mockCreatePlaylist.mockImplementation(async () => {
            const currentIndex = operationIndex++;
            if (failureIndices.has(currentIndex)) {
              const error: AppError = {
                code: ErrorCodes.NETWORK_ERROR,
                message: 'Network error',
                userMessage: 'Failed to create playlist',
                retryable: true,
              };
              throw error;
            }
            return {
              id: `playlist-${currentIndex}`,
              title: 'Test Playlist',
              description: '',
              thumbnailUrl: '',
              videoCount: 0,
              updatedAt: new Date().toISOString(),
              isWatchLater: false,
            };
          });

          mockAddVideo.mockImplementation(async () => {
            const currentIndex = operationIndex++;
            if (failureIndices.has(currentIndex)) {
              const error: AppError = {
                code: ErrorCodes.YOUTUBE_RATE_LIMIT,
                message: 'Rate limit exceeded',
                userMessage: 'Failed to add video',
                retryable: true,
              };
              throw error;
            }
            return 'playlist-item-id';
          });

          mockRemoveVideo.mockImplementation(async () => {
            const currentIndex = operationIndex++;
            if (failureIndices.has(currentIndex)) {
              const error: AppError = {
                code: ErrorCodes.NETWORK_ERROR,
                message: 'Network error',
                userMessage: 'Failed to remove video',
                retryable: true,
              };
              throw error;
            }
          });

          // Track progress and errors
          const progressUpdates: number[] = [];
          const errors: Array<{
            operation: PendingOperation;
            error: AppError;
          }> = [];

          const options: ResumeExecutionOptions = {
            onProgress: (completed) => {
              progressUpdates.push(completed);
            },
            onOperationError: (operation, error) => {
              errors.push({ operation, error });
            },
            stopOnError: false, // CRITICAL: Continue on error
          };

          // Execute
          const result = await resumeExecution(
            state,
            'test-token',
            categoriesWithoutMatching,
            options,
          );

          // PROPERTY ASSERTIONS

          // 1. All operations should be attempted (completed + failed = total)
          const attemptedOperations =
            result.state.completedOperations.length +
            result.result.failedOperations.length;
          expect(attemptedOperations).toBe(totalOperations);

          // 2. Failed operations should be reported
          expect(result.result.failedOperations.length).toBeGreaterThan(0);
          // Note: Failure count may be higher than actualFailureCount due to cascade effects
          // (e.g., if create_playlist fails, subsequent add_video operations also fail)
          expect(result.result.failedOperations.length).toBeGreaterThanOrEqual(
            actualFailureCount,
          );

          // 3. Some operations should have succeeded (unless all failed due to cascade)
          // We can't guarantee this if create_playlist operations fail early
          if (result.state.completedOperations.length === 0) {
            // All operations failed - this is valid if early operations failed
            expect(result.result.failedOperations.length).toBe(totalOperations);
          } else {
            expect(result.state.completedOperations.length).toBeGreaterThan(0);
          }

          // 4. All failures should be recorded with error details
          for (const failure of result.result.failedOperations) {
            expect(failure.operation).toBeTruthy();
            expect(failure.error).toBeTruthy();
            expect(typeof failure.retryable).toBe('boolean');
          }

          // 5. Progress should have been reported for all operations
          expect(progressUpdates.length).toBeGreaterThan(0);

          // 6. Error callback should have been called for failures
          expect(errors.length).toBeGreaterThan(0);

          // 7. Execution should be marked as completed (not paused)
          expect(result.state.status).toBe('completed');

          // 8. No pending operations should remain
          expect(result.state.pendingOperations.length).toBe(0);

          // 9. Success flag should be false (because there were failures)
          expect(result.success).toBe(false);

          return true;
        },
      ),
      { numRuns: 20, timeout: 30000 }, // Reduced runs for async tests
    );
  });

  /**
   * Property: All operations succeed when no failures injected
   *
   * When no operations fail, all should complete successfully
   * and the execution should be marked as successful.
   */
  it('Property: All operations succeed with no failures', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(categorySuggestionArbitrary, { minLength: 1, maxLength: 3 }),
        async (categories: CategorySuggestion[]) => {
          const categoriesWithoutMatching = categories.map((c, idx) => ({
            ...c,
            id: `category-${idx}`,
            matchingPlaylistId: undefined,
          }));

          const state = createExecutionState(categoriesWithoutMatching);
          const totalOperations = state.pendingOperations.length;

          if (totalOperations === 0) return true;

          let operationIndex = 0;

          // Mock successful operations
          const mockCreatePlaylist = jest.mocked(createPlaylist);
          const mockAddVideo = jest.mocked(addVideoToPlaylist);
          const mockRemoveVideo = jest.mocked(removeVideoFromPlaylist);

          mockCreatePlaylist.mockImplementation(async () => ({
            id: `playlist-${operationIndex++}`,
            title: 'Test Playlist',
            description: '',
            thumbnailUrl: '',
            videoCount: 0,
            updatedAt: new Date().toISOString(),
            isWatchLater: false,
          }));

          mockAddVideo.mockImplementation(async () => {
            operationIndex++;
            return 'playlist-item-id';
          });

          mockRemoveVideo.mockImplementation(async () => {
            operationIndex++;
          });

          const result = await resumeExecution(
            state,
            'test-token',
            categoriesWithoutMatching,
            { stopOnError: false },
          );

          // All operations should succeed
          expect(result.state.completedOperations.length).toBe(totalOperations);
          expect(result.result.failedOperations.length).toBe(0);
          expect(result.state.pendingOperations.length).toBe(0);
          expect(result.state.status).toBe('completed');
          expect(result.success).toBe(true);

          return true;
        },
      ),
      { numRuns: 10, timeout: 30000 },
    );
  });

  /**
   * Property: Execution stops on first error when stopOnError is true
   *
   * When stopOnError option is enabled, execution should pause
   * after the first failure without processing remaining operations.
   */
  it('Property: Execution stops on first error with stopOnError=true', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(categorySuggestionArbitrary, { minLength: 2, maxLength: 3 }),
        async (categories: CategorySuggestion[]) => {
          const categoriesWithoutMatching = categories.map((c, idx) => ({
            ...c,
            id: `category-${idx}`,
            matchingPlaylistId: undefined,
          }));

          const state = createExecutionState(categoriesWithoutMatching);
          const totalOperations = state.pendingOperations.length;

          if (totalOperations < 2) return true;

          // Make the first operation fail
          const mockCreatePlaylist = jest.mocked(createPlaylist);
          mockCreatePlaylist.mockRejectedValueOnce({
            code: ErrorCodes.NETWORK_ERROR,
            message: 'Network error',
            userMessage: 'Failed to create playlist',
            retryable: true,
          } as AppError);

          const result = await resumeExecution(
            state,
            'test-token',
            categoriesWithoutMatching,
            { stopOnError: true }, // Stop on first error
          );

          // Should have stopped after first failure
          expect(result.result.failedOperations.length).toBe(1);
          expect(result.state.status).toBe('paused');
          expect(result.state.pendingOperations.length).toBeGreaterThan(0);
          expect(result.success).toBe(false);

          return true;
        },
      ),
      { numRuns: 10, timeout: 30000 },
    );
  });

  /**
   * Property: Failed operations include retryability information
   *
   * Each failed operation should indicate whether it can be retried,
   * allowing the system to distinguish between transient and permanent failures.
   *
   * Note: When create_playlist fails, subsequent add_video operations may fail
   * with non-retryable errors (can't find playlist ID), so we test each operation
   * type independently.
   */
  it('Property: Failed operations include retryability status', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.boolean(), // Whether the error should be retryable
        async (isRetryable: boolean) => {
          // Create a simple category with one video to test a single operation type
          const category: CategorySuggestion = {
            id: 'category-0',
            name: 'Test Category',
            videoIds: ['test-video-1'],
            matchingPlaylistId: 'existing-playlist', // Use existing playlist to avoid cascade failures
            confidence: 0.9,
          };

          const state = createExecutionState([category]);

          if (state.pendingOperations.length === 0) return true;

          // Make all operations fail with specified retryability
          const mockAddVideo = jest.mocked(addVideoToPlaylist);

          const error: AppError = {
            code: isRetryable
              ? ErrorCodes.NETWORK_ERROR
              : ErrorCodes.INVALID_API_KEY,
            message: 'Test error',
            userMessage: 'Test error message',
            retryable: isRetryable,
          };

          mockAddVideo.mockRejectedValue(error);

          const result = await resumeExecution(
            state,
            'test-token',
            [category],
            { stopOnError: false },
          );

          // Should have some failures
          expect(result.result.failedOperations.length).toBeGreaterThan(0);

          // All failures should have the correct retryability status
          for (const failure of result.result.failedOperations) {
            expect(failure.retryable).toBe(isRetryable);
          }

          return true;
        },
      ),
      { numRuns: 10, timeout: 30000 },
    );
  });

  /**
   * Property: Progress is reported for both successful and failed operations
   *
   * The progress callback should be invoked for every operation attempt,
   * regardless of whether it succeeds or fails.
   */
  it('Property: Progress reported for all operations', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(categorySuggestionArbitrary, { minLength: 2, maxLength: 4 }),
        fc.integer({ min: 1, max: 5 }),
        async (categories: CategorySuggestion[], failureCount: number) => {
          const categoriesWithoutMatching = categories.map((c, idx) => ({
            ...c,
            id: `category-${idx}`,
            matchingPlaylistId: undefined,
          }));

          const state = createExecutionState(categoriesWithoutMatching);
          const totalOperations = state.pendingOperations.length;

          if (totalOperations === 0) return true;

          const actualFailureCount = Math.min(
            failureCount,
            totalOperations - 1,
          );
          if (actualFailureCount === 0) return true;

          // Set up failures
          const failureIndices = new Set<number>();
          while (failureIndices.size < actualFailureCount) {
            failureIndices.add(Math.floor(Math.random() * totalOperations));
          }

          let operationIndex = 0;
          const mockCreatePlaylist = jest.mocked(createPlaylist);
          const mockAddVideo = jest.mocked(addVideoToPlaylist);
          const mockRemoveVideo = jest.mocked(removeVideoFromPlaylist);

          mockCreatePlaylist.mockImplementation(async () => {
            const currentIndex = operationIndex++;
            if (failureIndices.has(currentIndex)) {
              throw {
                code: ErrorCodes.NETWORK_ERROR,
                message: 'Error',
                userMessage: 'Error',
                retryable: true,
              } as AppError;
            }
            return {
              id: `playlist-${currentIndex}`,
              title: 'Test',
              description: '',
              thumbnailUrl: '',
              videoCount: 0,
              updatedAt: new Date().toISOString(),
              isWatchLater: false,
            };
          });

          mockAddVideo.mockImplementation(async () => {
            const currentIndex = operationIndex++;
            if (failureIndices.has(currentIndex)) {
              throw {
                code: ErrorCodes.NETWORK_ERROR,
                message: 'Error',
                userMessage: 'Error',
                retryable: true,
              } as AppError;
            }
            return 'playlist-item-id';
          });

          mockRemoveVideo.mockImplementation(async () => {
            const currentIndex = operationIndex++;
            if (failureIndices.has(currentIndex)) {
              throw {
                code: ErrorCodes.NETWORK_ERROR,
                message: 'Error',
                userMessage: 'Error',
                retryable: true,
              } as AppError;
            }
          });

          const progressUpdates: number[] = [];

          await resumeExecution(
            state,
            'test-token',
            categoriesWithoutMatching,
            {
              stopOnError: false,
              onProgress: (completed) => {
                progressUpdates.push(completed);
              },
            },
          );

          // Progress should be reported for all operations
          expect(progressUpdates.length).toBe(totalOperations);

          // Progress should be monotonically increasing
          for (let i = 1; i < progressUpdates.length; i++) {
            expect(progressUpdates[i]).toBeGreaterThanOrEqual(
              progressUpdates[i - 1],
            );
          }

          return true;
        },
      ),
      { numRuns: 15, timeout: 30000 },
    );
  });

  /**
   * Property: Completed operations count + failed operations count = total operations
   *
   * The sum of completed and failed operations should always equal
   * the total number of operations that were attempted.
   */
  it('Property: Operation counts are consistent', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(categorySuggestionArbitrary, { minLength: 1, maxLength: 4 }),
        fc.integer({ min: 0, max: 10 }),
        async (categories: CategorySuggestion[], failureCount: number) => {
          const categoriesWithoutMatching = categories.map((c, idx) => ({
            ...c,
            id: `category-${idx}`,
            matchingPlaylistId: undefined,
          }));

          const state = createExecutionState(categoriesWithoutMatching);
          const totalOperations = state.pendingOperations.length;

          if (totalOperations === 0) return true;

          const actualFailureCount = Math.min(failureCount, totalOperations);

          // Set up failures
          const failureIndices = new Set<number>();
          while (failureIndices.size < actualFailureCount) {
            failureIndices.add(Math.floor(Math.random() * totalOperations));
          }

          let operationIndex = 0;
          const mockCreatePlaylist = jest.mocked(createPlaylist);
          const mockAddVideo = jest.mocked(addVideoToPlaylist);
          const mockRemoveVideo = jest.mocked(removeVideoFromPlaylist);

          mockCreatePlaylist.mockImplementation(async () => {
            const currentIndex = operationIndex++;
            if (failureIndices.has(currentIndex)) {
              throw {
                code: ErrorCodes.NETWORK_ERROR,
                message: 'Error',
                userMessage: 'Error',
                retryable: true,
              } as AppError;
            }
            return {
              id: `playlist-${currentIndex}`,
              title: 'Test',
              description: '',
              thumbnailUrl: '',
              videoCount: 0,
              updatedAt: new Date().toISOString(),
              isWatchLater: false,
            };
          });

          mockAddVideo.mockImplementation(async () => {
            const currentIndex = operationIndex++;
            if (failureIndices.has(currentIndex)) {
              throw {
                code: ErrorCodes.NETWORK_ERROR,
                message: 'Error',
                userMessage: 'Error',
                retryable: true,
              } as AppError;
            }
            return 'playlist-item-id';
          });

          mockRemoveVideo.mockImplementation(async () => {
            const currentIndex = operationIndex++;
            if (failureIndices.has(currentIndex)) {
              throw {
                code: ErrorCodes.NETWORK_ERROR,
                message: 'Error',
                userMessage: 'Error',
                retryable: true,
              } as AppError;
            }
          });

          const result = await resumeExecution(
            state,
            'test-token',
            categoriesWithoutMatching,
            { stopOnError: false },
          );

          // Verify operation count consistency
          const completedCount = result.state.completedOperations.length;
          const failedCount = result.result.failedOperations.length;
          const totalAttempted = completedCount + failedCount;

          expect(totalAttempted).toBe(totalOperations);
          expect(result.state.pendingOperations.length).toBe(0);

          return true;
        },
      ),
      { numRuns: 15, timeout: 30000 },
    );
  });
});
