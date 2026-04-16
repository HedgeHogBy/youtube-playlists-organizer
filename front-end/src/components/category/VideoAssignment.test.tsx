// VideoAssignment component tests
// Requirements: 6.3, 6.4

import { render, screen, fireEvent } from '@testing-library/react';
import { VideoAssignment } from './VideoAssignment';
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

// Test data
const mockVideos: Video[] = [
  {
    id: 'video1',
    playlistItemId: 'item1',
    title: 'Introduction to React',
    description: 'Learn React basics',
    tags: ['react', 'javascript'],
    categoryId: 'cat1',
    thumbnailUrl: 'https://example.com/thumb1.jpg',
    duration: 'PT10M30S',
    channelName: 'Tech Channel',
    channelCategory: 'Education',
    publishedAt: '2024-01-01T00:00:00Z',
  },
  {
    id: 'video2',
    playlistItemId: 'item2',
    title: 'Advanced TypeScript',
    description: 'TypeScript deep dive',
    tags: ['typescript', 'javascript'],
    categoryId: 'cat1',
    thumbnailUrl: 'https://example.com/thumb2.jpg',
    duration: 'PT1H5M',
    channelName: 'Code Academy',
    channelCategory: 'Education',
    publishedAt: '2024-01-02T00:00:00Z',
  },
  {
    id: 'video3',
    playlistItemId: 'item3',
    title: 'Cooking Pasta',
    description: 'Italian recipes',
    tags: ['cooking', 'food'],
    categoryId: 'cat2',
    thumbnailUrl: 'https://example.com/thumb3.jpg',
    duration: 'PT15M',
    channelName: 'Food Network',
    channelCategory: 'Entertainment',
    publishedAt: '2024-01-03T00:00:00Z',
  },
];

const mockCategories: CategorySuggestion[] = [
  {
    id: 'cat1',
    name: 'Programming',
    videoIds: ['video1', 'video2'],
    confidence: 0.9,
  },
  {
    id: 'cat2',
    name: 'Cooking',
    videoIds: ['video3'],
    confidence: 0.85,
    matchingPlaylistId: 'existing-playlist-1',
  },
  {
    id: 'cat3',
    name: 'Empty Category',
    videoIds: [],
    confidence: 0.7,
  },
];

describe('VideoAssignment', () => {
  describe('rendering', () => {
    it('renders all categories', () => {
      render(
        <VideoAssignment
          categories={mockCategories}
          videos={mockVideos}
        />
      );

      expect(screen.getByText('Programming')).toBeInTheDocument();
      expect(screen.getByText('Cooking')).toBeInTheDocument();
      expect(screen.getByText('Empty Category')).toBeInTheDocument();
    });

    it('displays video count for each category', () => {
      render(
        <VideoAssignment
          categories={mockCategories}
          videos={mockVideos}
        />
      );

      expect(screen.getByText('2 videos')).toBeInTheDocument();
      expect(screen.getByText('1 video')).toBeInTheDocument();
      expect(screen.getByText('0 videos')).toBeInTheDocument();
    });

    it('shows total videos and categories in summary', () => {
      render(
        <VideoAssignment
          categories={mockCategories}
          videos={mockVideos}
        />
      );

      expect(screen.getByText('3 categories')).toBeInTheDocument();
      expect(screen.getByText('3 videos assigned')).toBeInTheDocument();
    });

    it('shows empty state when no categories', () => {
      render(
        <VideoAssignment
          categories={[]}
          videos={mockVideos}
        />
      );

      expect(screen.getByText('No categories yet')).toBeInTheDocument();
    });

    it('shows existing playlist badge for matching categories', () => {
      render(
        <VideoAssignment
          categories={mockCategories}
          videos={mockVideos}
        />
      );

      expect(screen.getByText('Existing Playlist')).toBeInTheDocument();
    });

    it('displays confidence percentage for each category', () => {
      render(
        <VideoAssignment
          categories={mockCategories}
          videos={mockVideos}
        />
      );

      expect(screen.getByText('90%')).toBeInTheDocument();
      expect(screen.getByText('85%')).toBeInTheDocument();
      expect(screen.getByText('70%')).toBeInTheDocument();
    });
  });

  describe('expand/collapse functionality', () => {
    it('expands first 3 categories by default', () => {
      render(
        <VideoAssignment
          categories={mockCategories}
          videos={mockVideos}
        />
      );

      // Videos from first category should be visible
      expect(screen.getByText('Introduction to React')).toBeInTheDocument();
      expect(screen.getByText('Advanced TypeScript')).toBeInTheDocument();
    });

    it('toggles category expansion on click', () => {
      render(
        <VideoAssignment
          categories={mockCategories}
          videos={mockVideos}
        />
      );

      // Click to collapse Programming category
      const programmingHeader = screen.getByRole('button', { name: /Programming/i });
      fireEvent.click(programmingHeader);

      // Videos should no longer be visible
      expect(screen.queryByText('Introduction to React')).not.toBeInTheDocument();
    });

    it('expands all categories when clicking Expand All', () => {
      render(
        <VideoAssignment
          categories={mockCategories}
          videos={mockVideos}
        />
      );

      const expandAllButton = screen.getByRole('button', { name: /Expand All/i });
      fireEvent.click(expandAllButton);

      // All categories should be expanded
      expect(screen.getByText('Introduction to React')).toBeInTheDocument();
      expect(screen.getByText('Cooking Pasta')).toBeInTheDocument();
    });

    it('collapses all categories when clicking Collapse All', () => {
      render(
        <VideoAssignment
          categories={mockCategories}
          videos={mockVideos}
        />
      );

      const collapseAllButton = screen.getByRole('button', { name: /Collapse All/i });
      fireEvent.click(collapseAllButton);

      // No videos should be visible
      expect(screen.queryByText('Introduction to React')).not.toBeInTheDocument();
      expect(screen.queryByText('Cooking Pasta')).not.toBeInTheDocument();
    });
  });

  describe('video removal (Requirement 6.4)', () => {
    it('calls onRemoveVideo when remove button is clicked', () => {
      const onRemoveVideo = vi.fn();
      
      render(
        <VideoAssignment
          categories={mockCategories}
          videos={mockVideos}
          onRemoveVideo={onRemoveVideo}
        />
      );

      // Find and click the remove button for the first video
      const removeButtons = screen.getAllByRole('button', { name: /Remove.*from category/i });
      fireEvent.click(removeButtons[0]);

      expect(onRemoveVideo).toHaveBeenCalledWith('video1', 'cat1');
    });
  });

  describe('drag and drop (Requirement 6.3)', () => {
    it('makes video cards draggable', () => {
      render(
        <VideoAssignment
          categories={mockCategories}
          videos={mockVideos}
        />
      );

      // Find video cards - they should have draggable attribute
      const videoCards = screen.getAllByRole('listitem');
      expect(videoCards[0]).toHaveAttribute('draggable', 'true');
    });

    it('calls onMoveVideo when video is dropped on different category', () => {
      const onMoveVideo = vi.fn();
      
      render(
        <VideoAssignment
          categories={mockCategories}
          videos={mockVideos}
          onMoveVideo={onMoveVideo}
        />
      );

      // Expand Cooking category to make it a drop target
      const expandAllButton = screen.getByRole('button', { name: /Expand All/i });
      fireEvent.click(expandAllButton);

      // Get the first video card (from Programming category)
      const videoCards = screen.getAllByRole('listitem');
      const firstVideoCard = videoCards[0];

      // Simulate drag start
      fireEvent.dragStart(firstVideoCard, {
        dataTransfer: {
          effectAllowed: 'move',
          setData: vi.fn(),
        },
      });

      // Find the Cooking category drop zone
      const cookingCategory = screen.getByText('Cooking').closest('div')?.parentElement;
      expect(cookingCategory).toBeTruthy();

      // Simulate drag over and drop
      fireEvent.dragOver(cookingCategory!, {
        preventDefault: vi.fn(),
        dataTransfer: { dropEffect: 'move' },
      });

      fireEvent.drop(cookingCategory!, {
        preventDefault: vi.fn(),
      });

      expect(onMoveVideo).toHaveBeenCalledWith('video1', 'cat1', 'cat2');
    });

    it('does not call onMoveVideo when dropping on same category', () => {
      const onMoveVideo = vi.fn();
      
      render(
        <VideoAssignment
          categories={mockCategories}
          videos={mockVideos}
          onMoveVideo={onMoveVideo}
        />
      );

      // Get the first video card
      const videoCards = screen.getAllByRole('listitem');
      const firstVideoCard = videoCards[0];

      // Simulate drag start
      fireEvent.dragStart(firstVideoCard, {
        dataTransfer: {
          effectAllowed: 'move',
          setData: vi.fn(),
        },
      });

      // Find the Programming category (same category)
      const programmingCategory = screen.getByText('Programming').closest('div')?.parentElement;

      // Simulate drop on same category
      fireEvent.drop(programmingCategory!, {
        preventDefault: vi.fn(),
      });

      expect(onMoveVideo).not.toHaveBeenCalled();
    });
  });

  describe('video display', () => {
    it('displays video thumbnails', () => {
      render(
        <VideoAssignment
          categories={mockCategories}
          videos={mockVideos}
        />
      );

      const thumbnails = screen.getAllByRole('img');
      expect(thumbnails.length).toBeGreaterThan(0);
    });

    it('displays video titles', () => {
      render(
        <VideoAssignment
          categories={mockCategories}
          videos={mockVideos}
        />
      );

      expect(screen.getByText('Introduction to React')).toBeInTheDocument();
      expect(screen.getByText('Advanced TypeScript')).toBeInTheDocument();
    });

    it('displays channel names', () => {
      render(
        <VideoAssignment
          categories={mockCategories}
          videos={mockVideos}
        />
      );

      expect(screen.getByText('Tech Channel')).toBeInTheDocument();
      expect(screen.getByText('Code Academy')).toBeInTheDocument();
    });

    it('formats and displays video duration', () => {
      render(
        <VideoAssignment
          categories={mockCategories}
          videos={mockVideos}
        />
      );

      // PT10M30S should be formatted as 10:30
      expect(screen.getByText('10:30')).toBeInTheDocument();
      // PT1H5M should be formatted as 1:05:00
      expect(screen.getByText('1:05:00')).toBeInTheDocument();
    });
  });

  describe('empty category handling', () => {
    it('shows drop zone message for empty categories', () => {
      render(
        <VideoAssignment
          categories={mockCategories}
          videos={mockVideos}
        />
      );

      // Empty Category is the 3rd category and is expanded by default
      // The drop zone message should be visible
      expect(screen.getByText('Drag videos here to assign')).toBeInTheDocument();
    });
  });
});
