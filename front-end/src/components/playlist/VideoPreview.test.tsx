import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { VideoPreview } from './VideoPreview';
import type { Video } from '@/lib/types';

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

const createMockVideo = (overrides: Partial<Video> = {}): Video => ({
  id: 'video-1',
  playlistItemId: 'playlist-item-1',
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

describe('VideoPreview', () => {
  describe('rendering', () => {
    it('renders video title', () => {
      const videos = [createMockVideo({ title: 'My Awesome Video' })];
      render(<VideoPreview videos={videos} />);
      expect(screen.getByText('My Awesome Video')).toBeInTheDocument();
    });

    it('renders video channel name', () => {
      const videos = [createMockVideo({ channelName: 'Cool Channel' })];
      render(<VideoPreview videos={videos} />);
      expect(screen.getByText('Cool Channel')).toBeInTheDocument();
    });

    it('renders thumbnail image', () => {
      const videos = [
        createMockVideo({
          thumbnailUrl: 'https://example.com/thumb.jpg',
          title: 'Test',
        }),
      ];
      render(<VideoPreview videos={videos} />);
      const img = screen.getByAltText('Test thumbnail');
      expect(img).toBeInTheDocument();
      expect(img).toHaveAttribute('src', 'https://example.com/thumb.jpg');
    });

    it('renders placeholder when no thumbnail', () => {
      const videos = [createMockVideo({ thumbnailUrl: '' })];
      render(<VideoPreview videos={videos} />);
      // Should not have an img element
      expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    it('renders multiple videos', () => {
      const videos = [
        createMockVideo({ id: '1', title: 'Video 1' }),
        createMockVideo({ id: '2', title: 'Video 2' }),
        createMockVideo({ id: '3', title: 'Video 3' }),
      ];
      render(<VideoPreview videos={videos} />);
      expect(screen.getByText('Video 1')).toBeInTheDocument();
      expect(screen.getByText('Video 2')).toBeInTheDocument();
      expect(screen.getByText('Video 3')).toBeInTheDocument();
    });
  });

  describe('duration formatting (Requirement 2.7)', () => {
    it('formats duration with hours correctly', () => {
      const videos = [createMockVideo({ duration: 'PT1H23M45S' })];
      render(<VideoPreview videos={videos} />);
      expect(screen.getByText('1:23:45')).toBeInTheDocument();
    });

    it('formats duration with minutes and seconds correctly', () => {
      const videos = [createMockVideo({ duration: 'PT10M30S' })];
      render(<VideoPreview videos={videos} />);
      expect(screen.getByText('10:30')).toBeInTheDocument();
    });

    it('formats duration with only seconds correctly', () => {
      const videos = [createMockVideo({ duration: 'PT45S' })];
      render(<VideoPreview videos={videos} />);
      expect(screen.getByText('0:45')).toBeInTheDocument();
    });

    it('formats duration with only minutes correctly', () => {
      const videos = [createMockVideo({ duration: 'PT5M' })];
      render(<VideoPreview videos={videos} />);
      expect(screen.getByText('5:00')).toBeInTheDocument();
    });

    it('handles invalid duration format', () => {
      const videos = [createMockVideo({ duration: 'invalid' })];
      render(<VideoPreview videos={videos} />);
      expect(screen.getByText('0:00')).toBeInTheDocument();
    });

    it('pads single digit seconds with zero', () => {
      const videos = [createMockVideo({ duration: 'PT3M5S' })];
      render(<VideoPreview videos={videos} />);
      expect(screen.getByText('3:05')).toBeInTheDocument();
    });

    it('pads minutes and seconds in hour format', () => {
      const videos = [createMockVideo({ duration: 'PT2H5M3S' })];
      render(<VideoPreview videos={videos} />);
      expect(screen.getByText('2:05:03')).toBeInTheDocument();
    });
  });

  describe('empty state', () => {
    it('displays empty state when no videos', () => {
      render(<VideoPreview videos={[]} />);
      expect(screen.getByText('No videos found')).toBeInTheDocument();
      expect(
        screen.getByText("This playlist doesn't have any videos yet."),
      ).toBeInTheDocument();
    });
  });

  describe('loading state', () => {
    it('displays skeleton items when loading', () => {
      const { container } = render(
        <VideoPreview videos={[]} isLoading skeletonCount={6} />,
      );
      // Should have skeleton items
      const skeletons = container.querySelectorAll('.animate-pulse');
      expect(skeletons.length).toBeGreaterThan(0);
    });

    it('has loading aria-label when loading', () => {
      render(<VideoPreview videos={[]} isLoading />);
      expect(screen.getByRole('status')).toHaveAttribute(
        'aria-label',
        'Loading videos',
      );
    });
  });

  describe('interaction', () => {
    it('calls onVideoClick when video is clicked', () => {
      const video = createMockVideo();
      const onVideoClick = vi.fn();
      render(<VideoPreview videos={[video]} onVideoClick={onVideoClick} />);

      fireEvent.click(screen.getByRole('button'));
      expect(onVideoClick).toHaveBeenCalledWith(video);
    });

    it('calls onVideoClick when Enter key is pressed', () => {
      const video = createMockVideo();
      const onVideoClick = vi.fn();
      render(<VideoPreview videos={[video]} onVideoClick={onVideoClick} />);

      fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });
      expect(onVideoClick).toHaveBeenCalledWith(video);
    });

    it('calls onVideoClick when Space key is pressed', () => {
      const video = createMockVideo();
      const onVideoClick = vi.fn();
      render(<VideoPreview videos={[video]} onVideoClick={onVideoClick} />);

      fireEvent.keyDown(screen.getByRole('button'), { key: ' ' });
      expect(onVideoClick).toHaveBeenCalledWith(video);
    });

    it('does not throw when onVideoClick is not provided', () => {
      const video = createMockVideo();
      render(<VideoPreview videos={[video]} />);

      expect(() => {
        fireEvent.click(screen.getByRole('button'));
      }).not.toThrow();
    });
  });

  describe('accessibility', () => {
    it('video cards have button role', () => {
      const videos = [createMockVideo()];
      render(<VideoPreview videos={videos} />);
      expect(screen.getByRole('button')).toBeInTheDocument();
    });

    it('video cards are focusable', () => {
      const videos = [createMockVideo()];
      render(<VideoPreview videos={videos} />);
      const button = screen.getByRole('button');
      expect(button).toHaveAttribute('tabIndex', '0');
    });

    it('video cards have descriptive aria-label', () => {
      const videos = [
        createMockVideo({
          title: 'My Video',
          duration: 'PT5M30S',
        }),
      ];
      render(<VideoPreview videos={videos} />);
      expect(screen.getByRole('button')).toHaveAttribute(
        'aria-label',
        'My Video, 5:30',
      );
    });

    it('grid has list role and aria-label', () => {
      const videos = [createMockVideo()];
      render(<VideoPreview videos={videos} />);
      expect(screen.getByRole('list')).toHaveAttribute(
        'aria-label',
        'Video preview',
      );
    });
  });

  describe('virtual scrolling (Requirement 2.10)', () => {
    it('uses regular grid for small lists', () => {
      const videos = Array.from({ length: 50 }, (_, i) =>
        createMockVideo({ id: `video-${i}`, title: `Video ${i}` }),
      );
      const { container } = render(<VideoPreview videos={videos} />);
      // Should have a regular grid (role="list")
      expect(screen.getByRole('list')).toBeInTheDocument();
      // Should not have virtual scrolling container
      expect(
        container.querySelector('[style*="transform"]'),
      ).not.toBeInTheDocument();
    });

    it('uses virtual scrolling for large lists (>100 videos)', () => {
      const videos = Array.from({ length: 150 }, (_, i) =>
        createMockVideo({ id: `video-${i}`, title: `Video ${i}` }),
      );
      const { container } = render(
        <VideoPreview videos={videos} containerHeight={600} />,
      );
      // Should have virtual scrolling container with transform
      expect(
        container.querySelector('[style*="transform"]'),
      ).toBeInTheDocument();
    });
  });
});
