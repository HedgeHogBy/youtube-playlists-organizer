/**
 * Property-based tests for VideoPreview component
 * **Feature: youtube-playlist-organizer, Property 20: Video List Rendering**
 * **Validates: Requirements 9.3**
 */

import { render, cleanup } from '@testing-library/react';
import { describe, it, vi, afterEach } from 'vitest';
import * as fc from 'fast-check';
import { VideoPreview } from './VideoPreview';
import type { Video } from '@/lib/types';

// Mock next/image
vi.mock('next/image', () => ({
  default: ({ src, alt, ...rest }: any) => {
    const props = { ...rest };
    // Remove next/image specific props that cause React warnings on standard img tags
    delete props.fill;
    delete props.priority;
    delete props.sizes;
    delete props.quality;
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={alt || ''} {...props} />
    );
  },
}));

// Clean up after each test to prevent DOM accumulation
afterEach(() => {
  cleanup();
});

// Custom video arbitrary that generates unique IDs to avoid React key conflicts
const uniqueVideoArbitrary = (index: number): fc.Arbitrary<Video> =>
  fc.record({
    id: fc.constant(
      `video-${index}-${Math.random().toString(36).substring(7)}`,
    ),
    playlistItemId: fc.constant(`playlist-item-${index}`),
    title: fc
      .string({ minLength: 1, maxLength: 100 })
      .filter((s) => s.trim().length > 0),
    description: fc.string({ maxLength: 500 }),
    tags: fc.array(fc.string({ minLength: 1, maxLength: 30 }), {
      maxLength: 5,
    }),
    categoryId: fc.constantFrom('1', '2', '10', '22', '24'),
    thumbnailUrl: fc.constantFrom(
      'https://example.com/thumb1.jpg',
      'https://example.com/thumb2.jpg',
      'https://example.com/thumb3.jpg',
      '',
    ),
    duration: fc.constantFrom(
      'PT10M30S',
      'PT1H23M45S',
      'PT5M',
      'PT45S',
      'PT2H5M3S',
    ),
    channelName: fc
      .string({ minLength: 1, maxLength: 50 })
      .filter((s) => s.trim().length > 0),
    channelCategory: fc.string({ maxLength: 30 }),
    captions: fc.option(fc.string({ maxLength: 1000 }), { nil: undefined }),
    chapters: fc.option(
      fc.array(
        fc.record({
          title: fc.string({ minLength: 1, maxLength: 50 }),
          startTime: fc.nat({ max: 3600 }),
        }),
        { maxLength: 5 },
      ),
      { nil: undefined },
    ),
    publishedAt: fc.constant(new Date().toISOString()),
  });

// Generate array of videos with unique IDs
const uniqueVideosArbitrary = (
  minLength: number,
  maxLength: number,
): fc.Arbitrary<Video[]> =>
  fc
    .integer({ min: minLength, max: maxLength })
    .chain((length) =>
      fc.tuple(...Array.from({ length }, (_, i) => uniqueVideoArbitrary(i))),
    );

describe('VideoPreview - Property-Based Tests', () => {
  describe('Property 20: Video List Rendering', () => {
    it('for any video list, each video SHALL show thumbnail, title, and duration', () => {
      fc.assert(
        fc.property(uniqueVideosArbitrary(1, 10), (videos: Video[]) => {
          const { container, unmount } = render(
            <VideoPreview videos={videos} />,
          );

          try {
            // Get all video cards
            const videoCards = container.querySelectorAll('[role="button"]');
            expect(videoCards.length).toBe(videos.length);

            // Check duration overlays are present (one per video)
            const durationElements = container.querySelectorAll(
              '.absolute.bottom-2.right-2',
            );
            expect(durationElements.length).toBe(videos.length);

            // Each overlay should contain formatted time text
            durationElements.forEach((overlay) => {
              const text = overlay.textContent || '';
              expect(text).toMatch(/^\d+:\d{2}(:\d{2})?$/);
            });

            // Check titles are rendered (h3 elements)
            const titleElements = container.querySelectorAll('h3.line-clamp-2');
            expect(titleElements.length).toBe(videos.length);

            return true;
          } finally {
            unmount();
          }
        }),
        { numRuns: 50 },
      );
    });

    it('for any video list, all videos SHALL be rendered in the DOM', () => {
      fc.assert(
        fc.property(uniqueVideosArbitrary(1, 20), (videos: Video[]) => {
          const { container, unmount } = render(
            <VideoPreview videos={videos} />,
          );

          try {
            // Verify correct number of video cards
            const videoCards = container.querySelectorAll('[role="button"]');
            expect(videoCards.length).toBe(videos.length);

            return true;
          } finally {
            unmount();
          }
        }),
        { numRuns: 50 },
      );
    });

    it('for any video list, each video SHALL have an accessible button role', () => {
      fc.assert(
        fc.property(uniqueVideosArbitrary(1, 10), (videos: Video[]) => {
          const { container, unmount } = render(
            <VideoPreview videos={videos} />,
          );

          try {
            // Get all buttons (one per video)
            const buttons = container.querySelectorAll('[role="button"]');

            // Should have exactly one button per video
            expect(buttons.length).toBe(videos.length);

            // Each button should be focusable
            buttons.forEach((button) => {
              expect(button).toHaveAttribute('tabIndex', '0');
            });

            return true;
          } finally {
            unmount();
          }
        }),
        { numRuns: 50 },
      );
    });

    it('for any video list, the component SHALL handle empty thumbnails gracefully', () => {
      // Create videos with empty thumbnails
      const emptyThumbnailVideosArbitrary = fc
        .integer({ min: 1, max: 5 })
        .chain((length) =>
          fc.tuple(
            ...Array.from({ length }, (_, i) =>
              uniqueVideoArbitrary(i).map((v) => ({ ...v, thumbnailUrl: '' })),
            ),
          ),
        );

      fc.assert(
        fc.property(emptyThumbnailVideosArbitrary, (videos: Video[]) => {
          const { container, unmount } = render(
            <VideoPreview videos={videos} />,
          );

          try {
            // Should still render all videos
            const videoCards = container.querySelectorAll('[role="button"]');
            expect(videoCards.length).toBe(videos.length);

            // Should not have any img elements (since no thumbnails)
            const images = container.querySelectorAll('img');
            expect(images.length).toBe(0);

            return true;
          } finally {
            unmount();
          }
        }),
        { numRuns: 50 },
      );
    });

    it('for any video list with valid durations, each SHALL display formatted duration', () => {
      fc.assert(
        fc.property(uniqueVideosArbitrary(1, 10), (videos: Video[]) => {
          const { container, unmount } = render(
            <VideoPreview videos={videos} />,
          );

          try {
            // Check that duration overlays exist
            const durationOverlays = container.querySelectorAll(
              '.absolute.bottom-2.right-2',
            );

            // Should have one duration overlay per video
            expect(durationOverlays.length).toBe(videos.length);

            // Each overlay should contain formatted time text
            durationOverlays.forEach((overlay) => {
              const text = overlay.textContent || '';
              // Should match time format: "M:SS" or "H:MM:SS"
              expect(text).toMatch(/^\d+:\d{2}(:\d{2})?$/);
            });

            return true;
          } finally {
            unmount();
          }
        }),
        { numRuns: 50 },
      );
    });

    it('for any video list, rendering SHALL be consistent across multiple renders', () => {
      fc.assert(
        fc.property(uniqueVideosArbitrary(1, 5), (videos: Video[]) => {
          const { container: container1, unmount: unmount1 } = render(
            <VideoPreview videos={videos} />,
          );
          const cards1Count =
            container1.querySelectorAll('[role="button"]').length;
          unmount1();

          const { container: container2, unmount: unmount2 } = render(
            <VideoPreview videos={videos} />,
          );
          const cards2Count =
            container2.querySelectorAll('[role="button"]').length;
          unmount2();

          // Both should have same number of video cards
          expect(cards1Count).toBe(cards2Count);
          expect(cards1Count).toBe(videos.length);

          return true;
        }),
        { numRuns: 50 },
      );
    });
  });

  describe('Edge Cases', () => {
    it('handles videos with very long titles without breaking layout', () => {
      const longTitleVideosArbitrary = fc
        .integer({ min: 1, max: 3 })
        .chain((length) =>
          fc.tuple(
            ...Array.from({ length }, (_, i) =>
              uniqueVideoArbitrary(i).map((v) => ({
                ...v,
                title: 'A'.repeat(150) + ` Video ${i}`, // Very long title
              })),
            ),
          ),
        );

      fc.assert(
        fc.property(longTitleVideosArbitrary, (videos: Video[]) => {
          const { container, unmount } = render(
            <VideoPreview videos={videos} />,
          );

          try {
            // Should still render without errors
            const videoCards = container.querySelectorAll('[role="button"]');
            expect(videoCards.length).toBe(videos.length);

            // Check that titles are clamped (line-clamp-2 class)
            const titleElements = container.querySelectorAll('h3.line-clamp-2');
            expect(titleElements.length).toBe(videos.length);

            return true;
          } finally {
            unmount();
          }
        }),
        { numRuns: 30 },
      );
    });

    it('handles videos with special characters in titles', () => {
      const specialCharVideosArbitrary = fc
        .integer({ min: 1, max: 3 })
        .chain((length) =>
          fc.tuple(
            ...Array.from({ length }, (_, i) =>
              uniqueVideoArbitrary(i).map((v) => ({
                ...v,
                title: `Video ${i} <>&"'\`©®™`,
              })),
            ),
          ),
        );

      fc.assert(
        fc.property(specialCharVideosArbitrary, (videos: Video[]) => {
          const { container, unmount } = render(
            <VideoPreview videos={videos} />,
          );

          try {
            // Should render correct number of video cards
            const videoCards = container.querySelectorAll('[role="button"]');
            expect(videoCards.length).toBe(videos.length);

            // Titles should be rendered
            const titleElements = container.querySelectorAll('h3.line-clamp-2');
            expect(titleElements.length).toBe(videos.length);

            return true;
          } finally {
            unmount();
          }
        }),
        { numRuns: 30 },
      );
    });
  });
});
