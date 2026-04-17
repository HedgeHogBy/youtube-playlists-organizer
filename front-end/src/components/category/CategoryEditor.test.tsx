import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { CategoryEditor } from './CategoryEditor';
import type { CategorySuggestion, Video } from '@/lib/types';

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

describe('CategoryEditor', () => {
  describe('rendering', () => {
    it('renders header with title and description', () => {
      const categories = [createMockCategory()];
      const videos = createMockVideos(3);
      render(<CategoryEditor categories={categories} videos={videos} />);

      expect(screen.getByText('Edit Categories')).toBeInTheDocument();
      expect(
        screen.getByText(
          'Rename, merge, or split categories to organize your videos',
        ),
      ).toBeInTheDocument();
    });

    it('renders all categories with their names and video counts', () => {
      const categories = [
        createMockCategory({
          id: 'cat-1',
          name: 'Music',
          videoIds: ['v1', 'v2'],
        }),
        createMockCategory({
          id: 'cat-2',
          name: 'Gaming',
          videoIds: ['v3', 'v4', 'v5'],
        }),
      ];
      const videos = createMockVideos(5);
      render(<CategoryEditor categories={categories} videos={videos} />);

      expect(screen.getByText('Music')).toBeInTheDocument();
      expect(screen.getByText('2 videos')).toBeInTheDocument();
      expect(screen.getByText('Gaming')).toBeInTheDocument();
      expect(screen.getByText('3 videos')).toBeInTheDocument();
    });

    it('renders singular video text for 1 video', () => {
      const categories = [createMockCategory({ videoIds: ['vid-1'] })];
      const videos = createMockVideos(1);
      render(<CategoryEditor categories={categories} videos={videos} />);

      expect(screen.getByText('1 video')).toBeInTheDocument();
    });

    it('renders edit action buttons for each category', () => {
      const categories = [
        createMockCategory({ id: 'cat-1', name: 'Category A' }),
        createMockCategory({ id: 'cat-2', name: 'Category B' }),
      ];
      const videos = createMockVideos(3);
      render(<CategoryEditor categories={categories} videos={videos} />);

      // With 2 categories, merge should be enabled
      expect(screen.getAllByTitle('Rename category')).toHaveLength(2);
      expect(screen.getAllByTitle('Merge with another category')).toHaveLength(
        2,
      );
      expect(screen.getAllByTitle('Split into two categories')).toHaveLength(2);
    });
  });

  describe('rename functionality', () => {
    it('opens rename dialog when rename button is clicked', async () => {
      const categories = [createMockCategory({ name: 'Original Name' })];
      const videos = createMockVideos(3);
      render(<CategoryEditor categories={categories} videos={videos} />);

      fireEvent.click(screen.getByTitle('Rename category'));

      await waitFor(() => {
        expect(screen.getByText('Rename Category')).toBeInTheDocument();
      });
      expect(screen.getByLabelText('Category Name')).toHaveValue(
        'Original Name',
      );
    });

    it('calls onRenameCategory with new name when confirmed', async () => {
      const onRenameCategory = vi.fn();
      const categories = [
        createMockCategory({ id: 'cat-1', name: 'Original' }),
      ];
      const videos = createMockVideos(3);
      render(
        <CategoryEditor
          categories={categories}
          videos={videos}
          onRenameCategory={onRenameCategory}
        />,
      );

      fireEvent.click(screen.getByTitle('Rename category'));

      await waitFor(() => {
        expect(screen.getByLabelText('Category Name')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Category Name');
      fireEvent.change(input, { target: { value: 'New Name' } });
      fireEvent.click(screen.getByRole('button', { name: 'Rename' }));

      expect(onRenameCategory).toHaveBeenCalledWith('cat-1', 'New Name');
    });

    it('disables rename button when name is empty', async () => {
      const categories = [createMockCategory()];
      const videos = createMockVideos(3);
      render(<CategoryEditor categories={categories} videos={videos} />);

      fireEvent.click(screen.getByTitle('Rename category'));

      await waitFor(() => {
        expect(screen.getByLabelText('Category Name')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Category Name');
      fireEvent.change(input, { target: { value: '' } });

      expect(screen.getByRole('button', { name: 'Rename' })).toBeDisabled();
    });

    it('closes dialog when cancel is clicked', async () => {
      const categories = [createMockCategory()];
      const videos = createMockVideos(3);
      render(<CategoryEditor categories={categories} videos={videos} />);

      fireEvent.click(screen.getByTitle('Rename category'));

      await waitFor(() => {
        expect(screen.getByText('Rename Category')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

      await waitFor(() => {
        expect(screen.queryByText('Rename Category')).not.toBeInTheDocument();
      });
    });
  });

  describe('merge functionality', () => {
    it('opens merge dialog when merge button is clicked', async () => {
      const categories = [
        createMockCategory({ id: 'cat-1', name: 'Category A' }),
        createMockCategory({ id: 'cat-2', name: 'Category B' }),
      ];
      const videos = createMockVideos(3);
      render(<CategoryEditor categories={categories} videos={videos} />);

      const mergeButtons = screen.getAllByTitle('Merge with another category');
      fireEvent.click(mergeButtons[0]);

      await waitFor(() => {
        expect(screen.getByText('Merge Categories')).toBeInTheDocument();
      });
    });

    it('shows other categories as merge targets', async () => {
      const categories = [
        createMockCategory({
          id: 'cat-1',
          name: 'Category A',
          videoIds: ['v1'],
        }),
        createMockCategory({
          id: 'cat-2',
          name: 'Category B',
          videoIds: ['v2', 'v3'],
        }),
        createMockCategory({
          id: 'cat-3',
          name: 'Category C',
          videoIds: ['v4'],
        }),
      ];
      const videos = createMockVideos(4);
      render(<CategoryEditor categories={categories} videos={videos} />);

      const mergeButtons = screen.getAllByTitle('Merge with another category');
      fireEvent.click(mergeButtons[0]); // Click merge on Category A

      await waitFor(() => {
        expect(screen.getByText('Merge Categories')).toBeInTheDocument();
      });

      // Should show Category B and C as targets, not Category A
      expect(
        screen.getByRole('button', { name: /Category B/ }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /Category C/ }),
      ).toBeInTheDocument();
    });

    it('calls onMergeCategories when target is selected and confirmed', async () => {
      const onMergeCategories = vi.fn();
      const categories = [
        createMockCategory({ id: 'cat-1', name: 'Category A' }),
        createMockCategory({ id: 'cat-2', name: 'Category B' }),
      ];
      const videos = createMockVideos(3);
      render(
        <CategoryEditor
          categories={categories}
          videos={videos}
          onMergeCategories={onMergeCategories}
        />,
      );

      const mergeButtons = screen.getAllByTitle('Merge with another category');
      fireEvent.click(mergeButtons[0]);

      await waitFor(() => {
        expect(screen.getByText('Merge Categories')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Category B/ }));
      fireEvent.click(screen.getByRole('button', { name: 'Merge' }));

      expect(onMergeCategories).toHaveBeenCalledWith('cat-1', 'cat-2');
    });

    it('disables merge button when no target is selected', async () => {
      const categories = [
        createMockCategory({ id: 'cat-1', name: 'Category A' }),
        createMockCategory({ id: 'cat-2', name: 'Category B' }),
      ];
      const videos = createMockVideos(3);
      render(<CategoryEditor categories={categories} videos={videos} />);

      const mergeButtons = screen.getAllByTitle('Merge with another category');
      fireEvent.click(mergeButtons[0]);

      await waitFor(() => {
        expect(screen.getByText('Merge Categories')).toBeInTheDocument();
      });

      expect(screen.getByRole('button', { name: 'Merge' })).toBeDisabled();
    });

    it('disables merge button when only one category exists', () => {
      const categories = [createMockCategory()];
      const videos = createMockVideos(3);
      render(<CategoryEditor categories={categories} videos={videos} />);

      expect(
        screen.getByTitle('Need at least 2 categories to merge'),
      ).toBeDisabled();
    });
  });

  describe('split functionality', () => {
    it('opens split dialog when split button is clicked', async () => {
      const categories = [
        createMockCategory({ videoIds: ['vid-1', 'vid-2', 'vid-3'] }),
      ];
      const videos = createMockVideos(3);
      render(<CategoryEditor categories={categories} videos={videos} />);

      fireEvent.click(screen.getByTitle('Split into two categories'));

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: 'Split Category' }),
        ).toBeInTheDocument();
      });
    });

    it('shows videos from the category for selection', async () => {
      const categories = [
        createMockCategory({ videoIds: ['vid-1', 'vid-2', 'vid-3'] }),
      ];
      const videos = createMockVideos(3);
      render(<CategoryEditor categories={categories} videos={videos} />);

      fireEvent.click(screen.getByTitle('Split into two categories'));

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: 'Split Category' }),
        ).toBeInTheDocument();
      });

      expect(screen.getByText('Video 1')).toBeInTheDocument();
      expect(screen.getByText('Video 2')).toBeInTheDocument();
      expect(screen.getByText('Video 3')).toBeInTheDocument();
    });

    it('allows selecting videos for the new category', async () => {
      const categories = [
        createMockCategory({ videoIds: ['vid-1', 'vid-2', 'vid-3'] }),
      ];
      const videos = createMockVideos(3);
      render(<CategoryEditor categories={categories} videos={videos} />);

      fireEvent.click(screen.getByTitle('Split into two categories'));

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: 'Split Category' }),
        ).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText('Video 1'));
      fireEvent.click(screen.getByText('Video 2'));

      expect(
        screen.getByText('Select videos to move (2 selected)'),
      ).toBeInTheDocument();
    });

    it('calls onSplitCategory with selected videos when confirmed', async () => {
      const onSplitCategory = vi.fn();
      const categories = [
        createMockCategory({
          id: 'cat-1',
          videoIds: ['vid-1', 'vid-2', 'vid-3'],
        }),
      ];
      const videos = createMockVideos(3);
      render(
        <CategoryEditor
          categories={categories}
          videos={videos}
          onSplitCategory={onSplitCategory}
        />,
      );

      fireEvent.click(screen.getByTitle('Split into two categories'));

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: 'Split Category' }),
        ).toBeInTheDocument();
      });

      const nameInput = screen.getByLabelText('New Category Name');
      fireEvent.change(nameInput, { target: { value: 'New Category' } });

      fireEvent.click(screen.getByText('Video 1'));
      fireEvent.click(screen.getByText('Video 2'));

      // Get the submit button in the dialog footer
      const splitButtons = screen.getAllByRole('button', {
        name: 'Split Category',
      });
      const submitButton = splitButtons.find(
        (btn) =>
          !btn.hasAttribute('disabled') || btn.getAttribute('disabled') === '',
      );
      fireEvent.click(submitButton!);

      expect(onSplitCategory).toHaveBeenCalledWith('cat-1', 'New Category', [
        'vid-1',
        'vid-2',
      ]);
    });

    it('disables split button when no name or videos selected', async () => {
      const categories = [
        createMockCategory({ videoIds: ['vid-1', 'vid-2', 'vid-3'] }),
      ];
      const videos = createMockVideos(3);
      render(<CategoryEditor categories={categories} videos={videos} />);

      fireEvent.click(screen.getByTitle('Split into two categories'));

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: 'Split Category' }),
        ).toBeInTheDocument();
      });

      // Get the submit button in the dialog (the one that's not the title)
      const splitButtons = screen.getAllByRole('button', {
        name: 'Split Category',
      });
      const submitButton = splitButtons[0];

      // Initially disabled (no name, no videos)
      expect(submitButton).toBeDisabled();

      // Add name but no videos
      const nameInput = screen.getByLabelText('New Category Name');
      fireEvent.change(nameInput, { target: { value: 'New Category' } });
      expect(submitButton).toBeDisabled();

      // Select video
      fireEvent.click(screen.getByText('Video 1'));
      expect(submitButton).not.toBeDisabled();
    });

    it('disables split button when category has only one video', () => {
      const categories = [createMockCategory({ videoIds: ['vid-1'] })];
      const videos = createMockVideos(1);
      render(<CategoryEditor categories={categories} videos={videos} />);

      expect(
        screen.getByTitle('Need at least 2 videos to split'),
      ).toBeDisabled();
    });
  });

  describe('dialog interactions', () => {
    it('closes rename dialog and resets state when cancelled', async () => {
      const categories = [createMockCategory({ name: 'Original' })];
      const videos = createMockVideos(3);
      render(<CategoryEditor categories={categories} videos={videos} />);

      fireEvent.click(screen.getByTitle('Rename category'));

      await waitFor(() => {
        expect(screen.getByLabelText('Category Name')).toBeInTheDocument();
      });

      fireEvent.change(screen.getByLabelText('Category Name'), {
        target: { value: 'Changed' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

      await waitFor(() => {
        expect(screen.queryByText('Rename Category')).not.toBeInTheDocument();
      });

      // Re-open should show original name
      fireEvent.click(screen.getByTitle('Rename category'));

      await waitFor(() => {
        expect(screen.getByLabelText('Category Name')).toHaveValue('Original');
      });
    });
  });
});
