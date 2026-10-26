import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { PlaylistCard } from './PlaylistCard';
import type { Playlist } from '@/lib/types';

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

const createMockPlaylist = (overrides: Partial<Playlist> = {}): Playlist => ({
  id: 'playlist-1',
  title: 'Test Playlist',
  description: 'A test playlist description',
  thumbnailUrl: 'https://example.com/thumbnail.jpg',
  videoCount: 10,
  updatedAt: new Date().toISOString(),
  isWatchLater: false,
  ...overrides,
});

describe('PlaylistCard', () => {
  describe('rendering', () => {
    it('renders playlist title', () => {
      const playlist = createMockPlaylist({ title: 'My Awesome Playlist' });
      render(<PlaylistCard playlist={playlist} />);
      expect(screen.getByText('My Awesome Playlist')).toBeInTheDocument();
    });

    it('renders video count', () => {
      const playlist = createMockPlaylist({ videoCount: 42 });
      render(<PlaylistCard playlist={playlist} />);
      expect(screen.getByText('42 videos')).toBeInTheDocument();
    });

    it('renders singular video text for 1 video', () => {
      const playlist = createMockPlaylist({ videoCount: 1 });
      render(<PlaylistCard playlist={playlist} />);
      expect(screen.getByText('1 video')).toBeInTheDocument();
    });

    it('renders thumbnail image', () => {
      const playlist = createMockPlaylist({
        thumbnailUrl: 'https://example.com/thumb.jpg',
        title: 'Test',
      });
      render(<PlaylistCard playlist={playlist} />);
      const img = screen.getByAltText('Test thumbnail');
      expect(img).toBeInTheDocument();
      expect(img).toHaveAttribute('src', 'https://example.com/thumb.jpg');
    });

    it('renders placeholder when no thumbnail', () => {
      const playlist = createMockPlaylist({ thumbnailUrl: '' });
      render(<PlaylistCard playlist={playlist} />);
      // Should not have an img element
      expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    it('renders last updated timestamp', () => {
      const playlist = createMockPlaylist({
        updatedAt: new Date().toISOString(),
      });
      render(<PlaylistCard playlist={playlist} />);
      expect(screen.getByText(/updated today/i)).toBeInTheDocument();
    });
  });

  describe('Watch Later highlighting (Requirement 2.3)', () => {
    it('displays Watch Later badge for Watch Later playlist', () => {
      const playlist = createMockPlaylist({ isWatchLater: true });
      render(<PlaylistCard playlist={playlist} />);
      expect(screen.getByText('Watch Later')).toBeInTheDocument();
    });

    it('does not display Watch Later badge for regular playlist', () => {
      const playlist = createMockPlaylist({ isWatchLater: false });
      render(<PlaylistCard playlist={playlist} />);
      expect(screen.queryByText('Watch Later')).not.toBeInTheDocument();
    });

    it('applies distinctive styling for Watch Later playlist', () => {
      const playlist = createMockPlaylist({ isWatchLater: true });
      const { container } = render(<PlaylistCard playlist={playlist} />);
      const card = container.firstChild as HTMLElement;
      expect(card.className).toContain('border-amber');
    });
  });

  describe('selection state (Requirement 2.4)', () => {
    it('shows selection indicator when selected', () => {
      const playlist = createMockPlaylist();
      const { container } = render(
        <PlaylistCard playlist={playlist} isSelected />,
      );
      // Check for ring styling indicating selection
      const card = container.firstChild as HTMLElement;
      expect(card.className).toContain('ring-2');
      expect(card.className).toContain('ring-primary');
    });

    it('does not show selection indicator when not selected', () => {
      const playlist = createMockPlaylist();
      const { container } = render(
        <PlaylistCard playlist={playlist} isSelected={false} />,
      );
      const card = container.firstChild as HTMLElement;
      // Should not have the selection ring (ring-2 ring-primary), only focus-visible ring
      expect(card.className).not.toMatch(/\sring-2\s/);
      expect(card.className).not.toContain('ring-primary');
    });

    it('has aria-pressed attribute reflecting selection state', () => {
      const playlist = createMockPlaylist();
      const { rerender } = render(
        <PlaylistCard playlist={playlist} isSelected={false} />,
      );
      expect(screen.getByRole('button')).toHaveAttribute(
        'aria-pressed',
        'false',
      );

      rerender(<PlaylistCard playlist={playlist} isSelected />);
      expect(screen.getByRole('button')).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });
  });

  describe('interaction', () => {
    it('calls onSelect when clicked', () => {
      const playlist = createMockPlaylist();
      const onSelect = vi.fn();
      render(<PlaylistCard playlist={playlist} onSelect={onSelect} />);

      fireEvent.click(screen.getByRole('button'));
      expect(onSelect).toHaveBeenCalledWith(playlist);
    });

    it('calls onSelect when Enter key is pressed', () => {
      const playlist = createMockPlaylist();
      const onSelect = vi.fn();
      render(<PlaylistCard playlist={playlist} onSelect={onSelect} />);

      fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });
      expect(onSelect).toHaveBeenCalledWith(playlist);
    });

    it('calls onSelect when Space key is pressed', () => {
      const playlist = createMockPlaylist();
      const onSelect = vi.fn();
      render(<PlaylistCard playlist={playlist} onSelect={onSelect} />);

      fireEvent.keyDown(screen.getByRole('button'), { key: ' ' });
      expect(onSelect).toHaveBeenCalledWith(playlist);
    });

    it('does not throw when onSelect is not provided', () => {
      const playlist = createMockPlaylist();
      render(<PlaylistCard playlist={playlist} />);

      expect(() => {
        fireEvent.click(screen.getByRole('button'));
      }).not.toThrow();
    });
  });

  describe('accessibility', () => {
    it('has button role', () => {
      const playlist = createMockPlaylist();
      render(<PlaylistCard playlist={playlist} />);
      expect(screen.getByRole('button')).toBeInTheDocument();
    });

    it('is focusable', () => {
      const playlist = createMockPlaylist();
      render(<PlaylistCard playlist={playlist} />);
      const button = screen.getByRole('button');
      expect(button).toHaveAttribute('tabIndex', '0');
    });

    it('has descriptive aria-label', () => {
      const playlist = createMockPlaylist({
        title: 'My Playlist',
        videoCount: 5,
      });
      render(<PlaylistCard playlist={playlist} />);
      expect(screen.getByRole('button')).toHaveAttribute(
        'aria-label',
        'My Playlist, 5 videos',
      );
    });

    it('includes Watch Later in aria-label for Watch Later playlist', () => {
      const playlist = createMockPlaylist({
        title: 'Watch Later',
        videoCount: 10,
        isWatchLater: true,
      });
      render(<PlaylistCard playlist={playlist} />);
      expect(screen.getByRole('button')).toHaveAttribute(
        'aria-label',
        'Watch Later (Watch Later), 10 videos',
      );
    });
  });

  describe('date formatting', () => {
    it('shows "Today" for today\'s date', () => {
      const playlist = createMockPlaylist({
        updatedAt: new Date().toISOString(),
      });
      render(<PlaylistCard playlist={playlist} />);
      expect(screen.getByText(/updated today/i)).toBeInTheDocument();
    });

    it('shows "Yesterday" for yesterday\'s date', () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const playlist = createMockPlaylist({
        updatedAt: yesterday.toISOString(),
      });
      render(<PlaylistCard playlist={playlist} />);
      expect(screen.getByText(/updated yesterday/i)).toBeInTheDocument();
    });

    it('shows days ago for recent dates', () => {
      const threeDaysAgo = new Date();
      threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
      const playlist = createMockPlaylist({
        updatedAt: threeDaysAgo.toISOString(),
      });
      render(<PlaylistCard playlist={playlist} />);
      expect(screen.getByText(/updated 3 days ago/i)).toBeInTheDocument();
    });
  });

  describe('Review Ready badge (Requirement 4.3)', () => {
    it('renders Review Ready badge when isReviewReady is true', () => {
      const playlist = createMockPlaylist({ title: 'Tech Talks' });
      render(<PlaylistCard playlist={playlist} isReviewReady={true} />);
      expect(screen.getByTestId('review-ready-badge')).toBeInTheDocument();
      expect(screen.getByText('Review Ready')).toBeInTheDocument();
    });

    it('does not render Review Ready badge by default', () => {
      const playlist = createMockPlaylist({ title: 'Tech Talks' });
      render(<PlaylistCard playlist={playlist} />);
      expect(
        screen.queryByTestId('review-ready-badge'),
      ).not.toBeInTheDocument();
    });
  });
});
