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
      const card = screen.getByRole('button');
      expect(card.className).not.toContain('border-amber-500/50');
      expect(card.className).not.toContain('border-amber-500');
    });

    it('applies distinctive styling for Watch Later playlist when unselected vs selected', () => {
      const playlist = createMockPlaylist({ isWatchLater: true });
      const { container, rerender } = render(
        <PlaylistCard playlist={playlist} />,
      );
      const card = container.firstChild as HTMLElement;
      expect(card.className).toContain('border-amber-500/50 bg-amber-50/30');
      expect(card.className).not.toContain('ring-amber-500');

      rerender(<PlaylistCard playlist={playlist} isSelected />);
      expect(card.className).toContain('ring-amber-500 border-amber-500');
      expect(card.className).not.toContain('border-amber-500/50');
    });
  });

  describe('Review Ready badge (Requirement 4.3)', () => {
    it('renders Review Ready badge with top-2 for regular playlist and top-9 for Watch Later playlist', () => {
      const playlist = createMockPlaylist({
        title: 'Tech Talks',
        isWatchLater: false,
      });
      const { rerender } = render(
        <PlaylistCard playlist={playlist} isReviewReady />,
      );
      const badge = screen.getByTestId('review-ready-badge');
      expect(badge).toBeInTheDocument();
      expect(screen.getByText('Review Ready')).toBeInTheDocument();
      expect(badge.className).toContain('top-2');
      expect(badge.className).toContain('bg-blue-600');
      expect(badge.className).not.toContain('top-9');

      rerender(
        <PlaylistCard
          playlist={createMockPlaylist({ isWatchLater: true })}
          isReviewReady
        />,
      );
      const wlBadge = screen.getByTestId('review-ready-badge');
      expect(wlBadge.className).toContain('top-9');
      expect(wlBadge.className).not.toContain('top-2');
    });

    it('does not render Review Ready badge by default or when isReviewReady is false', () => {
      const playlist = createMockPlaylist({ title: 'Tech Talks' });
      const { rerender } = render(<PlaylistCard playlist={playlist} />);
      expect(
        screen.queryByTestId('review-ready-badge'),
      ).not.toBeInTheDocument();
      expect(screen.queryByText('Review Ready')).not.toBeInTheDocument();

      rerender(<PlaylistCard playlist={playlist} isReviewReady={false} />);
      expect(
        screen.queryByTestId('review-ready-badge'),
      ).not.toBeInTheDocument();
      expect(screen.queryByText('Review Ready')).not.toBeInTheDocument();
    });
  });

  describe('selection state and base classes (Requirement 2.4)', () => {
    it('has base, hover, and focus classes and defaults isSelected to false', () => {
      const playlist = createMockPlaylist();
      const { container } = render(
        <PlaylistCard playlist={playlist} className="custom-playlist-card" />,
      );
      const card = container.firstChild as HTMLElement;

      expect(card).toHaveAttribute('aria-pressed', 'false');
      expect(card.className).toContain(
        'group relative flex flex-col overflow-hidden rounded-lg border bg-card',
      );
      expect(card.className).toContain(
        'hover:shadow-md hover:border-primary/50 cursor-pointer',
      );
      expect(card.className).toContain(
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
      );
      expect(card.className).toContain('custom-playlist-card');
      expect(card.className).not.toContain('ring-primary');
    });

    it('shows selection indicator when selected', () => {
      const playlist = createMockPlaylist();
      const { container } = render(
        <PlaylistCard playlist={playlist} isSelected />,
      );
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

    it('calls preventDefault and onSelect when Enter or Space key is pressed, and ignores other keys', () => {
      const playlist = createMockPlaylist();
      const onSelect = vi.fn();
      render(<PlaylistCard playlist={playlist} onSelect={onSelect} />);
      const button = screen.getByRole('button');

      const enterEvent = new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true,
      });
      const enterPreventSpy = vi.spyOn(enterEvent, 'preventDefault');
      fireEvent(button, enterEvent);
      expect(enterPreventSpy).toHaveBeenCalledTimes(1);
      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(onSelect).toHaveBeenCalledWith(playlist);

      const spaceEvent = new KeyboardEvent('keydown', {
        key: ' ',
        bubbles: true,
        cancelable: true,
      });
      const spacePreventSpy = vi.spyOn(spaceEvent, 'preventDefault');
      fireEvent(button, spaceEvent);
      expect(spacePreventSpy).toHaveBeenCalledTimes(1);
      expect(onSelect).toHaveBeenCalledTimes(2);

      const escapeEvent = new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      });
      const escPreventSpy = vi.spyOn(escapeEvent, 'preventDefault');
      fireEvent(button, escapeEvent);
      expect(escPreventSpy).not.toHaveBeenCalled();
      expect(onSelect).toHaveBeenCalledTimes(2);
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
    const daysAgoIso = (days: number) =>
      new Date(Date.now() - days * 24 * 60 * 60 * 1000 - 1000).toISOString();

    it('shows "Today" for today\'s date (0 days ago)', () => {
      render(
        <PlaylistCard
          playlist={createMockPlaylist({ updatedAt: new Date().toISOString() })}
        />,
      );
      expect(screen.getByText('Updated Today')).toBeInTheDocument();
    });

    it('shows "Yesterday" for yesterday\'s date (1 day ago)', () => {
      render(
        <PlaylistCard
          playlist={createMockPlaylist({ updatedAt: daysAgoIso(1) })}
        />,
      );
      expect(screen.getByText('Updated Yesterday')).toBeInTheDocument();
    });

    it('shows days ago for recent dates (< 7 days)', () => {
      render(
        <PlaylistCard
          playlist={createMockPlaylist({ updatedAt: daysAgoIso(3) })}
        />,
      );
      expect(screen.getByText('Updated 3 days ago')).toBeInTheDocument();
    });

    it('shows "1 week ago" at exactly 7 days and plural weeks for 14 days (< 30 days)', () => {
      const { rerender } = render(
        <PlaylistCard
          playlist={createMockPlaylist({ updatedAt: daysAgoIso(7) })}
        />,
      );
      expect(screen.getByText('Updated 1 week ago')).toBeInTheDocument();

      rerender(
        <PlaylistCard
          playlist={createMockPlaylist({ updatedAt: daysAgoIso(14) })}
        />,
      );
      expect(screen.getByText('Updated 2 weeks ago')).toBeInTheDocument();
    });

    it('shows "1 month ago" at exactly 30 days and plural months for 60 days (< 365 days)', () => {
      const { rerender } = render(
        <PlaylistCard
          playlist={createMockPlaylist({ updatedAt: daysAgoIso(30) })}
        />,
      );
      expect(screen.getByText('Updated 1 month ago')).toBeInTheDocument();

      rerender(
        <PlaylistCard
          playlist={createMockPlaylist({ updatedAt: daysAgoIso(60) })}
        />,
      );
      expect(screen.getByText('Updated 2 months ago')).toBeInTheDocument();
    });

    it('shows formatted locale date at 365 days and beyond', () => {
      const oldIso = daysAgoIso(365);
      const expected = new Date(oldIso).toLocaleDateString();
      render(
        <PlaylistCard playlist={createMockPlaylist({ updatedAt: oldIso })} />,
      );
      expect(screen.getByText(`Updated ${expected}`)).toBeInTheDocument();
    });
  });
});
