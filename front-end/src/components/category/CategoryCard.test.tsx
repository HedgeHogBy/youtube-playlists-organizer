import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { CategoryCard } from './CategoryCard';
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

const createMockVideos = (count: number): Video[] => {
  return Array.from({ length: count }, (_, i) =>
    createMockVideo({
      id: `vid-${i + 1}`,
      title: `Video ${i + 1}`,
      thumbnailUrl: `https://example.com/thumb-${i + 1}.jpg`,
    }),
  );
};

describe('CategoryCard', () => {
  describe('rendering', () => {
    it('renders category name', () => {
      const category = createMockCategory({ name: 'Music Videos' });
      const videos = createMockVideos(3);
      render(<CategoryCard category={category} videos={videos} />);
      expect(screen.getByText('Music Videos')).toBeInTheDocument();
    });

    it('renders video count in overlay', () => {
      const category = createMockCategory();
      const videos = createMockVideos(5);
      render(<CategoryCard category={category} videos={videos} />);
      expect(screen.getByText('5 videos')).toBeInTheDocument();
    });

    it('renders singular video text for 1 video', () => {
      const category = createMockCategory({ videoIds: ['vid-1'] });
      const videos = createMockVideos(1);
      render(<CategoryCard category={category} videos={videos} />);
      expect(screen.getByText('1 video')).toBeInTheDocument();
    });

    it('renders video thumbnails in grid', () => {
      const category = createMockCategory();
      const videos = createMockVideos(4);
      render(<CategoryCard category={category} videos={videos} />);

      videos.forEach((video) => {
        const img = screen.getByAltText(`${video.title} thumbnail`);
        expect(img).toBeInTheDocument();
      });
    });

    it('renders remaining count overlay when more than 4 videos', () => {
      const category = createMockCategory({
        videoIds: ['1', '2', '3', '4', '5', '6', '7'],
      });
      const videos = createMockVideos(7);
      render(<CategoryCard category={category} videos={videos} />);
      expect(screen.getByText('+3')).toBeInTheDocument();
    });

    it('renders empty slots when less than 4 videos', () => {
      const category = createMockCategory({ videoIds: ['vid-1', 'vid-2'] });
      const videos = createMockVideos(2);
      const { container } = render(
        <CategoryCard category={category} videos={videos} />,
      );

      // Should have 2 video thumbnails and 2 empty slots
      const thumbnails = container.querySelectorAll('img');
      expect(thumbnails.length).toBe(2);
    });

    it('renders folder icon when no videos', () => {
      const category = createMockCategory({ videoIds: [] });
      render(<CategoryCard category={category} videos={[]} />);
      expect(screen.getByText('0 videos')).toBeInTheDocument();
    });
  });

  describe('confidence indicator', () => {
    it('shows high confidence (green) for >= 80%', () => {
      const category = createMockCategory({ confidence: 0.85 });
      const videos = createMockVideos(3);
      render(<CategoryCard category={category} videos={videos} />);
      expect(screen.getByText('85%')).toBeInTheDocument();
      expect(screen.getByTitle('Confidence: 85%')).toHaveClass('bg-green-100');
    });

    it('shows medium confidence (yellow) for >= 50%', () => {
      const category = createMockCategory({ confidence: 0.65 });
      const videos = createMockVideos(3);
      render(<CategoryCard category={category} videos={videos} />);
      expect(screen.getByText('65%')).toBeInTheDocument();
      expect(screen.getByTitle('Confidence: 65%')).toHaveClass('bg-yellow-100');
    });

    it('shows low confidence (red) for < 50%', () => {
      const category = createMockCategory({ confidence: 0.35 });
      const videos = createMockVideos(3);
      render(<CategoryCard category={category} videos={videos} />);
      expect(screen.getByText('35%')).toBeInTheDocument();
      expect(screen.getByTitle('Confidence: 35%')).toHaveClass('bg-red-100');
    });

    it('rounds confidence percentage', () => {
      const category = createMockCategory({ confidence: 0.777 });
      const videos = createMockVideos(3);
      render(<CategoryCard category={category} videos={videos} />);
      expect(screen.getByText('78%')).toBeInTheDocument();
    });
  });

  describe('matching playlist indicator', () => {
    it('displays Existing Playlist badge when matchingPlaylistId is set', () => {
      const category = createMockCategory({
        matchingPlaylistId: 'playlist-123',
      });
      const videos = createMockVideos(3);
      render(<CategoryCard category={category} videos={videos} />);
      expect(screen.getByText('Existing Playlist')).toBeInTheDocument();
    });

    it('does not display badge when no matching playlist', () => {
      const category = createMockCategory({ matchingPlaylistId: undefined });
      const videos = createMockVideos(3);
      render(<CategoryCard category={category} videos={videos} />);
      expect(screen.queryByText('Existing Playlist')).not.toBeInTheDocument();
    });

    it('applies distinctive styling for matching playlist', () => {
      const category = createMockCategory({
        matchingPlaylistId: 'playlist-123',
      });
      const videos = createMockVideos(3);
      const { container } = render(
        <CategoryCard category={category} videos={videos} />,
      );
      const card = container.firstChild as HTMLElement;
      expect(card.className).toContain('border-green');
    });
  });

  describe('selection state', () => {
    it('shows selection indicator when selected', () => {
      const category = createMockCategory();
      const videos = createMockVideos(3);
      const { container } = render(
        <CategoryCard category={category} videos={videos} isSelected />,
      );
      const card = container.firstChild as HTMLElement;
      expect(card.className).toContain('ring-2');
      expect(card.className).toContain('ring-primary');
    });

    it('does not show selection indicator when not selected', () => {
      const category = createMockCategory();
      const videos = createMockVideos(3);
      const { container } = render(
        <CategoryCard category={category} videos={videos} isSelected={false} />,
      );
      const card = container.firstChild as HTMLElement;
      expect(card.className).not.toMatch(/\sring-2\s/);
    });

    it('has aria-pressed attribute reflecting selection state', () => {
      const category = createMockCategory();
      const videos = createMockVideos(3);
      const { rerender } = render(
        <CategoryCard category={category} videos={videos} isSelected={false} />,
      );
      expect(screen.getByRole('button')).toHaveAttribute(
        'aria-pressed',
        'false',
      );

      rerender(<CategoryCard category={category} videos={videos} isSelected />);
      expect(screen.getByRole('button')).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });
  });

  describe('interaction', () => {
    it('calls onSelect when clicked', () => {
      const category = createMockCategory();
      const videos = createMockVideos(3);
      const onSelect = vi.fn();
      render(
        <CategoryCard
          category={category}
          videos={videos}
          onSelect={onSelect}
        />,
      );

      fireEvent.click(screen.getByRole('button'));
      expect(onSelect).toHaveBeenCalledWith(category);
    });

    it('calls onSelect when Enter key is pressed', () => {
      const category = createMockCategory();
      const videos = createMockVideos(3);
      const onSelect = vi.fn();
      render(
        <CategoryCard
          category={category}
          videos={videos}
          onSelect={onSelect}
        />,
      );

      fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });
      expect(onSelect).toHaveBeenCalledWith(category);
    });

    it('calls onSelect when Space key is pressed', () => {
      const category = createMockCategory();
      const videos = createMockVideos(3);
      const onSelect = vi.fn();
      render(
        <CategoryCard
          category={category}
          videos={videos}
          onSelect={onSelect}
        />,
      );

      fireEvent.keyDown(screen.getByRole('button'), { key: ' ' });
      expect(onSelect).toHaveBeenCalledWith(category);
    });

    it('does not throw when onSelect is not provided', () => {
      const category = createMockCategory();
      const videos = createMockVideos(3);
      render(<CategoryCard category={category} videos={videos} />);

      expect(() => {
        fireEvent.click(screen.getByRole('button'));
      }).not.toThrow();
    });
  });

  describe('accessibility', () => {
    it('has button role', () => {
      const category = createMockCategory();
      const videos = createMockVideos(3);
      render(<CategoryCard category={category} videos={videos} />);
      expect(screen.getByRole('button')).toBeInTheDocument();
    });

    it('is focusable', () => {
      const category = createMockCategory();
      const videos = createMockVideos(3);
      render(<CategoryCard category={category} videos={videos} />);
      const button = screen.getByRole('button');
      expect(button).toHaveAttribute('tabIndex', '0');
    });

    it('has descriptive aria-label', () => {
      const category = createMockCategory({
        name: 'Music',
        videoIds: ['1', '2', '3', '4', '5'],
      });
      const videos = createMockVideos(5);
      render(<CategoryCard category={category} videos={videos} />);
      expect(screen.getByRole('button')).toHaveAttribute(
        'aria-label',
        'Music, 5 videos',
      );
    });
  });
});
