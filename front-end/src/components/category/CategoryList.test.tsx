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
    it('renders empty state when no categories with default and custom classes', () => {
      const { container } = render(
        <CategoryList
          categories={[]}
          videos={[]}
          className="empty-custom-class"
        />,
      );

      expect(container.firstElementChild).toHaveClass(
        'space-y-4',
        'empty-custom-class',
      );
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
    it('renders specified number of skeleton cards without duplicate key warnings and applies classes', () => {
      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});
      const { container } = render(
        <CategoryList
          categories={[]}
          videos={[]}
          isLoading
          skeletonCount={4}
          className="loading-custom-class"
        />,
      );

      expect(container.firstElementChild).toHaveClass(
        'space-y-4',
        'loading-custom-class',
      );
      const statusContainer = screen.getByRole('status');
      expect(statusContainer).toHaveAttribute(
        'aria-label',
        'Loading categories',
      );
      expect(statusContainer.children).toHaveLength(4);
      expect(consoleErrorSpy).not.toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });

    it('shows skeleton header instead of text header when loading', () => {
      const { container } = render(
        <CategoryList categories={[]} videos={[]} isLoading />,
      );

      expect(
        screen.queryByText(/Suggested Categories/),
      ).not.toBeInTheDocument();
      expect(screen.queryByText(/categorized/)).not.toBeInTheDocument();
      expect(container.querySelector('.h-6.w-48')).toBeInTheDocument();
      expect(container.querySelector('.h-5.w-32')).toBeInTheDocument();
    });
  });

  describe('sorting', () => {
    it('sorts categories with matching playlists first, then by video count descending', () => {
      const categories = [
        createMockCategory({
          id: 'cat-1',
          name: 'No Match Large',
          videoIds: ['vid-1', 'vid-2', 'vid-3', 'vid-4', 'vid-5'],
        }),
        createMockCategory({
          id: 'cat-2',
          name: 'Has Match Small',
          matchingPlaylistId: 'pl-1',
          videoIds: ['vid-6'],
        }),
        createMockCategory({
          id: 'cat-3',
          name: 'No Match Small',
          videoIds: ['vid-7', 'vid-8'],
        }),
        createMockCategory({
          id: 'cat-4',
          name: 'Has Match Large',
          matchingPlaylistId: 'pl-2',
          videoIds: ['vid-9', 'vid-10', 'vid-11'],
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
        'vid-8',
        'vid-9',
        'vid-10',
        'vid-11',
      ]);

      const { container } = render(
        <CategoryList categories={categories} videos={videos} />,
      );

      // Get all category cards in order
      const categoryNames = Array.from(container.querySelectorAll('h3')).map(
        (el) => el.textContent,
      );
      expect(categoryNames).toEqual([
        'Has Match Large',
        'Has Match Small',
        'No Match Large',
        'No Match Small',
      ]);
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

    it('updates sorted categories and total video count when categories prop changes', () => {
      const initialCategories = [
        createMockCategory({
          id: 'cat-1',
          name: 'Initial Category',
          videoIds: ['vid-1'],
        }),
      ];
      const videos = createMockVideos(['vid-1', 'vid-2', 'vid-3']);

      const { rerender } = render(
        <CategoryList categories={initialCategories} videos={videos} />,
      );

      expect(screen.getByText('Suggested Categories (1)')).toBeInTheDocument();
      expect(screen.getByText('1 video categorized')).toBeInTheDocument();
      expect(screen.getByText('Initial Category')).toBeInTheDocument();

      const updatedCategories = [
        createMockCategory({
          id: 'cat-1',
          name: 'Initial Category',
          videoIds: ['vid-1'],
        }),
        createMockCategory({
          id: 'cat-2',
          name: 'New Category',
          videoIds: ['vid-2', 'vid-3'],
        }),
      ];

      rerender(<CategoryList categories={updatedCategories} videos={videos} />);

      expect(screen.getByText('Suggested Categories (2)')).toBeInTheDocument();
      expect(screen.getByText('3 videos categorized')).toBeInTheDocument();
      expect(screen.getByText('New Category')).toBeInTheDocument();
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
    it('resolves video IDs to Video objects for each category and updates when videos prop changes', () => {
      const categories = [
        createMockCategory({
          id: 'cat-1',
          name: 'Category 1',
          videoIds: ['vid-1', 'vid-2'],
        }),
      ];
      const initialVideos = [
        createMockVideo({ id: 'vid-1', title: 'First Video' }),
      ];

      const { rerender } = render(
        <CategoryList categories={categories} videos={initialVideos} />,
      );

      expect(screen.getByAltText('First Video thumbnail')).toBeInTheDocument();
      expect(
        screen.queryByAltText('Second Video thumbnail'),
      ).not.toBeInTheDocument();

      const updatedVideos = [
        createMockVideo({ id: 'vid-1', title: 'First Video Updated' }),
        createMockVideo({ id: 'vid-2', title: 'Second Video' }),
      ];

      rerender(<CategoryList categories={categories} videos={updatedVideos} />);

      expect(
        screen.getByAltText('First Video Updated thumbnail'),
      ).toBeInTheDocument();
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
    it('applies default space-y-4 and custom className to container', () => {
      const categories = [createMockCategory()];
      const videos = createMockVideos(['vid-1', 'vid-2', 'vid-3']);

      const { container } = render(
        <CategoryList
          categories={categories}
          videos={videos}
          className="custom-class"
        />,
      );

      expect(container.firstChild).toHaveClass('space-y-4', 'custom-class');
    });
  });
});
