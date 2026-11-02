import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { PlaylistGrid } from './PlaylistGrid';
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
  id: `playlist-${crypto.randomUUID()}`,
  title: 'Test Playlist',
  description: 'A test playlist description',
  thumbnailUrl: 'https://example.com/thumbnail.jpg',
  videoCount: 10,
  updatedAt: new Date().toISOString(),
  isWatchLater: false,
  ...overrides,
});

describe('PlaylistGrid', () => {
  describe('rendering', () => {
    it('renders all playlists', () => {
      const playlists = [
        createMockPlaylist({ id: '1', title: 'Playlist 1' }),
        createMockPlaylist({ id: '2', title: 'Playlist 2' }),
        createMockPlaylist({ id: '3', title: 'Playlist 3' }),
      ];
      render(<PlaylistGrid playlists={playlists} />);

      expect(screen.getByText('Playlist 1')).toBeInTheDocument();
      expect(screen.getByText('Playlist 2')).toBeInTheDocument();
      expect(screen.getByText('Playlist 3')).toBeInTheDocument();
    });

    it('renders empty state when no playlists with expected classes', () => {
      const { container } = render(
        <PlaylistGrid playlists={[]} className="custom-empty" />,
      );
      expect(screen.getByText(/no playlists found/i)).toBeInTheDocument();
      const emptyBox = container.firstElementChild as HTMLElement;
      expect(emptyBox).toHaveClass(
        'flex',
        'flex-col',
        'items-center',
        'justify-center',
        'rounded-lg',
        'border',
        'border-dashed',
        'p-12',
        'text-center',
        'custom-empty',
      );
    });

    it('has listbox role', () => {
      const playlists = [createMockPlaylist()];
      render(<PlaylistGrid playlists={playlists} />);
      expect(screen.getByRole('listbox')).toBeInTheDocument();
    });

    it('applies custom className', () => {
      const playlists = [createMockPlaylist()];
      const { container } = render(
        <PlaylistGrid playlists={playlists} className="custom-class" />,
      );
      expect(container.firstChild).toHaveClass('custom-class');
    });
  });

  describe('loading state', () => {
    it('renders skeleton cards when loading with grid classes and unique keys', () => {
      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});
      try {
        render(
          <PlaylistGrid playlists={[]} isLoading className="custom-loading" />,
        );
        const statusEl = screen.getByRole('status');
        expect(statusEl).toBeInTheDocument();
        expect(statusEl).toHaveClass(
          'grid',
          'gap-4',
          'sm:grid-cols-2',
          'lg:grid-cols-3',
          'xl:grid-cols-4',
          'custom-loading',
        );
        expect(consoleErrorSpy).not.toHaveBeenCalled();
      } finally {
        consoleErrorSpy.mockRestore();
      }
    });

    it('renders specified number of skeleton cards', () => {
      const { container } = render(
        <PlaylistGrid playlists={[]} isLoading skeletonCount={4} />,
      );
      // Count skeleton items (divs with animate-pulse class)
      const skeletons = container.querySelectorAll('.animate-pulse');
      expect(skeletons.length).toBeGreaterThanOrEqual(4);
    });

    it('has loading aria-label when loading', () => {
      render(<PlaylistGrid playlists={[]} isLoading />);
      expect(screen.getByRole('status')).toHaveAttribute(
        'aria-label',
        'Loading playlists',
      );
    });
  });

  describe('Watch Later sorting (Requirement 2.3)', () => {
    it('sorts Watch Later playlist first regardless of input position or updatedAt', () => {
      const oldDate = new Date('2022-01-01').toISOString();
      const midDate = new Date('2023-01-01').toISOString();
      const newDate = new Date('2024-01-01').toISOString();

      // Case 1: Watch Later is after a newer regular playlist
      const playlists1 = [
        createMockPlaylist({
          id: '1',
          title: 'Newer Regular',
          isWatchLater: false,
          updatedAt: newDate,
        }),
        createMockPlaylist({
          id: '2',
          title: 'Watch Later',
          isWatchLater: true,
          updatedAt: oldDate,
        }),
        createMockPlaylist({
          id: '3',
          title: 'Older Regular',
          isWatchLater: false,
          updatedAt: midDate,
        }),
      ];
      const { unmount } = render(<PlaylistGrid playlists={playlists1} />);

      let buttons = screen.getAllByRole('button');
      expect(buttons[0]).toHaveAttribute(
        'aria-label',
        expect.stringContaining('Watch Later'),
      );
      expect(buttons[1]).toHaveAttribute(
        'aria-label',
        expect.stringContaining('Newer Regular'),
      );
      expect(buttons[2]).toHaveAttribute(
        'aria-label',
        expect.stringContaining('Older Regular'),
      );
      unmount();

      // Case 2: Watch Later is first in input array, followed by a newer regular playlist
      // (Forces comparator(a=Regular, b=WatchLater) to hit `!a.isWatchLater && b.isWatchLater`)
      const playlists2 = [
        createMockPlaylist({
          id: '2',
          title: 'Watch Later',
          isWatchLater: true,
          updatedAt: oldDate,
        }),
        createMockPlaylist({
          id: '1',
          title: 'Newer Regular',
          isWatchLater: false,
          updatedAt: newDate,
        }),
      ];
      render(<PlaylistGrid playlists={playlists2} />);
      buttons = screen.getAllByRole('button');
      expect(buttons[0]).toHaveAttribute(
        'aria-label',
        expect.stringContaining('Watch Later'),
      );
      expect(buttons[1]).toHaveAttribute(
        'aria-label',
        expect.stringContaining('Newer Regular'),
      );
    });

    it('sorts two Watch Later playlists by updatedAt descending', () => {
      const oldDate = new Date('2022-01-01').toISOString();
      const newDate = new Date('2024-01-01').toISOString();

      const playlists = [
        createMockPlaylist({
          id: '1',
          title: 'Watch Later Old',
          isWatchLater: true,
          updatedAt: oldDate,
        }),
        createMockPlaylist({
          id: '2',
          title: 'Watch Later New',
          isWatchLater: true,
          updatedAt: newDate,
        }),
      ];
      render(<PlaylistGrid playlists={playlists} />);

      const buttons = screen.getAllByRole('button');
      expect(buttons[0]).toHaveAttribute(
        'aria-label',
        expect.stringContaining('Watch Later New'),
      );
      expect(buttons[1]).toHaveAttribute(
        'aria-label',
        expect.stringContaining('Watch Later Old'),
      );
    });
  });

  describe('selection (Requirement 2.4)', () => {
    it('marks selected playlist', () => {
      const playlists = [
        createMockPlaylist({ id: '1', title: 'Playlist 1' }),
        createMockPlaylist({ id: '2', title: 'Playlist 2' }),
      ];
      render(<PlaylistGrid playlists={playlists} selectedPlaylistId="2" />);

      const buttons = screen.getAllByRole('button');
      const playlist1Button = buttons.find((b) =>
        b.getAttribute('aria-label')?.includes('Playlist 1'),
      );
      const playlist2Button = buttons.find((b) =>
        b.getAttribute('aria-label')?.includes('Playlist 2'),
      );

      expect(playlist1Button).toHaveAttribute('aria-pressed', 'false');
      expect(playlist2Button).toHaveAttribute('aria-pressed', 'true');
    });

    it('calls onSelectPlaylist when playlist is clicked', () => {
      const playlists = [createMockPlaylist({ id: '1', title: 'Playlist 1' })];
      const onSelectPlaylist = vi.fn();
      render(
        <PlaylistGrid
          playlists={playlists}
          onSelectPlaylist={onSelectPlaylist}
        />,
      );

      fireEvent.click(screen.getByRole('button'));
      expect(onSelectPlaylist).toHaveBeenCalledWith(playlists[0]);
    });

    it('handles null selectedPlaylistId', () => {
      const playlists = [createMockPlaylist({ id: '1' })];
      render(<PlaylistGrid playlists={playlists} selectedPlaylistId={null} />);

      expect(screen.getByRole('button')).toHaveAttribute(
        'aria-pressed',
        'false',
      );
    });
  });

  describe('responsive grid', () => {
    it('has responsive grid classes', () => {
      const playlists = [createMockPlaylist()];
      const { container } = render(<PlaylistGrid playlists={playlists} />);
      const grid = container.firstChild as HTMLElement;

      expect(grid.className).toContain('grid');
      expect(grid.className).toContain('sm:grid-cols-2');
      expect(grid.className).toContain('lg:grid-cols-3');
      expect(grid.className).toContain('xl:grid-cols-4');
    });
  });

  describe('sorting by date', () => {
    it('sorts non-Watch Later playlists by most recent first regardless of initial order', () => {
      const oldDate = new Date('2023-01-01').toISOString();
      const newDate = new Date('2024-01-01').toISOString();

      const oldPl = createMockPlaylist({
        id: '1',
        title: 'Old Playlist',
        updatedAt: oldDate,
      });
      const newPl = createMockPlaylist({
        id: '2',
        title: 'New Playlist',
        updatedAt: newDate,
      });

      const { unmount } = render(<PlaylistGrid playlists={[oldPl, newPl]} />);
      let buttons = screen.getAllByRole('button');
      expect(buttons[0]).toHaveAttribute(
        'aria-label',
        expect.stringContaining('New Playlist'),
      );
      expect(buttons[1]).toHaveAttribute(
        'aria-label',
        expect.stringContaining('Old Playlist'),
      );
      unmount();

      render(<PlaylistGrid playlists={[newPl, oldPl]} />);
      buttons = screen.getAllByRole('button');
      expect(buttons[0]).toHaveAttribute(
        'aria-label',
        expect.stringContaining('New Playlist'),
      );
      expect(buttons[1]).toHaveAttribute(
        'aria-label',
        expect.stringContaining('Old Playlist'),
      );
    });
  });

  describe('reviewReadyPlaylistIds prop (Requirement 4.3)', () => {
    it('does not show Review Ready badge when reviewReadyPlaylistIds is omitted', () => {
      const playlists = [
        createMockPlaylist({ id: 'p-1', title: 'Playlist 1' }),
      ];
      render(<PlaylistGrid playlists={playlists} />);
      expect(
        screen.queryByTestId('review-ready-badge'),
      ).not.toBeInTheDocument();
      expect(screen.queryByText('Review Ready')).not.toBeInTheDocument();
    });

    it('passes isReviewReady to matching playlist cards when given a Set or Array', () => {
      const playlists = [
        createMockPlaylist({ id: 'pl-1', title: 'Playlist 1' }),
        createMockPlaylist({ id: 'pl-2', title: 'Playlist 2' }),
      ];
      const { rerender } = render(
        <PlaylistGrid
          playlists={playlists}
          reviewReadyPlaylistIds={new Set(['pl-2'])}
        />,
      );

      expect(screen.getAllByTestId('review-ready-badge')).toHaveLength(1);
      expect(screen.getAllByText('Review Ready')).toHaveLength(1);

      rerender(
        <PlaylistGrid
          playlists={playlists}
          reviewReadyPlaylistIds={['pl-2']}
        />,
      );

      expect(screen.getAllByTestId('review-ready-badge')).toHaveLength(1);
      expect(screen.getAllByText('Review Ready')).toHaveLength(1);
    });
  });
});
