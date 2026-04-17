/**
 * Property-based tests for PlaylistCard component
 * Feature: youtube-playlist-organizer
 *
 * These tests verify universal properties that should hold for all valid inputs.
 */

import { render, screen } from '@testing-library/react';
import { describe, it, vi } from 'vitest';
import * as fc from 'fast-check';
import { PlaylistCard } from './PlaylistCard';
import { playlistArbitrary } from '@/test/arbitraries';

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

describe('PlaylistCard Property Tests', () => {
  /**
   * Property 2: Rendering Completeness
   * **Validates: Requirements 2.2**
   *
   * For any playlist data, the rendered UI component SHALL include all required
   * display fields (thumbnail, title, video count, timestamp).
   */
  it('Property 2: Rendering Completeness - all required fields are present', () => {
    fc.assert(
      fc.property(playlistArbitrary, (playlist) => {
        const { container, unmount } = render(
          <PlaylistCard playlist={playlist} />,
        );

        try {
          // Verify title is rendered (use a flexible matcher to handle whitespace)
          const titleElements = screen.getAllByText((_content, element) => {
            // Check if this is the h3 element with the title
            return (
              element?.tagName === 'H3' &&
              element?.textContent?.trim() === playlist.title.trim()
            );
          });
          if (titleElements.length === 0) {
            throw new Error(
              `Title "${playlist.title}" not found in rendered output`,
            );
          }

          // Verify video count is rendered
          const expectedCountText =
            playlist.videoCount === 1
              ? '1 video'
              : `${playlist.videoCount} videos`;
          const countElements = screen.getAllByText(expectedCountText);
          if (countElements.length === 0) {
            throw new Error(
              `Video count "${expectedCountText}" not found in rendered output`,
            );
          }

          // Verify thumbnail is rendered (either image or placeholder)
          if (playlist.thumbnailUrl && playlist.thumbnailUrl.trim() !== '') {
            // Find img element and verify it has the correct src
            const imgElements = container.querySelectorAll('img');
            const thumbnailElement = Array.from(imgElements).find(
              (img) => img.getAttribute('src') === playlist.thumbnailUrl,
            );
            if (!thumbnailElement) {
              throw new Error(
                `Thumbnail with src "${playlist.thumbnailUrl}" not found in rendered output`,
              );
            }
            // Verify it has an alt attribute containing "thumbnail"
            const altText = thumbnailElement.getAttribute('alt');
            if (!altText || !altText.includes('thumbnail')) {
              throw new Error(
                `Thumbnail image missing proper alt text (expected to contain "thumbnail", got "${altText}")`,
              );
            }
          } else {
            // When no thumbnail URL, should render placeholder (no img element with alt containing "thumbnail")
            const imgElements = container.querySelectorAll('img');
            const thumbnailImg = Array.from(imgElements).find((img) =>
              img.getAttribute('alt')?.includes('thumbnail'),
            );
            if (thumbnailImg) {
              throw new Error(
                `Expected no thumbnail image for empty thumbnailUrl, but found one`,
              );
            }
          }

          // Verify timestamp is rendered (should contain "Updated")
          const timestampRegex = /updated/i;
          const timestampElement = container.querySelector(
            'p.text-xs.text-muted-foreground',
          );
          if (!timestampElement) {
            throw new Error('Timestamp element not found in rendered output');
          }
          if (!timestampRegex.test(timestampElement.textContent || '')) {
            throw new Error(
              `Timestamp text does not contain "Updated": "${timestampElement.textContent}"`,
            );
          }

          // All required fields are present
          return true;
        } finally {
          // Clean up after each test to prevent DOM pollution
          unmount();
        }
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 3: Watch Later Distinction
   * **Validates: Requirements 2.3**
   *
   * For any playlist with isWatchLater=true, the rendering SHALL apply distinctive
   * visual treatment (amber border styling and Watch Later badge).
   */
  it('Property 3: Watch Later Distinction - Watch Later playlists have distinctive styling', () => {
    fc.assert(
      fc.property(playlistArbitrary, (playlist) => {
        const { container, unmount } = render(
          <PlaylistCard playlist={playlist} />,
        );

        try {
          const card = container.firstChild as HTMLElement;

          if (playlist.isWatchLater) {
            // Watch Later playlist MUST have distinctive styling

            // 1. Check for amber border styling
            const hasAmberBorder = card.className.includes('border-amber');
            if (!hasAmberBorder) {
              throw new Error(
                `Watch Later playlist "${playlist.title}" missing amber border styling. ` +
                  `Classes: ${card.className}`,
              );
            }

            // 2. Check for Watch Later badge
            const watchLaterBadge = screen.queryByText('Watch Later');
            if (!watchLaterBadge) {
              throw new Error(
                `Watch Later playlist "${playlist.title}" missing "Watch Later" badge`,
              );
            }

            // 3. Verify badge has amber background
            const badgeElement = watchLaterBadge.closest('.bg-amber-500');
            if (!badgeElement) {
              throw new Error(
                `Watch Later badge for playlist "${playlist.title}" missing amber background styling`,
              );
            }
          } else {
            // Regular playlist MUST NOT have Watch Later badge
            const watchLaterBadge = screen.queryByText('Watch Later');
            if (watchLaterBadge) {
              throw new Error(
                `Regular playlist "${playlist.title}" incorrectly displays "Watch Later" badge`,
              );
            }
          }

          return true;
        } finally {
          // Clean up after each test to prevent DOM pollution
          unmount();
        }
      }),
      { numRuns: 100 },
    );
  });
});
