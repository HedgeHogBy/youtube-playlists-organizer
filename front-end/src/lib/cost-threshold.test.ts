/**
 * Unit tests for cost threshold confirmation logic
 * Requirements: 4.5
 */

import { describe, it, expect } from 'vitest';
import {
  checkCostThreshold,
  checkVideosCostThreshold,
  canProceedWithCost,
  formatCostThresholdMessage,
  DEFAULT_COST_THRESHOLD_USD,
  type CostThresholdResult,
} from './tokens';
import type { TokenEstimate, VideoMetadata } from './types';

describe('Cost Threshold Confirmation Logic', () => {
  describe('checkCostThreshold', () => {
    it('returns requiresConfirmation=false when cost is below threshold', () => {
      const estimate: TokenEstimate = {
        totalTokens: 1000,
        estimatedCostUsd: 0.50,
        videosCount: 10,
        avgTokensPerVideo: 100,
      };

      const result = checkCostThreshold(estimate);

      expect(result.exceedsThreshold).toBe(false);
      expect(result.requiresConfirmation).toBe(false);
      expect(result.estimatedCostUsd).toBe(0.50);
      expect(result.thresholdUsd).toBe(DEFAULT_COST_THRESHOLD_USD);
    });

    it('returns requiresConfirmation=true when cost exceeds threshold', () => {
      const estimate: TokenEstimate = {
        totalTokens: 100000,
        estimatedCostUsd: 2.50,
        videosCount: 100,
        avgTokensPerVideo: 1000,
      };

      const result = checkCostThreshold(estimate);

      expect(result.exceedsThreshold).toBe(true);
      expect(result.requiresConfirmation).toBe(true);
      expect(result.estimatedCostUsd).toBe(2.50);
    });

    it('returns requiresConfirmation=false when cost equals threshold', () => {
      const estimate: TokenEstimate = {
        totalTokens: 50000,
        estimatedCostUsd: 1.0,
        videosCount: 50,
        avgTokensPerVideo: 1000,
      };

      const result = checkCostThreshold(estimate);

      expect(result.exceedsThreshold).toBe(false);
      expect(result.requiresConfirmation).toBe(false);
    });

    it('uses custom threshold when provided', () => {
      const estimate: TokenEstimate = {
        totalTokens: 10000,
        estimatedCostUsd: 0.75,
        videosCount: 20,
        avgTokensPerVideo: 500,
      };

      const result = checkCostThreshold(estimate, 0.50);

      expect(result.exceedsThreshold).toBe(true);
      expect(result.requiresConfirmation).toBe(true);
      expect(result.thresholdUsd).toBe(0.50);
    });

    it('handles zero cost', () => {
      const estimate: TokenEstimate = {
        totalTokens: 0,
        estimatedCostUsd: 0,
        videosCount: 0,
        avgTokensPerVideo: 0,
      };

      const result = checkCostThreshold(estimate);

      expect(result.exceedsThreshold).toBe(false);
      expect(result.requiresConfirmation).toBe(false);
    });
  });

  describe('checkVideosCostThreshold', () => {
    it('estimates cost and checks threshold for videos', () => {
      const videos: VideoMetadata[] = [
        {
          videoId: 'test123456',
          title: 'Test Video',
          description: 'A test video description',
          tags: ['test', 'video'],
          channelName: 'Test Channel',
          channelCategory: 'Education',
        },
      ];

      const result = checkVideosCostThreshold(videos);

      expect(result.estimatedCostUsd).toBeGreaterThanOrEqual(0);
      expect(result.thresholdUsd).toBe(DEFAULT_COST_THRESHOLD_USD);
      expect(typeof result.exceedsThreshold).toBe('boolean');
      expect(typeof result.requiresConfirmation).toBe('boolean');
    });

    it('uses custom threshold when provided', () => {
      const videos: VideoMetadata[] = [
        {
          videoId: 'test123456',
          title: 'Test Video',
          description: 'A test video description',
          tags: ['test'],
          channelName: 'Test Channel',
          channelCategory: 'Education',
        },
      ];

      const result = checkVideosCostThreshold(videos, 0.001);

      expect(result.thresholdUsd).toBe(0.001);
    });
  });

  describe('canProceedWithCost', () => {
    it('allows proceeding when cost is below threshold without confirmation', () => {
      const estimate: TokenEstimate = {
        totalTokens: 1000,
        estimatedCostUsd: 0.50,
        videosCount: 10,
        avgTokensPerVideo: 100,
      };

      expect(canProceedWithCost(estimate, false)).toBe(true);
      expect(canProceedWithCost(estimate, true)).toBe(true);
    });

    it('blocks proceeding when cost exceeds threshold without confirmation', () => {
      const estimate: TokenEstimate = {
        totalTokens: 100000,
        estimatedCostUsd: 2.50,
        videosCount: 100,
        avgTokensPerVideo: 1000,
      };

      expect(canProceedWithCost(estimate, false)).toBe(false);
    });

    it('allows proceeding when cost exceeds threshold with confirmation', () => {
      const estimate: TokenEstimate = {
        totalTokens: 100000,
        estimatedCostUsd: 2.50,
        videosCount: 100,
        avgTokensPerVideo: 1000,
      };

      expect(canProceedWithCost(estimate, true)).toBe(true);
    });

    it('uses custom threshold when provided', () => {
      const estimate: TokenEstimate = {
        totalTokens: 10000,
        estimatedCostUsd: 0.75,
        videosCount: 20,
        avgTokensPerVideo: 500,
      };

      // With default threshold (1.0), should allow without confirmation
      expect(canProceedWithCost(estimate, false, 1.0)).toBe(true);

      // With lower threshold (0.50), should require confirmation
      expect(canProceedWithCost(estimate, false, 0.50)).toBe(false);
      expect(canProceedWithCost(estimate, true, 0.50)).toBe(true);
    });
  });

  describe('formatCostThresholdMessage', () => {
    it('formats message for cost below threshold', () => {
      const result: CostThresholdResult = {
        exceedsThreshold: false,
        estimatedCostUsd: 0.50,
        thresholdUsd: 1.0,
        requiresConfirmation: false,
      };

      const message = formatCostThresholdMessage(result);

      expect(message).toContain('$0.5000');
      expect(message).toContain('within');
      expect(message).toContain('$1.00');
    });

    it('formats message for cost exceeding threshold', () => {
      const result: CostThresholdResult = {
        exceedsThreshold: true,
        estimatedCostUsd: 2.50,
        thresholdUsd: 1.0,
        requiresConfirmation: true,
      };

      const message = formatCostThresholdMessage(result);

      expect(message).toContain('$2.5000');
      expect(message).toContain('exceeds');
      expect(message).toContain('$1.00');
      expect(message).toContain('confirm');
    });
  });
});
