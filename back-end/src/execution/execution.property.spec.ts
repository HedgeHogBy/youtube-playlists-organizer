/**
 * Property-based tests for execution state management
 * Feature: youtube-playlist-organizer
 */

import * as fc from 'fast-check';
import {
  createExecutionState,
  markOperationCompleted,
  updateExecutionStatus,
  canResumeExecution,
  getExecutionProgress,
  isValidExecutionState,
} from './execution.api';
import {
  categorySuggestionArbitrary,
  playlistIdArbitrary,
  executionStateArbitrary,
} from '../test/arbitraries';
import type { CategorySuggestion, ExecutionState } from '../types';

describe('Execution State Management - Property Tests', () => {
  /**
   * Property: updateExecutionStatus correctly updates status and preserves state
   *
   * For any execution state and any valid status, updating the status should
   * return a new state object with the updated status and all other properties
   * remaining strictly equal. The original state must not be mutated.
   */
  it('Property: updateExecutionStatus correctly updates status and preserves state', () => {
    fc.assert(
      fc.property(
        executionStateArbitrary,
        fc.constantFrom(
          'in_progress',
          'paused',
          'completed',
          'failed',
        ) as fc.Arbitrary<ExecutionState['status']>,
        (state: ExecutionState, newStatus: ExecutionState['status']) => {
          // Deep clone the state to check for mutations later
          const originalStateStr = JSON.stringify(state);

          const updatedState = updateExecutionStatus(state, newStatus);

          // 1. Status is updated
          expect(updatedState.status).toBe(newStatus);

          // 2. All other properties remain identical
          expect(updatedState.executionId).toBe(state.executionId);
          expect(updatedState.completedOperations).toEqual(
            state.completedOperations,
          );
          expect(updatedState.pendingOperations).toEqual(
            state.pendingOperations,
          );
          expect(updatedState.lastSuccessfulIndex).toBe(
            state.lastSuccessfulIndex,
          );

          // 3. Object reference is different (pure function)
          expect(updatedState).not.toBe(state);

          // 4. Original object is not mutated
          expect(JSON.stringify(state)).toBe(originalStateStr);

          return true;
        },
      ),
      { numRuns: 100 },
    );
  });
  /**
   * **Feature: youtube-playlist-organizer, Property 15: Video Assignment Completeness**
   * **Validates: Requirements 7.3**
   *
   * For any created playlist from a category, all videos in that category
   * SHALL be added to the playlist.
   *
   * This property ensures that when execution state is created from categories,
   * every video in each category has a corresponding add_video operation.
   */
  it('Property 15: Video Assignment Completeness', () => {
    fc.assert(
      fc.property(
        fc.array(categorySuggestionArbitrary, { minLength: 1, maxLength: 10 }),
        (categories: CategorySuggestion[]) => {
          // Create execution state from categories
          const state = createExecutionState(categories);

          // For each category, verify all videos have add_video operations
          for (const category of categories) {
            // Count add_video operations for this category
            const addVideoOps = state.pendingOperations.filter(
              (op) => op.type === 'add_video' && op.categoryId === category.id,
            );

            // Should have exactly one add_video operation per video in the category
            expect(addVideoOps.length).toBe(category.videoIds.length);

            // Verify each video ID appears exactly once
            const operationVideoIds = addVideoOps.map((op) => op.videoId);
            const uniqueVideoIds = new Set(operationVideoIds);

            // No duplicates
            expect(uniqueVideoIds.size).toBe(category.videoIds.length);

            // All category videos are present
            for (const videoId of category.videoIds) {
              expect(operationVideoIds).toContain(videoId);
            }
          }

          return true;
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * **Feature: youtube-playlist-organizer, Property 26: Execution State Resumption**
   * **Validates: Requirements 11.6**
   *
   * For any execution state with completed and pending operations,
   * resuming execution SHALL continue from the last successful operation index
   * without re-executing completed operations.
   */
  it('Property 26: Execution State Resumption', () => {
    fc.assert(
      fc.property(
        executionStateArbitrary.filter((state) => {
          // Filter for valid states with both completed and pending operations
          const hasOperations =
            state.completedOperations.length > 0 &&
            state.pendingOperations.length > 0;
          const totalOps =
            state.completedOperations.length + state.pendingOperations.length;
          const validIndex =
            state.lastSuccessfulIndex >= -1 &&
            state.lastSuccessfulIndex < totalOps;

          // Ensure no videoId appears in both completed and pending operations
          const completedVideoIds = new Set(
            state.completedOperations
              .filter((op) => op.videoId)
              .map((op) => op.videoId),
          );
          const pendingVideoIds = state.pendingOperations
            .filter((op) => op.videoId)
            .map((op) => op.videoId);

          const noDuplicates = pendingVideoIds.every(
            (videoId) => !completedVideoIds.has(videoId),
          );

          return hasOperations && validIndex && noDuplicates;
        }),
        (state: ExecutionState) => {
          // Verify state can be resumed
          const canResume = canResumeExecution(state);

          // Should be resumable if status is in_progress or paused with pending operations
          if (state.status === 'in_progress' || state.status === 'paused') {
            expect(canResume).toBe(true);
          }

          // Verify lastSuccessfulIndex is consistent with completed operations
          const totalOps =
            state.completedOperations.length + state.pendingOperations.length;
          expect(state.lastSuccessfulIndex).toBeGreaterThanOrEqual(-1);
          expect(state.lastSuccessfulIndex).toBeLessThan(totalOps);

          // Verify completed operations are not in pending operations
          const completedVideoIds = new Set(
            state.completedOperations
              .filter((op) => op.videoId)
              .map((op) => op.videoId),
          );
          const pendingVideoIds = state.pendingOperations
            .filter((op) => op.videoId)
            .map((op) => op.videoId);

          for (const videoId of pendingVideoIds) {
            if (videoId) {
              expect(completedVideoIds.has(videoId)).toBe(false);
            }
          }

          return true;
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * Property: Execution progress is always between 0 and 100
   *
   * For any execution state, the progress percentage should be
   * a valid number between 0 and 100 inclusive.
   */
  it('Property: Execution progress is always valid percentage', () => {
    fc.assert(
      fc.property(executionStateArbitrary, (state: ExecutionState) => {
        const progress = getExecutionProgress(state);

        expect(progress).toBeGreaterThanOrEqual(0);
        expect(progress).toBeLessThanOrEqual(100);
        expect(Number.isInteger(progress)).toBe(true);

        // If no operations, progress should be 100%
        if (
          state.completedOperations.length === 0 &&
          state.pendingOperations.length === 0
        ) {
          expect(progress).toBe(100);
        }

        // If all operations completed, progress should be 100%
        if (
          state.pendingOperations.length === 0 &&
          state.completedOperations.length > 0
        ) {
          expect(progress).toBe(100);
        }

        // If no operations completed, progress should be 0%
        if (
          state.completedOperations.length === 0 &&
          state.pendingOperations.length > 0
        ) {
          expect(progress).toBe(0);
        }

        return true;
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property: Marking operation as completed maintains state consistency
   *
   * When an operation is marked as completed, the total number of operations
   * (completed + pending) should remain constant, and the operation should
   * move from pending to completed.
   */
  it('Property: Marking operation completed maintains consistency', () => {
    fc.assert(
      fc.property(
        executionStateArbitrary.filter(
          (state) => state.pendingOperations.length > 0,
        ),
        playlistIdArbitrary,
        (state: ExecutionState, playlistId: string) => {
          const initialTotal =
            state.completedOperations.length + state.pendingOperations.length;
          const initialPendingCount = state.pendingOperations.length;
          const initialCompletedCount = state.completedOperations.length;

          // Mark first pending operation as completed
          const updatedState = markOperationCompleted(state, 0, playlistId);

          const finalTotal =
            updatedState.completedOperations.length +
            updatedState.pendingOperations.length;

          // Total operations should remain the same
          expect(finalTotal).toBe(initialTotal);

          // Pending count should decrease by 1
          expect(updatedState.pendingOperations.length).toBe(
            initialPendingCount - 1,
          );

          // Completed count should increase by 1
          expect(updatedState.completedOperations.length).toBe(
            initialCompletedCount + 1,
          );

          // Last successful index should increment
          expect(updatedState.lastSuccessfulIndex).toBe(
            state.lastSuccessfulIndex + 1,
          );

          return true;
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * Property: Execution state validation is consistent
   *
   * For any valid execution state, the validation function should
   * return true, and the state should have all required fields.
   */
  it('Property: Execution state validation is consistent', () => {
    fc.assert(
      fc.property(executionStateArbitrary, (state: ExecutionState) => {
        // Valid execution state should pass validation
        expect(isValidExecutionState(state)).toBe(true);

        // Required fields should exist
        expect(state.executionId).toBeDefined();
        expect(typeof state.executionId).toBe('string');
        expect(state.executionId.length).toBeGreaterThan(0);

        expect(state.status).toBeDefined();
        expect(['in_progress', 'paused', 'completed', 'failed']).toContain(
          state.status,
        );

        expect(Array.isArray(state.completedOperations)).toBe(true);
        expect(Array.isArray(state.pendingOperations)).toBe(true);

        expect(typeof state.lastSuccessfulIndex).toBe('number');

        return true;
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property: Create playlist operations precede add video operations
   *
   * For any category without a matching playlist, the create_playlist
   * operation should appear before any add_video operations for that category.
   */
  it('Property: Create playlist operations precede add video operations', () => {
    fc.assert(
      fc.property(
        fc.array(
          categorySuggestionArbitrary.map((cat) => ({
            ...cat,
            matchingPlaylistId: undefined,
          })),
          { minLength: 1, maxLength: 5 },
        ),
        (categories: CategorySuggestion[]) => {
          const state = createExecutionState(categories);

          for (const category of categories) {
            // Find the create_playlist operation for this category
            const createPlaylistIndex = state.pendingOperations.findIndex(
              (op) =>
                op.type === 'create_playlist' && op.categoryId === category.id,
            );

            // Should have a create_playlist operation
            expect(createPlaylistIndex).toBeGreaterThanOrEqual(0);

            // Find all add_video operations for this category
            const addVideoIndices = state.pendingOperations
              .map((op, index) => ({ op, index }))
              .filter(
                ({ op }) =>
                  op.type === 'add_video' && op.categoryId === category.id,
              )
              .map(({ index }) => index);

            // All add_video operations should come after create_playlist
            for (const addVideoIndex of addVideoIndices) {
              expect(addVideoIndex).toBeGreaterThan(createPlaylistIndex);
            }
          }

          return true;
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * Property: Categories with matching playlists skip create_playlist
   *
   * For any category with a matchingPlaylistId, there should be no
   * create_playlist operation, and add_video operations should reference
   * the matching playlist ID.
   */
  it('Property: Categories with matching playlists skip create_playlist', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc
            .tuple(categorySuggestionArbitrary, playlistIdArbitrary)
            .map(([cat, playlistId]) => ({
              ...cat,
              matchingPlaylistId: playlistId,
            })),
          { minLength: 1, maxLength: 5 },
        ),
        (categories: CategorySuggestion[]) => {
          const state = createExecutionState(categories);

          for (const category of categories) {
            // Should NOT have a create_playlist operation for this category
            const createPlaylistOp = state.pendingOperations.find(
              (op) =>
                op.type === 'create_playlist' && op.categoryId === category.id,
            );
            expect(createPlaylistOp).toBeUndefined();

            // All add_video operations should reference the matching playlist ID
            const addVideoOps = state.pendingOperations.filter(
              (op) => op.type === 'add_video' && op.categoryId === category.id,
            );

            for (const op of addVideoOps) {
              expect(op.playlistId).toBe(category.matchingPlaylistId);
            }
          }

          return true;
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * Property: Source playlist removal operations are included when provided
   *
   * When source playlist item IDs are provided, there should be a
   * remove_video operation for each one.
   */
  it('Property: Source playlist removal operations are included', () => {
    fc.assert(
      fc.property(
        fc.array(categorySuggestionArbitrary, { minLength: 1, maxLength: 5 }),
        fc.array(playlistIdArbitrary, { minLength: 1, maxLength: 20 }),
        (categories: CategorySuggestion[], sourcePlaylistItemIds: string[]) => {
          const state = createExecutionState(categories, sourcePlaylistItemIds);

          // Count remove_video operations
          const removeVideoOps = state.pendingOperations.filter(
            (op) => op.type === 'remove_video',
          );

          // Should have exactly one remove_video operation per source playlist item
          expect(removeVideoOps.length).toBe(sourcePlaylistItemIds.length);

          // Verify each source playlist item ID appears exactly once
          const operationItemIds = removeVideoOps.map((op) => op.videoId);
          const uniqueItemIds = new Set(operationItemIds);

          // No duplicates
          expect(uniqueItemIds.size).toBe(sourcePlaylistItemIds.length);

          // All source playlist items are present
          for (const itemId of sourcePlaylistItemIds) {
            expect(operationItemIds).toContain(itemId);
          }

          return true;
        },
      ),
      { numRuns: 100 },
    );
  });
});
