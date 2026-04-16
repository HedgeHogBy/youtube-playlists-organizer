/**
 * Property-based tests for token estimation
 * Feature: youtube-playlist-organizer
 * 
 * These tests verify universal properties that should hold across all inputs
 * using fast-check for comprehensive input generation.
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  estimateTokens,
  checkCostThreshold,
  canProceedWithCost,
  DEFAULT_COST_THRESHOLD_USD,
} from './tokens';
import { videoMetadataArbitrary, tokenEstimateArbitrary } from '@/test/arbitraries';

describe('Token Estimation Properties', () => {
  /**
   * Property 7: Token Estimation Determinism
   * Validates: Requirements 4.1
   * 
   * For any set of VideoMetadata objects, the token estimation function
   * SHALL produce a consistent TokenEstimate with:
   * - totalTokens > 0 (when videos array is non-empty)
   * - estimatedCostUsd >= 0 (cost is never negative)
   * - videosCount matches input array length
   * - avgTokensPerVideo is correctly calculated
   */
  it('Property 7: Token Estimation Determinism', () => {
    fc.assert(
      fc.property(
        fc.array(videoMetadataArbitrary, { minLength: 1, maxLength: 100 }),
        (videos) => {
          const estimate = estimateTokens(videos);
          
          // Core determinism properties
          expect(estimate.totalTokens).toBeGreaterThan(0);
          expect(estimate.estimatedCostUsd).toBeGreaterThanOrEqual(0);
          expect(estimate.videosCount).toBe(videos.length);
          
          // Verify avgTokensPerVideo is correctly calculated
          const expectedAvg = Math.round(estimate.totalTokens / videos.length);
          expect(estimate.avgTokensPerVideo).toBe(expectedAvg);
          
          // Verify consistency: calling twice with same input produces same result
          const estimate2 = estimateTokens(videos);
          expect(estimate2.totalTokens).toBe(estimate.totalTokens);
          expect(estimate2.estimatedCostUsd).toBe(estimate.estimatedCostUsd);
          expect(estimate2.videosCount).toBe(estimate.videosCount);
          expect(estimate2.avgTokensPerVideo).toBe(estimate.avgTokensPerVideo);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Additional property: Empty array handling
   * Verifies that empty video arrays are handled gracefully
   */
  it('handles empty video arrays gracefully', () => {
    const estimate = estimateTokens([]);
    
    expect(estimate.totalTokens).toBe(0);
    expect(estimate.estimatedCostUsd).toBe(0);
    expect(estimate.videosCount).toBe(0);
    expect(estimate.avgTokensPerVideo).toBe(0);
  });

  /**
   * Additional property: Cost increases with more videos
   * For any video array, adding more videos should increase or maintain total tokens
   */
  it('total tokens increase monotonically with more videos', () => {
    fc.assert(
      fc.property(
        fc.array(videoMetadataArbitrary, { minLength: 1, maxLength: 50 }),
        fc.array(videoMetadataArbitrary, { minLength: 1, maxLength: 50 }),
        (videos1, videos2) => {
          const estimate1 = estimateTokens(videos1);
          const estimate2 = estimateTokens([...videos1, ...videos2]);
          
          // Total tokens should increase when adding more videos
          expect(estimate2.totalTokens).toBeGreaterThanOrEqual(estimate1.totalTokens);
          expect(estimate2.videosCount).toBe(videos1.length + videos2.length);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Additional property: Provider/model parameter consistency
   * Calling with same provider/model should produce consistent results
   */
  it('produces consistent results with explicit provider/model', () => {
    fc.assert(
      fc.property(
        fc.array(videoMetadataArbitrary, { minLength: 1, maxLength: 50 }),
        (videos) => {
          const estimate1 = estimateTokens(videos, 'openai', 'gpt-4o-mini');
          const estimate2 = estimateTokens(videos, 'openai', 'gpt-4o-mini');
          
          expect(estimate1.totalTokens).toBe(estimate2.totalTokens);
          expect(estimate1.estimatedCostUsd).toBe(estimate2.estimatedCostUsd);
          expect(estimate1.videosCount).toBe(estimate2.videosCount);
          expect(estimate1.avgTokensPerVideo).toBe(estimate2.avgTokensPerVideo);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });
});


describe('Cost Threshold Confirmation Properties', () => {
  /**
   * Property 9: Cost Threshold Confirmation
   * Feature: youtube-playlist-organizer, Property 9: Cost Threshold Confirmation
   * Validates: Requirements 4.5
   * 
   * For any TokenEstimate where estimatedCostUsd exceeds the predefined threshold,
   * the system SHALL require explicit user confirmation before proceeding.
   * 
   * This property verifies:
   * 1. When cost > threshold: requiresConfirmation is true
   * 2. When cost <= threshold: requiresConfirmation is false
   * 3. canProceedWithCost blocks when cost > threshold and userConfirmed is false
   * 4. canProceedWithCost allows when cost > threshold and userConfirmed is true
   * 5. canProceedWithCost always allows when cost <= threshold
   */
  it('Property 9: Cost Threshold Confirmation', () => {
    fc.assert(
      fc.property(
        tokenEstimateArbitrary,
        fc.float({ min: Math.fround(0.01), max: Math.fround(100), noNaN: true }), // threshold
        fc.boolean(), // userConfirmed
        (estimate, threshold, userConfirmed) => {
          const result = checkCostThreshold(estimate, threshold);
          
          // Property 1: exceedsThreshold is correctly determined
          const expectedExceeds = estimate.estimatedCostUsd > threshold;
          expect(result.exceedsThreshold).toBe(expectedExceeds);
          
          // Property 2: requiresConfirmation matches exceedsThreshold
          expect(result.requiresConfirmation).toBe(expectedExceeds);
          
          // Property 3: Result contains correct values
          expect(result.estimatedCostUsd).toBe(estimate.estimatedCostUsd);
          expect(result.thresholdUsd).toBe(threshold);
          
          // Property 4: canProceedWithCost behavior
          const canProceed = canProceedWithCost(estimate, userConfirmed, threshold);
          
          if (!expectedExceeds) {
            // When cost doesn't exceed threshold, always allow proceeding
            expect(canProceed).toBe(true);
          } else {
            // When cost exceeds threshold, require confirmation
            expect(canProceed).toBe(userConfirmed);
          }
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Additional property: Default threshold behavior
   * Verifies that the default threshold is applied correctly when not specified
   */
  it('applies default threshold when not specified', () => {
    fc.assert(
      fc.property(
        tokenEstimateArbitrary,
        (estimate) => {
          const result = checkCostThreshold(estimate);
          
          // Should use default threshold
          expect(result.thresholdUsd).toBe(DEFAULT_COST_THRESHOLD_USD);
          
          // Behavior should match explicit default threshold
          const explicitResult = checkCostThreshold(estimate, DEFAULT_COST_THRESHOLD_USD);
          expect(result.exceedsThreshold).toBe(explicitResult.exceedsThreshold);
          expect(result.requiresConfirmation).toBe(explicitResult.requiresConfirmation);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Additional property: Confirmation requirement is symmetric
   * If cost exceeds threshold, confirmation is required regardless of other factors
   */
  it('confirmation requirement depends only on cost vs threshold comparison', () => {
    fc.assert(
      fc.property(
        fc.float({ min: Math.fround(0), max: Math.fround(100), noNaN: true }), // cost
        fc.float({ min: Math.fround(0.01), max: Math.fround(100), noNaN: true }), // threshold
        (cost, threshold) => {
          const estimate: { totalTokens: number; estimatedCostUsd: number; videosCount: number; avgTokensPerVideo: number } = {
            totalTokens: 1000,
            estimatedCostUsd: cost,
            videosCount: 10,
            avgTokensPerVideo: 100,
          };
          
          const result = checkCostThreshold(estimate, threshold);
          
          // The only factor that matters is cost > threshold
          expect(result.requiresConfirmation).toBe(cost > threshold);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });
});
