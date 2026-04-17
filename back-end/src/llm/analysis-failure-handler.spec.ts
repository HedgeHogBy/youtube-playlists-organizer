// Analysis Failure Handler Unit Tests
// Requirements: 5.6 - Handle individual video analysis failures, mark for manual review, continue processing

import {
  createFailedVideo,
  createVideoForManualReview,
  convertToManualReview,
  mergeCategorizationResults,
  isRetryableFailure,
  determineFailureReason,
  getUncategorizedVideos,
  getRetryableFailedVideos,
  analyzeVideosWithFailureHandling,
} from './analysis-failure-handler';
import type {
  AnalysisFailureReason,
  BatchAnalysisResult,
} from './analysis-failure-handler';
import type { VideoMetadata, FailedVideo } from '../types';
import type { CategorizationResult, LLMProvider } from '../types';

// Test fixtures
const sampleVideo: VideoMetadata = {
  videoId: 'dQw4w9WgXcQ',
  title: 'Test Video Title',
  description: 'A test video description',
  tags: ['test', 'video'],
  channelName: 'Test Channel',
  channelCategory: 'Entertainment',
};

const sampleVideos: VideoMetadata[] = [
  sampleVideo,
  {
    videoId: 'abc123xyz45',
    title: 'Programming Tutorial',
    description: 'Learn to code',
    tags: ['programming'],
    channelName: 'Code Academy',
    channelCategory: 'Education',
  },
  {
    videoId: 'xyz789abc12',
    title: 'Cooking Recipe',
    description: 'How to make pasta',
    tags: ['cooking'],
    channelName: 'Chef Kitchen',
    channelCategory: 'Food',
  },
];

describe('Analysis Failure Handler', () => {
  describe('createFailedVideo', () => {
    it('should create a FailedVideo with correct properties', () => {
      const result = createFailedVideo(
        'video123',
        'Test Video',
        'llm_error',
        'API returned 500',
      );

      expect(result.videoId).toBe('video123');
      expect(result.title).toBe('Test Video');
      expect(result.reason).toContain('LLM API returned an error');
      expect(result.reason).toContain('API returned 500');
      expect(result.retryable).toBe(true);
      expect(result.failedAt).toBeDefined();
    });

    it('should create FailedVideo without error message', () => {
      const result = createFailedVideo(
        'video123',
        'Test Video',
        'not_categorized',
      );

      expect(result.reason).toBe('Video was not assigned to any category');
      expect(result.retryable).toBe(false);
    });

    it('should set correct retryable status for different failure reasons', () => {
      const retryableReasons: AnalysisFailureReason[] = [
        'llm_error',
        'timeout',
        'rate_limit',
        'invalid_response',
      ];

      const nonRetryableReasons: AnalysisFailureReason[] = [
        'parse_error',
        'not_categorized',
        'unknown',
      ];

      for (const reason of retryableReasons) {
        const result = createFailedVideo('v1', 'Test', reason);
        expect(result.retryable).toBe(true);
      }

      for (const reason of nonRetryableReasons) {
        const result = createFailedVideo('v1', 'Test', reason);
        expect(result.retryable).toBe(false);
      }
    });
  });

  describe('isRetryableFailure', () => {
    it('should return true for retryable failures', () => {
      expect(isRetryableFailure('llm_error')).toBe(true);
      expect(isRetryableFailure('timeout')).toBe(true);
      expect(isRetryableFailure('rate_limit')).toBe(true);
      expect(isRetryableFailure('invalid_response')).toBe(true);
    });

    it('should return false for non-retryable failures', () => {
      expect(isRetryableFailure('parse_error')).toBe(false);
      expect(isRetryableFailure('not_categorized')).toBe(false);
      expect(isRetryableFailure('unknown')).toBe(false);
    });
  });

  describe('createVideoForManualReview', () => {
    it('should create VideoForManualReview with pending status', () => {
      const failure: FailedVideo = {
        videoId: 'video123',
        title: 'Test Video',
        reason: 'Test failure',
        retryable: true,
        failedAt: new Date().toISOString(),
      };

      const result = createVideoForManualReview(sampleVideo, failure);

      expect(result.video).toBe(sampleVideo);
      expect(result.failure).toBe(failure);
      expect(result.status).toBe('pending');
      expect(result.assignedCategoryId).toBeUndefined();
    });
  });

  describe('convertToManualReview', () => {
    it('should convert failed videos to manual review items', () => {
      const failedVideos: FailedVideo[] = [
        {
          videoId: 'dQw4w9WgXcQ',
          title: 'Test Video Title',
          reason: 'Not categorized',
          retryable: true,
          failedAt: new Date().toISOString(),
        },
      ];

      const videoMap = new Map(sampleVideos.map((v) => [v.videoId, v]));
      const result = convertToManualReview(failedVideos, videoMap);

      expect(result).toHaveLength(1);
      expect(result[0].video.videoId).toBe('dQw4w9WgXcQ');
      expect(result[0].status).toBe('pending');
    });

    it('should create minimal video metadata for unknown videos', () => {
      const failedVideos: FailedVideo[] = [
        {
          videoId: 'unknown_video',
          title: 'Unknown Video',
          reason: 'Not found',
          retryable: false,
          failedAt: new Date().toISOString(),
        },
      ];

      const videoMap = new Map<string, VideoMetadata>();
      const result = convertToManualReview(failedVideos, videoMap);

      expect(result).toHaveLength(1);
      expect(result[0].video.videoId).toBe('unknown_video');
      expect(result[0].video.title).toBe('Unknown Video');
      expect(result[0].video.description).toBe('');
    });
  });

  describe('mergeCategorizationResults', () => {
    it('should merge multiple results', () => {
      const results: CategorizationResult[] = [
        {
          categories: [
            { id: 'cat1', name: 'Tech', videoIds: ['v1'], confidence: 0.9 },
          ],
          failedVideoIds: ['v2'],
          failedVideos: [
            {
              videoId: 'v2',
              title: 'V2',
              reason: 'Failed',
              retryable: true,
              failedAt: '',
            },
          ],
        },
        {
          categories: [
            { id: 'cat2', name: 'Music', videoIds: ['v3'], confidence: 0.8 },
          ],
          failedVideoIds: ['v4'],
          failedVideos: [
            {
              videoId: 'v4',
              title: 'V4',
              reason: 'Failed',
              retryable: false,
              failedAt: '',
            },
          ],
        },
      ];

      const merged = mergeCategorizationResults(results);

      expect(merged.categories).toHaveLength(2);
      expect(merged.failedVideoIds).toHaveLength(2);
      expect(merged.failedVideos).toHaveLength(2);
    });

    it('should deduplicate failed video IDs', () => {
      const results: CategorizationResult[] = [
        {
          categories: [],
          failedVideoIds: ['v1', 'v2'],
          failedVideos: [
            {
              videoId: 'v1',
              title: 'V1',
              reason: 'Failed',
              retryable: true,
              failedAt: '',
            },
          ],
        },
        {
          categories: [],
          failedVideoIds: ['v2', 'v3'],
          failedVideos: [
            {
              videoId: 'v2',
              title: 'V2',
              reason: 'Failed',
              retryable: true,
              failedAt: '',
            },
          ],
        },
      ];

      const merged = mergeCategorizationResults(results);

      expect(merged.failedVideoIds).toHaveLength(3);
      expect(merged.failedVideoIds).toContain('v1');
      expect(merged.failedVideoIds).toContain('v2');
      expect(merged.failedVideoIds).toContain('v3');
    });

    it('should deduplicate failed videos by videoId', () => {
      const results: CategorizationResult[] = [
        {
          categories: [],
          failedVideoIds: ['v1'],
          failedVideos: [
            {
              videoId: 'v1',
              title: 'V1 First',
              reason: 'First failure',
              retryable: true,
              failedAt: '2024-01-01',
            },
          ],
        },
        {
          categories: [],
          failedVideoIds: ['v1'],
          failedVideos: [
            {
              videoId: 'v1',
              title: 'V1 Second',
              reason: 'Second failure',
              retryable: false,
              failedAt: '2024-01-02',
            },
          ],
        },
      ];

      const merged = mergeCategorizationResults(results);

      expect(merged.failedVideos).toHaveLength(1);
      expect(merged.failedVideos[0].title).toBe('V1 First'); // First occurrence kept
    });
  });

  describe('determineFailureReason', () => {
    it('should detect timeout errors', () => {
      expect(determineFailureReason(new Error('Request timed out'))).toBe(
        'timeout',
      );
      expect(determineFailureReason(new Error('Connection timeout'))).toBe(
        'timeout',
      );
    });

    it('should detect rate limit errors', () => {
      expect(determineFailureReason(new Error('Rate limit exceeded'))).toBe(
        'rate_limit',
      );
      expect(
        determineFailureReason(new Error('Error 429: Too many requests')),
      ).toBe('rate_limit');
    });

    it('should detect parse errors', () => {
      expect(determineFailureReason(new Error('Failed to parse JSON'))).toBe(
        'parse_error',
      );
      expect(determineFailureReason(new Error('Invalid JSON response'))).toBe(
        'parse_error',
      );
    });

    it('should detect invalid response errors', () => {
      expect(determineFailureReason(new Error('Empty response'))).toBe(
        'invalid_response',
      );
      expect(determineFailureReason(new Error('Invalid content'))).toBe(
        'invalid_response',
      );
    });

    it('should detect API errors', () => {
      expect(determineFailureReason(new Error('API request failed'))).toBe(
        'llm_error',
      );
    });

    it('should return unknown for unrecognized errors', () => {
      expect(determineFailureReason(new Error('Something went wrong'))).toBe(
        'unknown',
      );
      expect(determineFailureReason(null)).toBe('unknown');
    });
  });

  describe('getUncategorizedVideos', () => {
    it('should return videos not in any category', () => {
      const result: CategorizationResult = {
        categories: [
          {
            id: 'cat1',
            name: 'Tech',
            videoIds: ['dQw4w9WgXcQ'],
            confidence: 0.9,
          },
        ],
        failedVideoIds: ['abc123xyz45', 'xyz789abc12'],
        failedVideos: [],
      };

      const uncategorized = getUncategorizedVideos(sampleVideos, result);

      expect(uncategorized).toHaveLength(2);
      expect(uncategorized.map((v) => v.videoId)).toContain('abc123xyz45');
      expect(uncategorized.map((v) => v.videoId)).toContain('xyz789abc12');
    });

    it('should return empty array when all videos are categorized', () => {
      const result: CategorizationResult = {
        categories: [
          {
            id: 'cat1',
            name: 'All',
            videoIds: ['dQw4w9WgXcQ', 'abc123xyz45', 'xyz789abc12'],
            confidence: 0.9,
          },
        ],
        failedVideoIds: [],
        failedVideos: [],
      };

      const uncategorized = getUncategorizedVideos(sampleVideos, result);

      expect(uncategorized).toHaveLength(0);
    });
  });

  describe('getRetryableFailedVideos', () => {
    it('should return only retryable failed videos', () => {
      const result: BatchAnalysisResult = {
        categories: [],
        failedVideoIds: ['dQw4w9WgXcQ', 'abc123xyz45'],
        failedVideos: [
          {
            videoId: 'dQw4w9WgXcQ',
            title: 'V1',
            reason: 'Timeout',
            retryable: true,
            failedAt: '',
          },
          {
            videoId: 'abc123xyz45',
            title: 'V2',
            reason: 'Not categorized',
            retryable: false,
            failedAt: '',
          },
        ],
        videosForManualReview: [],
        totalProcessed: 2,
        successCount: 0,
        failureCount: 2,
        completed: true,
      };

      const videoMap = new Map(sampleVideos.map((v) => [v.videoId, v]));
      const retryable = getRetryableFailedVideos(result, videoMap);

      expect(retryable).toHaveLength(1);
      expect(retryable[0].videoId).toBe('dQw4w9WgXcQ');
    });
  });

  describe('analyzeVideosWithFailureHandling', () => {
    it('should return empty result for empty videos array', async () => {
      const mockProvider: LLMProvider = {
        providerId: 'mock',
        providerName: 'Mock',
        supportsApiKey: () => true,
        categorizeVideos: jest.fn(),
      };

      const result = await analyzeVideosWithFailureHandling(
        [],
        mockProvider,
        'test-key',
      );

      expect(result.categories).toHaveLength(0);
      expect(result.failedVideoIds).toHaveLength(0);
      expect(result.totalProcessed).toBe(0);
      expect(result.completed).toBe(true);
    });

    it('should return successful result when provider succeeds', async () => {
      const mockResult: CategorizationResult = {
        categories: [
          {
            id: 'cat1',
            name: 'Tech',
            videoIds: ['dQw4w9WgXcQ', 'abc123xyz45'],
            confidence: 0.9,
          },
        ],
        failedVideoIds: ['xyz789abc12'],
        failedVideos: [
          {
            videoId: 'xyz789abc12',
            title: 'Cooking Recipe',
            reason: 'Not categorized',
            retryable: true,
            failedAt: '',
          },
        ],
      };

      const mockProvider: LLMProvider = {
        providerId: 'mock',
        providerName: 'Mock',
        supportsApiKey: () => true,
        categorizeVideos: jest.fn().mockResolvedValue(mockResult),
      };

      const result = await analyzeVideosWithFailureHandling(
        sampleVideos,
        mockProvider,
        'test-key',
      );

      expect(result.categories).toHaveLength(1);
      expect(result.failedVideoIds).toHaveLength(1);
      expect(result.totalProcessed).toBe(3);
      expect(result.successCount).toBe(2);
      expect(result.failureCount).toBe(1);
      expect(result.completed).toBe(true);
      expect(result.videosForManualReview).toHaveLength(1);
    });

    it('should mark all videos as failed when provider fails and continueOnFailure is true', async () => {
      const mockProvider: LLMProvider = {
        providerId: 'mock',
        providerName: 'Mock',
        supportsApiKey: () => true,
        categorizeVideos: jest.fn().mockRejectedValue(new Error('API timeout')),
      };

      const result = await analyzeVideosWithFailureHandling(
        sampleVideos,
        mockProvider,
        'test-key',
        { maxRetries: 0, continueOnFailure: true },
      );

      expect(result.categories).toHaveLength(0);
      expect(result.failedVideoIds).toHaveLength(3);
      expect(result.failedVideos).toHaveLength(3);
      expect(result.totalProcessed).toBe(3);
      expect(result.successCount).toBe(0);
      expect(result.failureCount).toBe(3);
      expect(result.completed).toBe(true);
      expect(result.videosForManualReview).toHaveLength(3);
    });

    it('should throw error when provider fails and continueOnFailure is false', async () => {
      const mockProvider: LLMProvider = {
        providerId: 'mock',
        providerName: 'Mock',
        supportsApiKey: () => true,
        categorizeVideos: jest.fn().mockRejectedValue(new Error('API error')),
      };

      await expect(
        analyzeVideosWithFailureHandling(
          sampleVideos,
          mockProvider,
          'test-key',
          { maxRetries: 0, continueOnFailure: false },
        ),
      ).rejects.toThrow('API error');
    });

    it('should retry on failure before giving up', async () => {
      const mockCategorize = jest
        .fn()
        .mockRejectedValueOnce(new Error('First failure'))
        .mockRejectedValueOnce(new Error('Second failure'))
        .mockResolvedValueOnce({
          categories: [
            {
              id: 'cat1',
              name: 'Tech',
              videoIds: ['dQw4w9WgXcQ'],
              confidence: 0.9,
            },
          ],
          failedVideoIds: ['abc123xyz45', 'xyz789abc12'],
          failedVideos: [],
        });

      const mockProvider: LLMProvider = {
        providerId: 'mock',
        providerName: 'Mock',
        supportsApiKey: () => true,
        categorizeVideos: mockCategorize,
      };

      const result = await analyzeVideosWithFailureHandling(
        sampleVideos,
        mockProvider,
        'test-key',
        { maxRetries: 2, retryDelayMs: 10 },
      );

      expect(mockCategorize).toHaveBeenCalledTimes(3);
      expect(result.categories).toHaveLength(1);
      expect(result.completed).toBe(true);
    });
  });
});
