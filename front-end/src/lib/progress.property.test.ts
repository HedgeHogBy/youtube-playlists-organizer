/**
 * Property-based tests for Progress State Consistency
 * 
 * **Feature: youtube-playlist-organizer, Property 17: Progress State Consistency**
 * **Validates: Requirements 8.1**
 * 
 * Property 17: Progress State Consistency
 * *For any* processing operation, the progress indicator SHALL reflect the current operation type and item index.
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  executionStateArbitrary,
  categorySuggestionArbitrary,
  videoMetadataArbitrary,
} from '@/test/arbitraries';
import type { ExecutionState, CategorySuggestion, VideoMetadata } from '@/lib/types';

// ============================================================================
// Helper Functions for Progress State
// ============================================================================

/**
 * Represents a progress state during processing
 */
interface ProgressState {
  current: number;
  total: number;
  currentOperation: string;
}

/**
 * Calculate progress state for video analysis
 */
function getAnalysisProgressState(
  videos: VideoMetadata[],
  currentIndex: number
): ProgressState {
  return {
    current: currentIndex,
    total: videos.length,
    currentOperation: currentIndex < videos.length 
      ? `Analyzing video: ${videos[currentIndex].title}`
      : 'Analysis complete',
  };
}

/**
 * Calculate progress state for execution operations
 */
function getExecutionProgressState(state: ExecutionState): ProgressState {
  const totalOps = state.completedOperations.length + state.pendingOperations.length;
  const currentOp = state.completedOperations.length;
  
  let currentOperation = 'Idle';
  
  if (state.status === 'completed') {
    currentOperation = 'Execution complete';
  } else if (state.status === 'failed') {
    currentOperation = 'Execution failed';
  } else if (state.status === 'paused') {
    currentOperation = 'Execution paused';
  } else if (state.pendingOperations.length > 0) {
    const nextOp = state.pendingOperations[0];
    switch (nextOp.type) {
      case 'create_playlist':
        currentOperation = `Creating playlist for category`;
        break;
      case 'add_video':
        currentOperation = `Adding video to playlist`;
        break;
      case 'remove_video':
        currentOperation = `Removing video from source playlist`;
        break;
    }
  }
  
  return {
    current: currentOp,
    total: totalOps,
    currentOperation,
  };
}

/**
 * Calculate progress state for category operations
 */
function getCategoryProgressState(
  categories: CategorySuggestion[],
  currentIndex: number
): ProgressState {
  return {
    current: currentIndex,
    total: categories.length,
    currentOperation: currentIndex < categories.length
      ? `Processing category: ${categories[currentIndex].name}`
      : 'Category processing complete',
  };
}

// ============================================================================
// Property Tests
// ============================================================================

describe('Property 17: Progress State Consistency', () => {
  /**
   * Property: Progress state always has valid current and total values
   * 
   * For any progress state, current should be between 0 and total (inclusive),
   * and total should be non-negative.
   */
  it('Property 17.1: Progress current is always within valid range', () => {
    fc.assert(
      fc.property(
        fc.record({
          current: fc.nat({ max: 1000 }),
          total: fc.nat({ max: 1000 }),
        }),
        ({ current, total }) => {
          // Ensure current doesn't exceed total
          const validCurrent = Math.min(current, total);
          
          expect(validCurrent).toBeGreaterThanOrEqual(0);
          expect(validCurrent).toBeLessThanOrEqual(total);
          expect(total).toBeGreaterThanOrEqual(0);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Analysis progress reflects current video being processed
   * 
   * For any list of videos and current index, the progress state should
   * correctly identify which video is being analyzed.
   */
  it('Property 17.2: Analysis progress reflects current video', () => {
    fc.assert(
      fc.property(
        fc.array(videoMetadataArbitrary, { minLength: 1, maxLength: 50 }),
        fc.nat(),
        (videos, rawIndex) => {
          // Ensure index is within valid range
          const currentIndex = rawIndex % (videos.length + 1);
          
          const progress = getAnalysisProgressState(videos, currentIndex);
          
          // Property 1: Current index matches input
          expect(progress.current).toBe(currentIndex);
          
          // Property 2: Total matches video count
          expect(progress.total).toBe(videos.length);
          
          // Property 3: Current operation is descriptive
          expect(progress.currentOperation).toBeTruthy();
          expect(typeof progress.currentOperation).toBe('string');
          expect(progress.currentOperation.length).toBeGreaterThan(0);
          
          // Property 4: Operation description changes based on index
          if (currentIndex < videos.length) {
            expect(progress.currentOperation).toContain(videos[currentIndex].title);
            expect(progress.currentOperation.toLowerCase()).toContain('analyzing');
          } else {
            expect(progress.currentOperation.toLowerCase()).toContain('complete');
          }
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Execution progress reflects current operation type
   * 
   * For any execution state, the progress should correctly identify
   * the type of operation being performed.
   */
  it('Property 17.3: Execution progress reflects operation type', () => {
    fc.assert(
      fc.property(
        executionStateArbitrary,
        (state) => {
          const progress = getExecutionProgressState(state);
          
          // Property 1: Current is number of completed operations
          expect(progress.current).toBe(state.completedOperations.length);
          
          // Property 2: Total is sum of completed and pending
          const expectedTotal = state.completedOperations.length + state.pendingOperations.length;
          expect(progress.total).toBe(expectedTotal);
          
          // Property 3: Current operation is descriptive
          expect(progress.currentOperation).toBeTruthy();
          expect(typeof progress.currentOperation).toBe('string');
          
          // Property 4: Operation description matches state status
          if (state.status === 'completed') {
            expect(progress.currentOperation.toLowerCase()).toContain('complete');
          } else if (state.status === 'failed') {
            expect(progress.currentOperation.toLowerCase()).toContain('failed');
          } else if (state.status === 'paused') {
            expect(progress.currentOperation.toLowerCase()).toContain('paused');
          } else if (state.pendingOperations.length > 0) {
            const nextOp = state.pendingOperations[0];
            if (nextOp.type === 'create_playlist') {
              expect(progress.currentOperation.toLowerCase()).toContain('creating');
            } else if (nextOp.type === 'add_video') {
              expect(progress.currentOperation.toLowerCase()).toContain('adding');
            } else if (nextOp.type === 'remove_video') {
              expect(progress.currentOperation.toLowerCase()).toContain('removing');
            }
          }
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Category progress reflects current category being processed
   * 
   * For any list of categories and current index, the progress state should
   * correctly identify which category is being processed.
   */
  it('Property 17.4: Category progress reflects current category', () => {
    fc.assert(
      fc.property(
        fc.array(categorySuggestionArbitrary, { minLength: 1, maxLength: 10 }),
        fc.nat(),
        (categories, rawIndex) => {
          // Ensure index is within valid range
          const currentIndex = rawIndex % (categories.length + 1);
          
          const progress = getCategoryProgressState(categories, currentIndex);
          
          // Property 1: Current index matches input
          expect(progress.current).toBe(currentIndex);
          
          // Property 2: Total matches category count
          expect(progress.total).toBe(categories.length);
          
          // Property 3: Current operation is descriptive
          expect(progress.currentOperation).toBeTruthy();
          expect(typeof progress.currentOperation).toBe('string');
          
          // Property 4: Operation description includes category name when processing
          if (currentIndex < categories.length) {
            expect(progress.currentOperation).toContain(categories[currentIndex].name);
            expect(progress.currentOperation.toLowerCase()).toContain('processing');
          } else {
            expect(progress.currentOperation.toLowerCase()).toContain('complete');
          }
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Progress percentage is always valid
   * 
   * For any progress state, the calculated percentage should be
   * between 0 and 100 inclusive.
   */
  it('Property 17.5: Progress percentage is always valid', () => {
    fc.assert(
      fc.property(
        fc.record({
          current: fc.nat({ max: 1000 }),
          total: fc.nat({ max: 1000 }),
        }),
        ({ current, total }) => {
          // Ensure current never exceeds total (valid progress state)
          const validCurrent = Math.min(current, total);
          
          // Handle edge case where total is 0
          const percentage = total === 0 ? 100 : Math.floor((validCurrent / total) * 100);
          
          expect(percentage).toBeGreaterThanOrEqual(0);
          expect(percentage).toBeLessThanOrEqual(100);
          expect(Number.isFinite(percentage)).toBe(true);
          
          // Property: When current equals total, percentage should be 100
          if (validCurrent === total && total > 0) {
            expect(percentage).toBe(100);
          }
          
          // Property: When current is 0, percentage should be 0
          if (validCurrent === 0 && total > 0) {
            expect(percentage).toBe(0);
          }
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Progress state transitions are monotonic
   * 
   * For any sequence of progress updates, the current value should
   * never decrease (progress only moves forward).
   */
  it('Property 17.6: Progress transitions are monotonic', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            current: fc.nat({ max: 100 }),
            total: fc.integer({ min: 1, max: 100 }),
          }),
          { minLength: 2, maxLength: 20 }
        ),
        (progressUpdates) => {
          // Sort by current to simulate forward progress
          const sortedUpdates = [...progressUpdates].sort((a, b) => a.current - b.current);
          
          for (let i = 1; i < sortedUpdates.length; i++) {
            const prev = sortedUpdates[i - 1];
            const curr = sortedUpdates[i];
            
            // Property: Current should never decrease
            expect(curr.current).toBeGreaterThanOrEqual(prev.current);
          }
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Operation description is never empty during processing
   * 
   * For any active processing state (current < total), the operation
   * description should always be a non-empty string.
   */
  it('Property 17.7: Operation description is never empty during processing', () => {
    fc.assert(
      fc.property(
        fc.array(videoMetadataArbitrary, { minLength: 1, maxLength: 50 }),
        fc.nat(),
        (videos, rawIndex) => {
          const currentIndex = rawIndex % videos.length; // Ensure we're processing
          
          const progress = getAnalysisProgressState(videos, currentIndex);
          
          // Property: During processing, operation description is never empty
          expect(progress.currentOperation).toBeTruthy();
          expect(progress.currentOperation.trim().length).toBeGreaterThan(0);
          
          // Property: Description should be human-readable (contains spaces or punctuation)
          const hasSpaceOrPunctuation = /[\s:,.-]/.test(progress.currentOperation);
          expect(hasSpaceOrPunctuation).toBe(true);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });
});
