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
    it('renders category name and custom className with base, hover, and focus classes', () => {
      const category = createMockCategory({ name: 'Music Videos' });
      const videos = createMockVideos(3);
      const { container } = render(
        <CategoryCard
          category={category}
          videos={videos}
          className="custom-category-card"
        />,
      );
      expect(screen.getByText('Music Videos')).toBeInTheDocument();
      const card = container.firstElementChild as HTMLElement;
      expect(card).toHaveClass(
        'custom-category-card',
        'group',
        'relative',
        'flex',
        'flex-col',
        'overflow-hidden',
        'rounded-lg',
        'border',
        'bg-card',
        'text-card-foreground',
        'shadow-sm',
        'transition-all',
        'duration-200',
        'hover:shadow-md',
        'hover:border-primary/50',
        'cursor-pointer',
        'focus:outline-none',
        'focus-visible:ring-2',
        'focus-visible:ring-ring',
        'focus-visible:ring-offset-2',
      );
    });

    it('renders video count in overlay and content for multiple videos', () => {
      const category = createMockCategory();
      const videos = createMockVideos(5);
      render(<CategoryCard category={category} videos={videos} />);
      expect(screen.getByText('5 videos')).toBeInTheDocument();
      expect(screen.getByText('5 videos assigned')).toBeInTheDocument();
    });

    it('renders singular video text for 1 video in overlay and content', () => {
      const category = createMockCategory({ videoIds: ['vid-1'] });
      const videos = createMockVideos(1);
      render(<CategoryCard category={category} videos={videos} />);
      expect(screen.getByText('1 video')).toBeInTheDocument();
      expect(screen.getByText('1 video assigned')).toBeInTheDocument();
    });

    it('renders video thumbnails in grid', () => {
      const category = createMockCategory();
      const videos = createMockVideos(4);
      render(<CategoryCard category={category} videos={videos} />);

      videos.forEach((video) => {
        const img = screen.getByAltText(`${video.title} thumbnail`);
        expect(img).toBeInTheDocument();
      });
      expect(screen.queryByText(/^\+/)).not.toBeInTheDocument();
    });

    it('renders fallback icon when video has no thumbnail URL', () => {
      const category = createMockCategory({ videoIds: ['vid-no-thumb'] });
      const videos = [
        createMockVideo({ id: 'vid-no-thumb', thumbnailUrl: '' }),
      ];
      const { container } = render(
        <CategoryCard category={category} videos={videos} />,
      );

      expect(screen.queryByAltText(/thumbnail/)).not.toBeInTheDocument();
      // Grid has 1 video slot with fallback icon and 3 empty slots (total 4 svgs in grid)
      const svgs = container.querySelectorAll('.grid svg');
      expect(svgs.length).toBe(4);
    });

    it('renders remaining count overlay when more than 4 videos', () => {
      const category = createMockCategory({
        videoIds: ['1', '2', '3', '4', '5', '6', '7'],
      });
      const videos = createMockVideos(7);
      render(<CategoryCard category={category} videos={videos} />);
      expect(screen.getByText('+3')).toBeInTheDocument();
    });

    it('renders empty slots when less than 4 videos without duplicate key warnings', () => {
      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});
      const category = createMockCategory({ videoIds: ['vid-1', 'vid-2'] });
      const videos = createMockVideos(2);
      const { container } = render(
        <CategoryCard category={category} videos={videos} />,
      );

      // Should have 2 video thumbnails and 2 empty slots
      const thumbnails = container.querySelectorAll('img');
      expect(thumbnails.length).toBe(2);
      const emptySlots = container.querySelectorAll(
        '.text-muted-foreground\\/50',
      );
      expect(emptySlots.length).toBe(2);
      expect(consoleErrorSpy).not.toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });

    it('renders folder icon when no videos', () => {
      const category = createMockCategory({ videoIds: [] });
      const { container } = render(
        <CategoryCard category={category} videos={[]} />,
      );
      expect(screen.getByText('0 videos')).toBeInTheDocument();
      expect(screen.getByText('0 videos assigned')).toBeInTheDocument();
      expect(container.querySelector('.grid')).not.toBeInTheDocument();
    });
  });

  describe('confidence indicator', () => {
    it('shows high confidence (green) for >= 80% including exact boundary 0.8', () => {
      const category85 = createMockCategory({ confidence: 0.85 });
      const { unmount } = render(
        <CategoryCard category={category85} videos={createMockVideos(3)} />,
      );
      expect(screen.getByText('85%')).toBeInTheDocument();
      const badge85 = screen.getByTitle('Confidence: 85%');
      expect(badge85).toHaveClass(
        'bg-green-100',
        'inline-flex',
        'items-center',
        'rounded-full',
        'px-2',
        'py-0.5',
        'text-xs',
        'font-medium',
      );
      unmount();

      // Exact boundary 0.8 must be high (green)
      const category80 = createMockCategory({ confidence: 0.8 });
      render(
        <CategoryCard category={category80} videos={createMockVideos(3)} />,
      );
      expect(screen.getByText('80%')).toBeInTheDocument();
      expect(screen.getByTitle('Confidence: 80%')).toHaveClass('bg-green-100');
    });

    it('shows medium confidence (yellow) for 50% <= confidence < 80%', () => {
      const category79 = createMockCategory({ confidence: 0.79 });
      const { unmount } = render(
        <CategoryCard category={category79} videos={createMockVideos(3)} />,
      );
      expect(screen.getByText('79%')).toBeInTheDocument();
      expect(screen.getByTitle('Confidence: 79%')).toHaveClass('bg-yellow-100');
      unmount();

      // Exact boundary 0.5 must be medium (yellow)
      const category50 = createMockCategory({ confidence: 0.5 });
      render(
        <CategoryCard category={category50} videos={createMockVideos(3)} />,
      );
      expect(screen.getByText('50%')).toBeInTheDocument();
      expect(screen.getByTitle('Confidence: 50%')).toHaveClass('bg-yellow-100');
    });

    it('shows low confidence (red) for < 50%', () => {
      const category49 = createMockCategory({ confidence: 0.49 });
      const { unmount } = render(
        <CategoryCard category={category49} videos={createMockVideos(3)} />,
      );
      expect(screen.getByText('49%')).toBeInTheDocument();
      expect(screen.getByTitle('Confidence: 49%')).toHaveClass('bg-red-100');
      unmount();

      const category35 = createMockCategory({ confidence: 0.35 });
      render(
        <CategoryCard category={category35} videos={createMockVideos(3)} />,
      );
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

    it('applies distinctive styling for matching playlist only when not selected', () => {
      const category = createMockCategory({
        matchingPlaylistId: 'playlist-123',
      });
      const videos = createMockVideos(3);
      const { container, rerender } = render(
        <CategoryCard category={category} videos={videos} isSelected={false} />,
      );
      const card = container.firstElementChild as HTMLElement;
      expect(card.className).toContain('border-green');

      // When selected, matching playlist styling is suppressed in favor of selection ring
      rerender(<CategoryCard category={category} videos={videos} isSelected />);
      expect(card.className).not.toContain('border-green');
      expect(card.className).toContain('border-primary');
      expect(card.className).toContain('ring-2');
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

    it('defaults isSelected to false when prop is omitted', () => {
      const category = createMockCategory();
      const videos = createMockVideos(3);
      const { container } = render(
        <CategoryCard category={category} videos={videos} />,
      );
      const card = container.firstChild as HTMLElement;
      expect(card).toHaveAttribute('aria-pressed', 'false');
      expect(card.className).not.toMatch(/\sring-2\s/);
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

    it('calls onSelect and prevents default when Enter key is pressed', () => {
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

      const button = screen.getByRole('button');
      const allowed = fireEvent.keyDown(button, { key: 'Enter' });

      expect(allowed).toBe(false); // defaultPrevented
      expect(onSelect).toHaveBeenCalledWith(category);
    });

    it('calls onSelect and prevents default when Space key is pressed', () => {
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

      const button = screen.getByRole('button');
      const allowed = fireEvent.keyDown(button, { key: ' ' });

      expect(allowed).toBe(false); // defaultPrevented
      expect(onSelect).toHaveBeenCalledWith(category);
    });

    it('does not call onSelect or prevent default for unrelated keys', () => {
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

      const button = screen.getByRole('button');
      const allowed = fireEvent.keyDown(button, { key: 'ArrowDown' });

      expect(allowed).toBe(true); // default was not prevented
      expect(onSelect).not.toHaveBeenCalled();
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
