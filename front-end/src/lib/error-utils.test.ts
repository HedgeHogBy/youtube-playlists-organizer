// Tests for error handling utilities
// Requirements: 1.7, 2.9, 8.5

import { describe, it, expect } from 'vitest';
import {
  createAppError,
  normalizeError,
  isAppError,
  getUserErrorMessage,
  isRetryableError,
  getRetryDelay,
  getStatusCodeForError,
} from './error-utils';
import { ErrorCodes } from './types';

describe('error-utils', () => {
  describe('createAppError', () => {
    it('should create an AppError with all fields', () => {
      const error = createAppError(
        ErrorCodes.NETWORK_ERROR,
        'Network failed',
        'Please check your connection',
        true,
        60,
      );

      expect(error).toEqual({
        code: ErrorCodes.NETWORK_ERROR,
        message: 'Network failed',
        userMessage: 'Please check your connection',
        retryable: true,
        retryAfter: 60,
      });
    });

    it('should create an AppError with default retryable false', () => {
      const error = createAppError(
        ErrorCodes.AUTH_EXPIRED,
        'Auth expired',
        'Please reconnect',
      );

      expect(error.retryable).toBe(false);
      expect(error.retryAfter).toBeUndefined();
    });
  });

  describe('isAppError', () => {
    it('should return true for valid AppError', () => {
      const error = createAppError(
        ErrorCodes.NETWORK_ERROR,
        'Test',
        'Test message',
        true,
      );
      expect(isAppError(error)).toBe(true);
    });

    it('should return false for regular Error', () => {
      const error = new Error('Test error');
      expect(isAppError(error)).toBe(false);
    });

    it('should return false for non-object values', () => {
      expect(isAppError('string')).toBe(false);
      expect(isAppError(null)).toBe(false);
      expect(isAppError(undefined)).toBe(false);
      expect(isAppError(123)).toBe(false);
    });
  });

  describe('normalizeError', () => {
    it('should return AppError unchanged', () => {
      const error = createAppError(
        ErrorCodes.NETWORK_ERROR,
        'Test',
        'Test message',
        true,
      );
      expect(normalizeError(error)).toBe(error);
    });

    it('should convert network Error to AppError', () => {
      const error = new TypeError('fetch failed');
      const normalized = normalizeError(error);

      expect(normalized.code).toBe(ErrorCodes.NETWORK_ERROR);
      expect(normalized.retryable).toBe(true);
      expect(normalized.userMessage).toContain('Network connection failed');
    });

    it('should convert generic Error to AppError', () => {
      const error = new Error('Something went wrong');
      const normalized = normalizeError(error);

      expect(normalized.code).toBe('UNKNOWN_ERROR');
      expect(normalized.retryable).toBe(true);
      expect(normalized.message).toBe('Something went wrong');
    });

    it('should handle YouTube 401 error', () => {
      const error = { status: 401, message: 'Unauthorized' };
      const normalized = normalizeError(error);

      expect(normalized.code).toBe(ErrorCodes.AUTH_EXPIRED);
      expect(normalized.retryable).toBe(false);
      expect(normalized.userMessage).toContain('session has expired');
    });

    it('should handle YouTube 403 quota error', () => {
      const error = { status: 403, message: 'quota exceeded' };
      const normalized = normalizeError(error);

      expect(normalized.code).toBe(ErrorCodes.YOUTUBE_QUOTA);
      expect(normalized.retryable).toBe(false);
      expect(normalized.userMessage).toContain('quota');
    });

    it('should handle YouTube 403 access revoked error', () => {
      const error = { status: 403, message: 'Forbidden' };
      const normalized = normalizeError(error);

      expect(normalized.code).toBe(ErrorCodes.AUTH_REVOKED);
      expect(normalized.retryable).toBe(false);
      expect(normalized.userMessage).toContain('revoked');
    });

    it('should handle YouTube 429 rate limit error', () => {
      const error = { status: 429, message: 'Too many requests' };
      const normalized = normalizeError(error);

      expect(normalized.code).toBe(ErrorCodes.YOUTUBE_RATE_LIMIT);
      expect(normalized.retryable).toBe(true);
      expect(normalized.retryAfter).toBe(60);
    });

    it('should handle YouTube 404 error', () => {
      const error = { status: 404, message: 'Not found' };
      const normalized = normalizeError(error);

      expect(normalized.code).toBe('RESOURCE_NOT_FOUND');
      expect(normalized.retryable).toBe(false);
    });

    it('should handle YouTube 500 server error', () => {
      const error = { status: 500, message: 'Internal server error' };
      const normalized = normalizeError(error);

      expect(normalized.code).toBe('YOUTUBE_SERVER_ERROR');
      expect(normalized.retryable).toBe(true);
    });

    it('should handle YouTube 502 server error', () => {
      const error = { status: 502, message: 'Bad Gateway' };
      const normalized = normalizeError(error);

      expect(normalized.code).toBe('YOUTUBE_SERVER_ERROR');
      expect(normalized.retryable).toBe(true);
    });

    it('should handle YouTube 503 server error', () => {
      const error = { status: 503, message: 'Service Unavailable' };
      const normalized = normalizeError(error);

      expect(normalized.code).toBe('YOUTUBE_SERVER_ERROR');
      expect(normalized.retryable).toBe(true);
    });

    it('should handle generic YouTube API error with message', () => {
      const error = { status: 418, message: 'I am a teapot' };
      const normalized = normalizeError(error);

      expect(normalized.code).toBe('YOUTUBE_API_ERROR');
      expect(normalized.message).toBe('I am a teapot');
      expect(normalized.retryable).toBe(true);
    });

    it('should handle generic YouTube API error without message', () => {
      const error = { status: 418, message: '' };
      const normalized = normalizeError(error);

      expect(normalized.code).toBe('YOUTUBE_API_ERROR');
      expect(normalized.message).toBe('YouTube API error');
      expect(normalized.retryable).toBe(true);
    });

    it('should handle unknown string values', () => {
      const normalized = normalizeError('random string');

      expect(normalized.code).toBe('UNKNOWN_ERROR');
      expect(normalized.message).toBe('random string');
      expect(normalized.retryable).toBe(true);
    });

    it('should handle null values', () => {
      const normalized = normalizeError(null);

      expect(normalized.code).toBe('UNKNOWN_ERROR');
      expect(normalized.message).toBe('null');
      expect(normalized.retryable).toBe(true);
    });

    it('should handle undefined values', () => {
      const normalized = normalizeError(undefined);

      expect(normalized.code).toBe('UNKNOWN_ERROR');
      expect(normalized.message).toBe('undefined');
      expect(normalized.retryable).toBe(true);
    });

    it('should handle numeric values', () => {
      const normalized = normalizeError(12345);

      expect(normalized.code).toBe('UNKNOWN_ERROR');
      expect(normalized.message).toBe('12345');
      expect(normalized.retryable).toBe(true);
    });

    it('should handle arbitrary object values', () => {
      const normalized = normalizeError({ foo: 'bar' });

      expect(normalized.code).toBe('UNKNOWN_ERROR');
      expect(normalized.message).toBe('[object Object]');
      expect(normalized.retryable).toBe(true);
    });
  });

  describe('getUserErrorMessage', () => {
    it('should extract user message from AppError', () => {
      const error = createAppError(
        ErrorCodes.NETWORK_ERROR,
        'Technical message',
        'User-friendly message',
        true,
      );
      expect(getUserErrorMessage(error)).toBe('User-friendly message');
    });

    it('should extract user message from regular Error', () => {
      const error = new Error('Something failed');
      const message = getUserErrorMessage(error);
      expect(message).toContain('unexpected error');
    });
  });

  describe('isRetryableError', () => {
    it('should return true for retryable errors', () => {
      const error = createAppError(
        ErrorCodes.NETWORK_ERROR,
        'Test',
        'Test',
        true,
      );
      expect(isRetryableError(error)).toBe(true);
    });

    it('should return false for non-retryable errors', () => {
      const error = createAppError(
        ErrorCodes.AUTH_EXPIRED,
        'Test',
        'Test',
        false,
      );
      expect(isRetryableError(error)).toBe(false);
    });

    it('should handle regular errors', () => {
      const error = new Error('Test');
      expect(isRetryableError(error)).toBe(true);
    });
  });

  describe('getRetryDelay', () => {
    it('should return retry delay when present', () => {
      const error = createAppError(
        ErrorCodes.YOUTUBE_RATE_LIMIT,
        'Test',
        'Test',
        true,
        60,
      );
      expect(getRetryDelay(error)).toBe(60);
    });

    it('should return undefined when no retry delay', () => {
      const error = createAppError(
        ErrorCodes.NETWORK_ERROR,
        'Test',
        'Test',
        true,
      );
      expect(getRetryDelay(error)).toBeUndefined();
    });
  });

  describe('getStatusCodeForError', () => {
    it('should return 401 for auth expired or revoked', () => {
      const errorExpired = createAppError(
        ErrorCodes.AUTH_EXPIRED,
        'Expired',
        'Expired',
      );
      expect(getStatusCodeForError(errorExpired)).toBe(401);

      const errorRevoked = createAppError(
        ErrorCodes.AUTH_REVOKED,
        'Revoked',
        'Revoked',
      );
      expect(getStatusCodeForError(errorRevoked)).toBe(401);
    });

    it('should return 429 for rate limit or quota exceeded', () => {
      const errorRateLimit = createAppError(
        ErrorCodes.YOUTUBE_RATE_LIMIT,
        'Rate limit',
        'Rate limit',
      );
      expect(getStatusCodeForError(errorRateLimit)).toBe(429);

      const errorQuota = createAppError(
        ErrorCodes.YOUTUBE_QUOTA,
        'Quota',
        'Quota',
      );
      expect(getStatusCodeForError(errorQuota)).toBe(429);
    });

    it('should return 400 for invalid input errors', () => {
      const errorApiKey = createAppError(
        ErrorCodes.INVALID_API_KEY,
        'Invalid key',
        'Invalid key',
      );
      expect(getStatusCodeForError(errorApiKey)).toBe(400);

      const errorSnapshot = createAppError(
        ErrorCodes.INVALID_SNAPSHOT,
        'Invalid snapshot',
        'Invalid snapshot',
      );
      expect(getStatusCodeForError(errorSnapshot)).toBe(400);
    });

    it('should return 500 for server and unknown errors', () => {
      const errorServer = createAppError(
        'YOUTUBE_SERVER_ERROR',
        'Server error',
        'Server error',
      );
      expect(getStatusCodeForError(errorServer)).toBe(500);

      const errorUnknown = createAppError(
        'UNKNOWN_ERROR',
        'Unknown',
        'Unknown',
      );
      expect(getStatusCodeForError(errorUnknown)).toBe(500);
    });
  });
});
