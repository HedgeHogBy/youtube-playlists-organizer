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
import { ErrorCodes, type ErrorCode } from './types';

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

    it('should return false when any required AppError property is missing', () => {
      expect(
        isAppError({
          message: 'Test',
          userMessage: 'Test message',
          retryable: true,
        }),
      ).toBe(false);
      expect(
        isAppError({
          code: ErrorCodes.NETWORK_ERROR,
          userMessage: 'Test message',
          retryable: true,
        }),
      ).toBe(false);
      expect(
        isAppError({
          code: ErrorCodes.NETWORK_ERROR,
          message: 'Test',
          retryable: true,
        }),
      ).toBe(false);
      expect(
        isAppError({
          code: ErrorCodes.NETWORK_ERROR,
          message: 'Test',
          userMessage: 'Test message',
        }),
      ).toBe(false);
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

    it('should convert network TypeError (with fetch) to NETWORK_ERROR AppError', () => {
      const error = new TypeError('fetch failed');
      const normalized = normalizeError(error);

      expect(normalized).toEqual({
        code: ErrorCodes.NETWORK_ERROR,
        message: 'fetch failed',
        userMessage:
          'Network connection failed. Please check your internet connection and try again.',
        retryable: true,
        retryAfter: undefined,
      });
    });

    it('should convert non-fetch TypeError to generic UNKNOWN_ERROR AppError', () => {
      const error = new TypeError('Cannot read properties of undefined');
      const normalized = normalizeError(error);

      expect(normalized).toEqual({
        code: ErrorCodes.UNKNOWN_ERROR,
        message: 'Cannot read properties of undefined',
        userMessage: 'An unexpected error occurred. Please try again.',
        retryable: true,
        retryAfter: undefined,
      });
    });

    it('should convert generic Error to AppError', () => {
      const error = new Error('Something went wrong');
      const normalized = normalizeError(error);

      expect(normalized).toEqual({
        code: 'UNKNOWN_ERROR',
        message: 'Something went wrong',
        userMessage: 'An unexpected error occurred. Please try again.',
        retryable: true,
        retryAfter: undefined,
      });
    });

    it('should handle YouTube 401 error with exact messages', () => {
      const error = { status: 401, message: 'Unauthorized' };
      const normalized = normalizeError(error);

      expect(normalized).toEqual({
        code: ErrorCodes.AUTH_EXPIRED,
        message: 'YouTube authentication expired',
        userMessage:
          'Your YouTube session has expired. Please reconnect your account.',
        retryable: false,
        retryAfter: undefined,
      });
    });

    it('should handle YouTube 403 quota error with exact messages', () => {
      const error = { status: 403, message: 'quota exceeded' };
      const normalized = normalizeError(error);

      expect(normalized).toEqual({
        code: ErrorCodes.YOUTUBE_QUOTA,
        message: 'YouTube API quota exceeded',
        userMessage:
          'YouTube API quota has been exceeded. Please try again tomorrow.',
        retryable: false,
        retryAfter: undefined,
      });
    });

    it('should handle YouTube 403 access revoked error with exact messages', () => {
      const error = { status: 403, message: 'Forbidden' };
      const normalized = normalizeError(error);

      expect(normalized).toEqual({
        code: ErrorCodes.AUTH_REVOKED,
        message: 'YouTube access revoked',
        userMessage:
          'Access to your YouTube account has been revoked. Please reconnect your account.',
        retryable: false,
        retryAfter: undefined,
      });
    });

    it('should handle YouTube 429 rate limit error with exact messages', () => {
      const error = { status: 429, message: 'Too many requests' };
      const normalized = normalizeError(error);

      expect(normalized).toEqual({
        code: ErrorCodes.YOUTUBE_RATE_LIMIT,
        message: 'YouTube API rate limit exceeded',
        userMessage: 'Too many requests. Please wait a moment and try again.',
        retryable: true,
        retryAfter: 60,
      });
    });

    it('should handle YouTube 404 error with exact messages', () => {
      const error = { status: 404, message: 'Not found' };
      const normalized = normalizeError(error);

      expect(normalized).toEqual({
        code: 'RESOURCE_NOT_FOUND',
        message: 'YouTube resource not found',
        userMessage: 'The requested playlist or video was not found.',
        retryable: false,
        retryAfter: undefined,
      });
    });

    it('should handle YouTube 500, 502, 503 server errors with exact messages', () => {
      for (const status of [500, 502, 503]) {
        const error = { status, message: 'Server error' };
        const normalized = normalizeError(error);

        expect(normalized).toEqual({
          code: 'YOUTUBE_SERVER_ERROR',
          message: 'YouTube server error',
          userMessage:
            'YouTube is experiencing issues. Please try again later.',
          retryable: true,
          retryAfter: undefined,
        });
      }
    });

    it('should handle generic YouTube API error with message', () => {
      const error = { status: 418, message: 'I am a teapot' };
      const normalized = normalizeError(error);

      expect(normalized).toEqual({
        code: 'YOUTUBE_API_ERROR',
        message: 'I am a teapot',
        userMessage:
          'An error occurred while communicating with YouTube. Please try again.',
        retryable: true,
        retryAfter: undefined,
      });
    });

    it('should handle generic YouTube API error without message', () => {
      const error = { status: 418, message: '' };
      const normalized = normalizeError(error);

      expect(normalized).toEqual({
        code: 'YOUTUBE_API_ERROR',
        message: 'YouTube API error',
        userMessage:
          'An error occurred while communicating with YouTube. Please try again.',
        retryable: true,
        retryAfter: undefined,
      });
    });

    it('should not treat object with non-numeric status as YouTube API error', () => {
      const normalized = normalizeError({
        status: '500',
        message: 'not a number status',
      });

      expect(normalized).toEqual({
        code: 'UNKNOWN_ERROR',
        message: '[object Object]',
        userMessage: 'An unexpected error occurred. Please try again.',
        retryable: true,
        retryAfter: undefined,
      });
    });

    it('should handle unknown string values', () => {
      const normalized = normalizeError('random string');

      expect(normalized).toEqual({
        code: 'UNKNOWN_ERROR',
        message: 'random string',
        userMessage: 'An unexpected error occurred. Please try again.',
        retryable: true,
        retryAfter: undefined,
      });
    });

    it('should handle null values', () => {
      const normalized = normalizeError(null);

      expect(normalized).toEqual({
        code: 'UNKNOWN_ERROR',
        message: 'null',
        userMessage: 'An unexpected error occurred. Please try again.',
        retryable: true,
        retryAfter: undefined,
      });
    });

    it('should handle undefined values', () => {
      const normalized = normalizeError(undefined);

      expect(normalized).toEqual({
        code: 'UNKNOWN_ERROR',
        message: 'undefined',
        userMessage: 'An unexpected error occurred. Please try again.',
        retryable: true,
        retryAfter: undefined,
      });
    });

    it('should handle numeric values', () => {
      const normalized = normalizeError(12345);

      expect(normalized).toEqual({
        code: 'UNKNOWN_ERROR',
        message: '12345',
        userMessage: 'An unexpected error occurred. Please try again.',
        retryable: true,
        retryAfter: undefined,
      });
    });

    it('should handle arbitrary object values', () => {
      const normalized = normalizeError({ foo: 'bar' });

      expect(normalized).toEqual({
        code: 'UNKNOWN_ERROR',
        message: '[object Object]',
        userMessage: 'An unexpected error occurred. Please try again.',
        retryable: true,
        retryAfter: undefined,
      });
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
      expect(message).toBe('An unexpected error occurred. Please try again.');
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
    it.each([
      ['AUTH_EXPIRED', 401],
      ['AUTH_REVOKED', 401],
      ['YOUTUBE_UNAUTHORIZED', 401],
      ['UNAUTHORIZED', 401],
      ['YOUTUBE_QUOTA', 429],
      ['YOUTUBE_RATE_LIMIT', 429],
      ['LLM_RATE_LIMIT', 429],
      ['NETWORK_ERROR', 503],
      ['TIER_UNAVAILABLE', 503],
      ['LLM_UNAVAILABLE', 503],
      ['NOT_FOUND', 404],
      ['RESOURCE_NOT_FOUND', 404],
      ['INVALID_REQUEST', 400],
      ['INVALID_API_KEY', 400],
      ['INVALID_SNAPSHOT', 400],
      ['TOKEN_LIMIT_EXCEEDED', 400],
      ['EXECUTION_INTERRUPTED', 409],
      ['YOUTUBE_SERVER_ERROR', 500],
      ['YOUTUBE_API_ERROR', 500],
      ['UNKNOWN_ERROR', 500],
    ] as Array<[ErrorCode, number]>)(
      'maps error code %s to HTTP status %d',
      (code, expectedStatus) => {
        const appError = createAppError(code, 'msg', 'userMsg');
        expect(getStatusCodeForError(appError)).toBe(expectedStatus);
      },
    );
  });
});
