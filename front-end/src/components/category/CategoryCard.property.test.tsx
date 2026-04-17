/**
 * Property-based tests for CategoryCard component
 *
 * **Feature: youtube-playlist-organizer, Property 13: Category Video Assignment Display**
 * **Validates: Requirements 6.1**
 *
 * Property 13: Category Video Assignment Display
 * *For any* CategorySuggestion, the UI SHALL display all videoIds assigned to that category.
 */

import { render, within } from '@testing-library/react';
import { describe, it, vi, afterEach } from 'vitest';
import * as fc from 'fast-check';
import { CategoryCard } from './CategoryCard';
import { categorySuggestionArbitrary } from '@/test/arbitraries';
import type { CategorySuggestion, Video } from '@/lib/types';
import { cleanup } from '@testing-library/react';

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

// Helper to create videos from category videoIds
function createVideosForCategory(category: CategorySuggestion): Video[] {
  return category.videoIds.map((videoId, index) => ({
    id: videoId,
    playlistItemId: `pli-${index}`,
    title: `Video ${index + 1}`,
    description: 'Test description',
    tags: [],
    categoryId: '22',
    thumbnailUrl: `https://example.com/thumb-${index}.jpg`,
    duration: 'PT10M30S',
    channelName: 'Test Channel',
    channelCategory: 'Entertainment',
    publishedAt: new Date().toISOString(),
  }));
}

describe('CategoryCard Property Tests', () => {
  // Ensure cleanup after each test
  afterEach(() => {
    cleanup();
  });

  /**
   * Property 13: Category Video Assignment Display
   *
   * For any CategorySuggestion, the UI SHALL display all videoIds assigned to that category.
   *
   * This property verifies that:
   * 1. The video count displayed matches the number of videos in the category
   * 2. The aria-label correctly reflects the video count
   * 3. All provided videos are represented in the UI (via thumbnails or count overlay)
   *
   * **Validates: Requirements 6.1**
   */
  it('Property 13: displays correct video count for any category', () => {
    fc.assert(
      fc.property(
        categorySuggestionArbitrary,
        (category: CategorySuggestion) => {
          // Clean up before each iteration
          cleanup();

          const videos = createVideosForCategory(category);

          const { container, unmount } = render(
            <CategoryCard category={category} videos={videos} />,
          );

          // Property: The displayed video count must match the actual number of videos
          const videoCount = videos.length;
          const expectedCountText =
            videoCount === 1 ? '1 video' : `${videoCount} videos`;

          // Check the video count is displayed in the overlay (within this specific container)
          const countElements =
            within(container).queryAllByText(expectedCountText);
          const hasCorrectCount = countElements.length > 0;

          // Check the aria-label contains the correct count
          const button = within(container).getByRole('button');
          const ariaLabel = button.getAttribute('aria-label');
          const hasCorrectAriaLabel = ariaLabel?.includes(
            `${videoCount} video`,
          );

          // Clean up after iteration
          unmount();

          return hasCorrectCount && hasCorrectAriaLabel;
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * Property 13 (continued): Video thumbnails are displayed for assigned videos
   *
   * For any category with videos, the UI SHALL display thumbnails for up to 4 videos,
   * and show a count overlay for remaining videos.
   *
   * **Validates: Requirements 6.1**
   */
  it('Property 13: displays thumbnails for assigned videos (up to 4)', () => {
    fc.assert(
      fc.property(
        categorySuggestionArbitrary.filter((cat) => cat.videoIds.length > 0),
        (category: CategorySuggestion) => {
          // Clean up before each iteration
          cleanup();

          const videos = createVideosForCategory(category);

          const { container, unmount } = render(
            <CategoryCard category={category} videos={videos} />,
          );

          // Property: Should display up to 4 video thumbnails
          const thumbnails = container.querySelectorAll('img');
          const expectedThumbnailCount = Math.min(videos.length, 4);
          const hasCorrectThumbnailCount =
            thumbnails.length === expectedThumbnailCount;

          // Property: If more than 4 videos, should show remaining count
          const remainingCount = videos.length - 4;
          let hasCorrectRemainingOverlay = true;

          if (remainingCount > 0) {
            const remainingText = within(container).queryByText(
              `+${remainingCount}`,
            );
            hasCorrectRemainingOverlay = remainingText !== null;
          }

          // Clean up after iteration
          unmount();

          return hasCorrectThumbnailCount && hasCorrectRemainingOverlay;
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * Property 13 (continued): Category name is always displayed
   *
   * For any CategorySuggestion, the category name SHALL be displayed in the UI.
   *
   * **Validates: Requirements 6.1**
   */
  it('Property 13: displays category name for any category', () => {
    fc.assert(
      fc.property(
        categorySuggestionArbitrary,
        (category: CategorySuggestion) => {
          // Clean up before each iteration
          cleanup();

          const videos = createVideosForCategory(category);

          const { container, unmount } = render(
            <CategoryCard category={category} videos={videos} />,
          );

          // Property: The category name must be displayed
          // Use a function matcher to handle whitespace normalization in the DOM
          // The DOM may trim or normalize whitespace, so we check if the trimmed name is present
          const h3Element = container.querySelector('h3');
          const displayedName = h3Element?.textContent?.trim() || '';
          const expectedName = category.name.trim();
          const hasCategoryName =
            displayedName === expectedName ||
            displayedName.includes(expectedName);

          // Clean up after iteration
          unmount();

          return hasCategoryName;
        },
      ),
      { numRuns: 100 },
    );
  });
});
