import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { CategoryList } from './CategoryList';
import type { CategorySuggestion, Video } from '@/lib/types';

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

const createMockCategory = (
  overrides: Partial<CategorySuggestion> = {},
): CategorySuggestion => ({
  id: 'cat-1',
  name: 'Test Category',
  videoIds: ['vid-1', 'vid-2', 'vid-3'],
  confidence: 0.85,
  ...overrides,
});

const createMockVideo = (overrides: Partial<Video> = {}): Video => ({
  id: 'vid-1',
  playlistItemId: 'pli-1',
  title: 'Test Video',
  description: 'A test video description',
  tags: ['test', 'video'],
  categoryId: '22',
  thumbnailUrl: 'https://example.com/thumbnail.jpg',
  duration: 'PT10M30S',
  channelName: 'Test Channel',
  channelCategory: 'Entertainment',
  publishedAt: new Date().toISOString(),
  ...overrides,
});

const createMockVideos = (ids: string[]): Video[] => {
  return ids.map((id, i) =>
    createMockVideo({
      id,
      title: `Video ${i + 1}`,
      thumbnailUrl: `https://example.com/thumb-${id}.jpg`,
    }),
  );
};

describe('CategoryList', () => {
  describe('rendering', () => {
    it('renders all categories', () => {
      const categories = [
        createMockCategory({ id: 'cat-1', name: 'Music' }),
        createMockCategory({ id: 'cat-2', name: 'Gaming' }),
        createMockCategory({ id: 'cat-3', name: 'Tech' }),
      ];
      const videos = createMockVideos(['vid-1', 'vid-2', 'vid-3']);

      render(<CategoryList categories={categories} videos={videos} />);

      expect(screen.getByText('Music')).toBeInTheDocument();
      expect(screen.getByText('Gaming')).toBeInTheDocument();
      expect(screen.getByText('Tech')).toBeInTheDocument();
    });

    it('renders header with category count', () => {
      const categories = [
        createMockCategory({ id: 'cat-1' }),
        createMockCategory({ id: 'cat-2' }),
      ];
      const videos = createMockVideos(['vid-1', 'vid-2', 'vid-3']);

      render(<CategoryList categories={categories} videos={videos} />);

      expect(screen.getByText('Suggested Categories (2)')).toBeInTheDocument();
    });

    it('renders header with total video count', () => {
      const categories = [
        createMockCategory({ id: 'cat-1', videoIds: ['vid-1', 'vid-2'] }),
        createMockCategory({ id: 'cat-2', videoIds: ['vid-3', 'vid-4'] }),
      ];
      const videos = createMockVideos(['vid-1', 'vid-2', 'vid-3', 'vid-4']);

      render(<CategoryList categories={categories} videos={videos} />);

      expect(screen.getByText('4 videos categorized')).toBeInTheDocument();
    });

    it('counts unique videos across categories', () => {
      // Same video in multiple categories should only be counted once
      const categories = [
        createMockCategory({ id: 'cat-1', videoIds: ['vid-1', 'vid-2'] }),
        createMockCategory({ id: 'cat-2', videoIds: ['vid-2', 'vid-3'] }), // vid-2 is shared
      ];
      const videos = createMockVideos(['vid-1', 'vid-2', 'vid-3']);

      render(<CategoryList categories={categories} videos={videos} />);

      expect(screen.getByText('3 videos categorized')).toBeInTheDocument();
    });

    it('renders singular video text for 1 video', () => {
      const categories = [
        createMockCategory({ id: 'cat-1', videoIds: ['vid-1'] }),
      ];
      const videos = createMockVideos(['vid-1']);

      render(<CategoryList categories={categories} videos={videos} />);

      expect(screen.getByText('1 video categorized')).toBeInTheDocument();
    });
  });

  describe('empty state', () => {
    it('renders empty state when no categories', () => {
      render(<CategoryList categories={[]} videos={[]} />);

      expect(screen.getByText('No categories yet')).toBeInTheDocument();
      expect(screen.getByText(/Run the AI analysis/)).toBeInTheDocument();
    });

    it('shows zero counts in header for empty state', () => {
      render(<CategoryList categories={[]} videos={[]} />);

      expect(screen.getByText('Suggested Categories (0)')).toBeInTheDocument();
      expect(screen.getByText('0 videos categorized')).toBeInTheDocument();
    });
  });

  describe('loading state', () => {
    it('renders skeleton cards when loading', () => {
      const { container } = render(
        <CategoryList
          categories={[]}
          videos={[]}
          isLoading
          skeletonCount={4}
        />,
      );

      // Should have skeleton elements
      const skeletons = container.querySelectorAll('[class*="animate-pulse"]');
      expect(skeletons.length).toBeGreaterThan(0);
    });

    it('renders specified number of skeleton cards', () => {
      render(
        <CategoryList
          categories={[]}
          videos={[]}
          isLoading
          skeletonCount={6}
        />,
      );

      // Check for loading aria-label
      expect(screen.getByRole('status')).toHaveAttribute(
        'aria-label',
        'Loading categories',
      );
    });

    it('shows skeleton header when loading', () => {
      const { container } = render(
        <CategoryList categories={[]} videos={[]} isLoading />,
      );

      // Header should have skeleton elements
      const headerSkeletons = container.querySelectorAll(
        '[class*="animate-pulse"]',
      );
      expect(headerSkeletons.length).toBeGreaterThan(0);
    });
  });

  describe('sorting', () => {
    it('sorts categories with matching playlists first', () => {
      const categories = [
        createMockCategory({
          id: 'cat-1',
          name: 'No Match',
          videoIds: ['vid-1', 'vid-2', 'vid-3', 'vid-4', 'vid-5'],
        }),
        createMockCategory({
          id: 'cat-2',
          name: 'Has Match',
          matchingPlaylistId: 'pl-123',
          videoIds: ['vid-6'],
        }),
      ];
      const videos = createMockVideos([
        'vid-1',
        'vid-2',
        'vid-3',
        'vid-4',
        'vid-5',
        'vid-6',
      ]);

      const { container } = render(
        <CategoryList categories={categories} videos={videos} />,
      );

      // Get all category cards in order
      const categoryNames = container.querySelectorAll('h3');
      expect(categoryNames[0].textContent).toBe('Has Match');
      expect(categoryNames[1].textContent).toBe('No Match');
    });

    it('sorts by video count (descending) when no matching playlist', () => {
      const categories = [
        createMockCategory({ id: 'cat-1', name: 'Small', videoIds: ['vid-1'] }),
        createMockCategory({
          id: 'cat-2',
          name: 'Large',
          videoIds: ['vid-2', 'vid-3', 'vid-4', 'vid-5'],
        }),
        createMockCategory({
          id: 'cat-3',
          name: 'Medium',
          videoIds: ['vid-6', 'vid-7'],
        }),
      ];
      const videos = createMockVideos([
        'vid-1',
        'vid-2',
        'vid-3',
        'vid-4',
        'vid-5',
        'vid-6',
        'vid-7',
      ]);

      const { container } = render(
        <CategoryList categories={categories} videos={videos} />,
      );

      const categoryNames = container.querySelectorAll('h3');
      expect(categoryNames[0].textContent).toBe('Large');
      expect(categoryNames[1].textContent).toBe('Medium');
      expect(categoryNames[2].textContent).toBe('Small');
    });
  });

  describe('selection', () => {
    it('passes selectedCategoryId to CategoryCard', () => {
      const categories = [
        createMockCategory({ id: 'cat-1', name: 'Category 1' }),
        createMockCategory({ id: 'cat-2', name: 'Category 2' }),
      ];
      const videos = createMockVideos(['vid-1', 'vid-2', 'vid-3']);

      const { container } = render(
        <CategoryList
          categories={categories}
          videos={videos}
          selectedCategoryId="cat-1"
        />,
      );

      // First category should have selection styling
      const cards = container.querySelectorAll('[role="button"]');
      expect(cards[0]).toHaveAttribute('aria-pressed', 'true');
      expect(cards[1]).toHaveAttribute('aria-pressed', 'false');
    });

    it('calls onSelectCategory when a category is clicked', () => {
      const categories = [
        createMockCategory({ id: 'cat-1', name: 'Category 1' }),
      ];
      const videos = createMockVideos(['vid-1', 'vid-2', 'vid-3']);
      const onSelectCategory = vi.fn();

      render(
        <CategoryList
          categories={categories}
          videos={videos}
          onSelectCategory={onSelectCategory}
        />,
      );

      fireEvent.click(screen.getByRole('button'));
      expect(onSelectCategory).toHaveBeenCalledWith(categories[0]);
    });
  });

  describe('video resolution', () => {
    it('resolves video IDs to Video objects for each category', () => {
      const categories = [
        createMockCategory({
          id: 'cat-1',
          name: 'Category 1',
          videoIds: ['vid-1', 'vid-2'],
        }),
      ];
      const videos = [
        createMockVideo({ id: 'vid-1', title: 'First Video' }),
        createMockVideo({ id: 'vid-2', title: 'Second Video' }),
      ];

      render(<CategoryList categories={categories} videos={videos} />);

      // Both video thumbnails should be rendered
      expect(screen.getByAltText('First Video thumbnail')).toBeInTheDocument();
      expect(screen.getByAltText('Second Video thumbnail')).toBeInTheDocument();
    });

    it('handles missing videos gracefully', () => {
      const categories = [
        createMockCategory({ id: 'cat-1', videoIds: ['vid-1', 'vid-missing'] }),
      ];
      const videos = [
        createMockVideo({ id: 'vid-1', title: 'Existing Video' }),
      ];

      // Should not throw
      expect(() => {
        render(<CategoryList categories={categories} videos={videos} />);
      }).not.toThrow();

      // Should render the existing video
      expect(
        screen.getByAltText('Existing Video thumbnail'),
      ).toBeInTheDocument();
    });
  });

  describe('accessibility', () => {
    it('has list role on category container', () => {
      const categories = [createMockCategory()];
      const videos = createMockVideos(['vid-1', 'vid-2', 'vid-3']);

      render(<CategoryList categories={categories} videos={videos} />);

      expect(screen.getByRole('list')).toHaveAttribute(
        'aria-label',
        'Category list',
      );
    });

    it('has status role when loading', () => {
      render(<CategoryList categories={[]} videos={[]} isLoading />);

      expect(screen.getByRole('status')).toBeInTheDocument();
    });
  });

  describe('custom className', () => {
    it('applies custom className to container', () => {
      const categories = [createMockCategory()];
      const videos = createMockVideos(['vid-1', 'vid-2', 'vid-3']);

      const { container } = render(
        <CategoryList
          categories={categories}
          videos={videos}
          className="custom-class"
        />,
      );

      expect(container.firstChild).toHaveClass('custom-class');
    });
  });
});
