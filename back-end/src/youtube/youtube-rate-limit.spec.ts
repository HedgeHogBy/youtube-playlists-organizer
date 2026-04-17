// Integration tests for rate limit handling
// Requirements: 7.4, 8.4

import {
  createYouTubeApiError,
  extractRetryAfter,
  isRetryableError,
  calculateRetryDelay,
  DEFAULT_RETRY_CONFIG,
} from './youtube.api';
import { ErrorCodes } from '../types';

describe('YouTube Rate Limit Handling', () => {
  describe('createYouTubeApiError', () => {
    it('creates rate limit error with retry time for 429 status', () => {
      const error = createYouTubeApiError(429, undefined, 60);

      expect(error.code).toBe(ErrorCodes.YOUTUBE_RATE_LIMIT);
      expect(error.retryable).toBe(true);
      expect(error.retryAfter).toBe(60);
      expect(error.userMessage).toContain('60 seconds');
    });

    it('creates rate limit error with default retry time when not specified', () => {
      const error = createYouTubeApiError(429);

      expect(error.code).toBe(ErrorCodes.YOUTUBE_RATE_LIMIT);
      expect(error.retryable).toBe(true);
      expect(error.retryAfter).toBe(60);
      expect(error.userMessage).toContain('60 seconds');
    });

    it('creates rate limit error for 403 with rateLimitExceeded reason', () => {
      const errorResponse = {
        error: {
          code: 403,
          message: 'Rate limit exceeded',
          errors: [
            { reason: 'rateLimitExceeded', message: 'Rate limit exceeded' },
          ],
        },
      };

      const error = createYouTubeApiError(403, errorResponse, 120);

      expect(error.code).toBe(ErrorCodes.YOUTUBE_RATE_LIMIT);
      expect(error.retryable).toBe(true);
      expect(error.retryAfter).toBe(120);
      expect(error.userMessage).toContain('120 seconds');
    });

    it('creates rate limit error for 403 with userRateLimitExceeded reason', () => {
      const errorResponse = {
        error: {
          code: 403,
          message: 'User rate limit exceeded',
          errors: [
            {
              reason: 'userRateLimitExceeded',
              message: 'User rate limit exceeded',
            },
          ],
        },
      };

      const error = createYouTubeApiError(403, errorResponse, 90);

      expect(error.code).toBe(ErrorCodes.YOUTUBE_RATE_LIMIT);
      expect(error.retryable).toBe(true);
      expect(error.retryAfter).toBe(90);
    });

    it('creates quota exceeded error for 403 with quotaExceeded reason', () => {
      const errorResponse = {
        error: {
          code: 403,
          message: 'Quota exceeded',
          errors: [{ reason: 'quotaExceeded', message: 'Quota exceeded' }],
        },
      };

      const error = createYouTubeApiError(403, errorResponse);

      expect(error.code).toBe(ErrorCodes.YOUTUBE_QUOTA);
      expect(error.retryable).toBe(false);
      expect(error.retryAfter).toBeUndefined();
    });
  });

  describe('extractRetryAfter', () => {
    it('extracts retry-after value in seconds', () => {
      const headers = new Headers();
      headers.set('Retry-After', '60');

      const retryAfter = extractRetryAfter(headers);

      expect(retryAfter).toBe(60000); // 60 seconds in milliseconds
    });

    it('extracts retry-after value as HTTP date', () => {
      const futureDate = new Date(Date.now() + 120000); // 2 minutes from now
      const headers = new Headers();
      headers.set('Retry-After', futureDate.toUTCString());

      const retryAfter = extractRetryAfter(headers);

      // Should be approximately 120000ms (allow 1 second tolerance)
      expect(retryAfter).toBeGreaterThan(119000);
      expect(retryAfter).toBeLessThan(121000);
    });

    it('returns null when Retry-After header is missing', () => {
      const headers = new Headers();

      const retryAfter = extractRetryAfter(headers);

      expect(retryAfter).toBeNull();
    });

    it('returns null for invalid Retry-After value', () => {
      const headers = new Headers();
      headers.set('Retry-After', 'invalid');

      const retryAfter = extractRetryAfter(headers);

      expect(retryAfter).toBeNull();
    });
  });

  describe('isRetryableError', () => {
    it('identifies 429 as retryable', () => {
      expect(isRetryableError(429)).toBe(true);
    });

    it('identifies 5xx errors as retryable', () => {
      expect(isRetryableError(500)).toBe(true);
      expect(isRetryableError(502)).toBe(true);
      expect(isRetryableError(503)).toBe(true);
    });

    it('identifies 403 with rateLimitExceeded as retryable', () => {
      const errorResponse = {
        error: {
          errors: [{ reason: 'rateLimitExceeded' }],
        },
      };

      expect(isRetryableError(403, errorResponse)).toBe(true);
    });

    it('identifies 403 with userRateLimitExceeded as retryable', () => {
      const errorResponse = {
        error: {
          errors: [{ reason: 'userRateLimitExceeded' }],
        },
      };

      expect(isRetryableError(403, errorResponse)).toBe(true);
    });

    it('identifies 403 with quotaExceeded as retryable', () => {
      const errorResponse = {
        error: {
          errors: [{ reason: 'quotaExceeded' }],
        },
      };

      expect(isRetryableError(403, errorResponse)).toBe(true);
    });

    it('identifies 403 without rate limit reason as not retryable', () => {
      const errorResponse = {
        error: {
          errors: [{ reason: 'forbidden' }],
        },
      };

      expect(isRetryableError(403, errorResponse)).toBe(false);
    });

    it('identifies 401 as not retryable', () => {
      expect(isRetryableError(401)).toBe(false);
    });

    it('identifies 404 as not retryable', () => {
      expect(isRetryableError(404)).toBe(false);
    });

    it('identifies network errors (status 0) as retryable', () => {
      expect(isRetryableError(0)).toBe(true);
    });
  });

  describe('calculateRetryDelay', () => {
    it('calculates exponential backoff delay', () => {
      const delay0 = calculateRetryDelay(0);
      const delay1 = calculateRetryDelay(1);
      const delay2 = calculateRetryDelay(2);

      // First attempt: baseDelay (1000ms) + jitter
      expect(delay0).toBeGreaterThanOrEqual(1000);
      expect(delay0).toBeLessThan(2000);

      // Second attempt: baseDelay * 2 (2000ms) + jitter
      expect(delay1).toBeGreaterThanOrEqual(2000);
      expect(delay1).toBeLessThan(3000);

      // Third attempt: baseDelay * 4 (4000ms) + jitter
      expect(delay2).toBeGreaterThanOrEqual(4000);
      expect(delay2).toBeLessThan(5000);
    });

    it('caps delay at maxDelayMs', () => {
      const config = {
        ...DEFAULT_RETRY_CONFIG,
        maxDelayMs: 5000,
      };

      // Attempt 10 should exceed max delay
      const delay = calculateRetryDelay(10, config);

      // Should be capped at maxDelayMs + jitter
      expect(delay).toBeLessThan(6000);
    });

    it('adds jitter to prevent thundering herd', () => {
      const delays = Array.from({ length: 10 }, () => calculateRetryDelay(0));

      // All delays should be different due to jitter
      const uniqueDelays = new Set(delays);
      expect(uniqueDelays.size).toBeGreaterThan(1);
    });

    it('uses custom retry configuration', () => {
      const customConfig = {
        maxRetries: 5,
        baseDelayMs: 500,
        maxDelayMs: 10000,
        backoffMultiplier: 3,
      };

      const delay0 = calculateRetryDelay(0, customConfig);
      const delay1 = calculateRetryDelay(1, customConfig);

      // First attempt: 500ms + jitter
      expect(delay0).toBeGreaterThanOrEqual(500);
      expect(delay0).toBeLessThan(1500);

      // Second attempt: 500 * 3 (1500ms) + jitter
      expect(delay1).toBeGreaterThanOrEqual(1500);
      expect(delay1).toBeLessThan(2500);
    });
  });

  describe('Rate Limit Error Messages', () => {
    it('includes wait time in user message for 429 errors', () => {
      const error = createYouTubeApiError(429, undefined, 45);

      expect(error.userMessage).toContain('45 seconds');
      expect(error.userMessage).toMatch(/automatically retrying/i);
    });

    it('includes wait time in user message for 403 rate limit errors', () => {
      const errorResponse = {
        error: {
          errors: [{ reason: 'rateLimitExceeded' }],
        },
      };

      const error = createYouTubeApiError(403, errorResponse, 30);

      expect(error.userMessage).toContain('30 seconds');
      expect(error.userMessage).toMatch(/wait/i);
    });

    it('provides clear message for quota exceeded errors', () => {
      const errorResponse = {
        error: {
          errors: [{ reason: 'quotaExceeded' }],
        },
      };

      const error = createYouTubeApiError(403, errorResponse);

      expect(error.userMessage).toMatch(/quota exceeded/i);
      expect(error.userMessage).toMatch(/try again tomorrow/i);
    });
  });
});
