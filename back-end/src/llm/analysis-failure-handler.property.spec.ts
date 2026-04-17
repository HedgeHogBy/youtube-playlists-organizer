// Analysis Failure Handler Property Tests
// **Feature: youtube-playlist-organizer, Property 11: Analysis Failure Resilience**
// **Validates: Requirements 5.6**

import * as fc from 'fast-check';
import {
  analyzeVideosWithFailureHandling,
  mergeCategorizationResults,
} from './analysis-failure-handler';
import type { CategorizationResult, LLMProvider } from '../types';
import { videoMetadataArbitrary } from '../test/arbitraries';

describe('Analysis Failure Handler - Property Tests', () => {
  describe('Property 11: Analysis Failure Resilience', () => {
    it('should mark failed videos for manual review and continue processing remaining videos', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(videoMetadataArbitrary, { minLength: 2, maxLength: 20 }),
          fc.array(fc.nat(), { minLength: 1, maxLength: 10 }), // Indices of videos to fail
          async (videosRaw, failureIndicesRaw) => {
            // Ensure unique video IDs by deduplicating and assigning unique IDs
            const videos = videosRaw.map((v, idx) => ({
              ...v,
              videoId: `video_${idx}_${v.videoId.replace(/[^a-zA-Z0-9_-]/g, '_')}`,
            }));

            // Normalize failure indices to be within bounds and unique
            const failureIndices = Array.from(
              new Set(failureIndicesRaw.map((idx) => idx % videos.length)),
            );

            const failedVideoIds = failureIndices.map(
              (idx) => videos[idx].videoId,
            );
            const successfulVideoIds = videos
              .filter((_, idx) => !failureIndices.includes(idx))
              .map((v) => v.videoId);

            // Create mock provider that simulates partial failures
            const mockResult: CategorizationResult = {
              categories:
                successfulVideoIds.length > 0
                  ? [
                      {
                        id: 'cat1',
                        name: 'Test Category',
                        videoIds: successfulVideoIds,
                        confidence: 0.9,
                      },
                    ]
                  : [],
              failedVideoIds,
              failedVideos: failedVideoIds.map((videoId) => {
                const video = videos.find((v) => v.videoId === videoId)!;
                return {
                  videoId,
                  title: video.title,
                  reason: 'LLM analysis failed',
                  retryable: true,
                  failedAt: new Date().toISOString(),
                };
              }),
            };

            const mockProvider: LLMProvider = {
              providerId: 'mock',
              providerName: 'Mock',
              supportsApiKey: () => true,
              categorizeVideos: jest.fn().mockResolvedValue(mockResult),
            };

            // Execute analysis with failure handling
            const result = await analyzeVideosWithFailureHandling(
              videos,
              mockProvider,
              'test-key',
              { continueOnFailure: true },
            );

            // Property: Failed videos are marked for manual review
            expect(result.videosForManualReview.length).toBe(
              failedVideoIds.length,
            );

            // Property: All failed videos have corresponding manual review entries
            for (const failedId of failedVideoIds) {
              const manualReviewEntry = result.videosForManualReview.find(
                (mr) => mr.video.videoId === failedId,
              );
              expect(manualReviewEntry).toBeDefined();
              expect(manualReviewEntry?.status).toBe('pending');
              expect(manualReviewEntry?.failure).toBeDefined();
            }

            // Property: Processing continues (batch completes even with failures)
            expect(result.completed).toBe(true);
            expect(result.totalProcessed).toBe(videos.length);

            // Property: Success and failure counts are accurate
            expect(result.successCount).toBe(successfulVideoIds.length);
            expect(result.failureCount).toBe(failedVideoIds.length);
            expect(result.successCount + result.failureCount).toBe(
              videos.length,
            );

            // Property: Successful videos are categorized
            const categorizedIds = result.categories.flatMap((c) => c.videoIds);
            for (const successId of successfulVideoIds) {
              expect(categorizedIds).toContain(successId);
            }

            // Property: Failed videos are NOT in categories
            for (const failedId of failedVideoIds) {
              expect(categorizedIds).not.toContain(failedId);
            }
          },
        ),
        { numRuns: 100 },
      );
    }, 30000);

    it('should handle complete batch failure without throwing when continueOnFailure is true', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(videoMetadataArbitrary, { minLength: 1, maxLength: 10 }),
          async (videosRaw) => {
            // Ensure unique video IDs
            const videos = videosRaw.map((v, idx) => ({
              ...v,
              videoId: `video_${idx}_${v.videoId.replace(/[^a-zA-Z0-9_-]/g, '_')}`,
            }));
            // Mock provider that always fails
            const mockProvider: LLMProvider = {
              providerId: 'mock',
              providerName: 'Mock',
              supportsApiKey: () => true,
              categorizeVideos: jest
                .fn()
                .mockRejectedValue(new Error('Complete failure')),
            };

            // Execute with continueOnFailure = true
            const result = await analyzeVideosWithFailureHandling(
              videos,
              mockProvider,
              'test-key',
              { maxRetries: 0, continueOnFailure: true },
            );

            // Property: All videos marked as failed
            expect(result.failureCount).toBe(videos.length);
            expect(result.successCount).toBe(0);

            // Property: All videos have manual review entries
            expect(result.videosForManualReview.length).toBe(videos.length);

            // Property: Batch still completes (doesn't throw)
            expect(result.completed).toBe(true);

            // Property: No categories created
            expect(result.categories.length).toBe(0);

            // Property: All video IDs are in failed list
            for (const video of videos) {
              expect(result.failedVideoIds).toContain(video.videoId);
            }
          },
        ),
        { numRuns: 100 },
      );
    }, 30000);

    it('should preserve video metadata in manual review entries', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(videoMetadataArbitrary, { minLength: 1, maxLength: 10 }),
          async (videosRaw) => {
            // Ensure unique video IDs
            const videos = videosRaw.map((v, idx) => ({
              ...v,
              videoId: `video_${idx}_${v.videoId.replace(/[^a-zA-Z0-9_-]/g, '_')}`,
            }));

            // All videos fail
            const mockResult: CategorizationResult = {
              categories: [],
              failedVideoIds: videos.map((v) => v.videoId),
              failedVideos: videos.map((v) => ({
                videoId: v.videoId,
                title: v.title,
                reason: 'Test failure',
                retryable: true,
                failedAt: new Date().toISOString(),
              })),
            };

            const mockProvider: LLMProvider = {
              providerId: 'mock',
              providerName: 'Mock',
              supportsApiKey: () => true,
              categorizeVideos: jest.fn().mockResolvedValue(mockResult),
            };

            const result = await analyzeVideosWithFailureHandling(
              videos,
              mockProvider,
              'test-key',
            );

            // Property: Manual review entries preserve original video metadata
            for (const video of videos) {
              const manualReviewEntry = result.videosForManualReview.find(
                (mr) => mr.video.videoId === video.videoId,
              );
              expect(manualReviewEntry).toBeDefined();
              expect(manualReviewEntry?.video.videoId).toBe(video.videoId);
              expect(manualReviewEntry?.video.title).toBe(video.title);
              expect(manualReviewEntry?.video.description).toBe(
                video.description,
              );
              expect(manualReviewEntry?.video.tags).toEqual(video.tags);
              expect(manualReviewEntry?.video.channelName).toBe(
                video.channelName,
              );
            }
          },
        ),
        { numRuns: 100 },
      );
    }, 30000);
  });

  describe('Property: Merge Categorization Results Preserves Data', () => {
    it('should preserve all categories and failures when merging results', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.record({
              categories: fc.array(
                fc.record({
                  id: fc.uuid(),
                  name: fc.string({ minLength: 1, maxLength: 50 }),
                  videoIds: fc.array(
                    fc.string({ minLength: 11, maxLength: 11 }),
                    {
                      minLength: 1,
                      maxLength: 10,
                    },
                  ),
                  confidence: fc.float({ min: 0, max: 1, noNaN: true }),
                }),
                { maxLength: 5 },
              ),
              failedVideoIds: fc.array(
                fc.string({ minLength: 11, maxLength: 11 }),
                {
                  maxLength: 5,
                },
              ),
              failedVideos: fc.array(
                fc.record({
                  videoId: fc.string({ minLength: 11, maxLength: 11 }),
                  title: fc.string({ minLength: 1, maxLength: 100 }),
                  reason: fc.string({ minLength: 1, maxLength: 100 }),
                  retryable: fc.boolean(),
                  failedAt: fc
                    .integer({ min: 1577836800000, max: 1924905600000 })
                    .map((ts) => new Date(ts).toISOString()),
                }),
                { maxLength: 5 },
              ),
            }),
            { minLength: 1, maxLength: 5 },
          ),
          (results) => {
            const merged = mergeCategorizationResults(results);

            // Property: Total categories equals sum of all input categories
            const totalInputCategories = results.reduce(
              (sum, r) => sum + r.categories.length,
              0,
            );
            expect(merged.categories.length).toBe(totalInputCategories);

            // Property: All input categories are present in merged result
            for (const result of results) {
              for (const category of result.categories) {
                const found = merged.categories.find(
                  (c) => c.id === category.id,
                );
                expect(found).toBeDefined();
                expect(found?.name).toBe(category.name);
                expect(found?.videoIds).toEqual(category.videoIds);
              }
            }

            // Property: Failed video IDs are deduplicated
            const allFailedIds = results.flatMap((r) => r.failedVideoIds);
            const uniqueFailedIds = Array.from(new Set(allFailedIds));
            expect(merged.failedVideoIds.length).toBe(uniqueFailedIds.length);

            // Property: All unique failed IDs are present
            for (const failedId of uniqueFailedIds) {
              expect(merged.failedVideoIds).toContain(failedId);
            }

            // Property: Failed videos are deduplicated by videoId
            const allFailedVideos = results.flatMap((r) => r.failedVideos);
            const seenIds = new Set<string>();
            const expectedUniqueCount = allFailedVideos.filter((fv) => {
              if (seenIds.has(fv.videoId)) return false;
              seenIds.add(fv.videoId);
              return true;
            }).length;
            expect(merged.failedVideos.length).toBe(expectedUniqueCount);
          },
        ),
        { numRuns: 100 },
      );
    });
  });
});
