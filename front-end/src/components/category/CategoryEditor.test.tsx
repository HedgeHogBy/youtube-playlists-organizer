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
    it('renders header with title, description, default space-y-4, and custom className', () => {
      const categories = [createMockCategory()];
      const videos = createMockVideos(3);
      const { container } = render(
        <CategoryEditor
          categories={categories}
          videos={videos}
          className="custom-editor-class"
        />,
      );

      expect(container.firstElementChild).toHaveClass(
        'space-y-4',
        'custom-editor-class',
      );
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
    it('opens rename dialog for the specific selected category when rename button is clicked', async () => {
      const categories = [
        createMockCategory({ id: 'cat-1', name: 'First Category' }),
        createMockCategory({ id: 'cat-2', name: 'Second Category' }),
      ];
      const videos = createMockVideos(3);
      render(<CategoryEditor categories={categories} videos={videos} />);

      const renameButtons = screen.getAllByTitle('Rename category');
      fireEvent.click(renameButtons[1]);

      await waitFor(() => {
        expect(screen.getByText('Rename Category')).toBeInTheDocument();
      });
      expect(
        screen.getByText('Enter a new name for the category "Second Category"'),
      ).toBeInTheDocument();
      expect(screen.getByLabelText('Category Name')).toHaveValue(
        'Second Category',
      );
    });

    it('falls back to empty string for categoryName when selected category is removed while rename dialog is open', async () => {
      const categories = [
        createMockCategory({ id: 'cat-1', name: 'Original Name' }),
      ];
      const videos = createMockVideos(3);
      const { rerender } = render(
        <CategoryEditor categories={categories} videos={videos} />,
      );

      fireEvent.click(screen.getByTitle('Rename category'));

      await waitFor(() => {
        expect(screen.getByText('Rename Category')).toBeInTheDocument();
      });

      rerender(<CategoryEditor categories={[]} videos={videos} />);
      expect(
        screen.getByText('Enter a new name for the category ""'),
      ).toBeInTheDocument();
    });

    it('calls onRenameCategory with trimmed new name when confirmed', async () => {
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
      fireEvent.change(input, { target: { value: '  New Name  ' } });
      fireEvent.click(screen.getByRole('button', { name: 'Rename' }));

      expect(onRenameCategory).toHaveBeenCalledWith('cat-1', 'New Name');

      await waitFor(() => {
        expect(screen.queryByText('Rename Category')).not.toBeInTheDocument();
      });
    });

    it('disables rename button and guards handleRename when name is empty or only whitespace', async () => {
      const onRenameCategory = vi.fn();
      const categories = [createMockCategory()];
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
      const renameBtn = screen.getByRole('button', { name: 'Rename' });

      fireEvent.change(input, { target: { value: '' } });
      expect(renameBtn).toBeDisabled();

      fireEvent.change(input, { target: { value: '   ' } });
      expect(renameBtn).toBeDisabled();

      // Verify handleRename guard directly even if disabled attribute is bypassed
      renameBtn.removeAttribute('disabled');
      fireEvent.click(renameBtn);
      expect(onRenameCategory).not.toHaveBeenCalled();
    });

    it('closes dialog when cancel is clicked or Escape is pressed', async () => {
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

      // Reopen and close via Escape key (triggers Dialog onOpenChange(false))
      fireEvent.click(screen.getByTitle('Rename category'));
      await waitFor(() => {
        expect(screen.getByText('Rename Category')).toBeInTheDocument();
      });

      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

      await waitFor(() => {
        expect(screen.queryByText('Rename Category')).not.toBeInTheDocument();
      });
    });
  });

  describe('merge functionality', () => {
    it('opens merge dialog when merge button is clicked and falls back to empty name if category removed', async () => {
      const categories = [
        createMockCategory({ id: 'cat-1', name: 'Category A' }),
        createMockCategory({ id: 'cat-2', name: 'Category B' }),
      ];
      const videos = createMockVideos(3);
      const { rerender } = render(
        <CategoryEditor categories={categories} videos={videos} />,
      );

      const mergeButtons = screen.getAllByTitle('Merge with another category');
      fireEvent.click(mergeButtons[1]);

      await waitFor(() => {
        expect(screen.getByText('Merge Categories')).toBeInTheDocument();
      });
      expect(
        screen.getByText(/Select a category to merge "Category B" into\./),
      ).toBeInTheDocument();

      rerender(<CategoryEditor categories={[]} videos={videos} />);
      expect(
        screen.getByText(/Select a category to merge "" into\./),
      ).toBeInTheDocument();
    });

    it('shows only other categories as merge targets and applies selected/unselected styling', async () => {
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

      // Should show Category B and C as targets, and NOT Category A
      expect(
        screen.queryByRole('button', { name: /Category A/ }),
      ).not.toBeInTheDocument();
      const btnB = screen.getByRole('button', { name: /Category B/ });
      const btnC = screen.getByRole('button', { name: /Category C/ });
      expect(btnB).toBeInTheDocument();
      expect(btnC).toBeInTheDocument();

      // Initially unselected styling
      expect(btnB).toHaveClass(
        'flex',
        'w-full',
        'items-center',
        'justify-between',
        'rounded-md',
        'p-2',
        'text-left',
        'transition-colors',
        'hover:bg-muted',
      );
      expect(btnB).not.toHaveClass('bg-primary', 'text-primary-foreground');

      // Select Category B
      fireEvent.click(btnB);
      expect(btnB).toHaveClass('bg-primary', 'text-primary-foreground');
      expect(btnB).not.toHaveClass('hover:bg-muted');
      expect(btnC).toHaveClass('hover:bg-muted');
      expect(btnC).not.toHaveClass('bg-primary');
    });

    it('calls onMergeCategories when target is selected and confirmed, then closes dialog', async () => {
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

      await waitFor(() => {
        expect(screen.queryByText('Merge Categories')).not.toBeInTheDocument();
      });
    });

    it('closes merge dialog when cancel is clicked or Escape is pressed', async () => {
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

      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

      await waitFor(() => {
        expect(screen.queryByText('Merge Categories')).not.toBeInTheDocument();
      });

      // Reopen and close via Escape key
      fireEvent.click(screen.getAllByTitle('Merge with another category')[0]);
      await waitFor(() => {
        expect(screen.getByText('Merge Categories')).toBeInTheDocument();
      });

      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

      await waitFor(() => {
        expect(screen.queryByText('Merge Categories')).not.toBeInTheDocument();
      });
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
    it('opens split dialog when split button is clicked and falls back to empty name if category removed', async () => {
      const categories = [
        createMockCategory({
          id: 'cat-1',
          name: 'Cat One',
          videoIds: ['vid-1', 'vid-2'],
        }),
        createMockCategory({
          id: 'cat-2',
          name: 'Cat Two',
          videoIds: ['vid-2', 'vid-3'],
        }),
      ];
      const videos = createMockVideos(3);
      const { rerender } = render(
        <CategoryEditor categories={categories} videos={videos} />,
      );

      const splitButtons = screen.getAllByTitle('Split into two categories');
      fireEvent.click(splitButtons[1]);

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: 'Split Category' }),
        ).toBeInTheDocument();
      });
      expect(
        screen.getByText(
          'Select videos to move to a new category from "Cat Two"',
        ),
      ).toBeInTheDocument();

      rerender(<CategoryEditor categories={[]} videos={videos} />);
      expect(
        screen.getByText('Select videos to move to a new category from ""'),
      ).toBeInTheDocument();
    });

    it('shows videos from the category for selection and updates when videos prop changes', async () => {
      const categories = [
        createMockCategory({ videoIds: ['vid-1', 'vid-2', 'vid-3'] }),
      ];
      const videos = createMockVideos(3);
      const { rerender } = render(
        <CategoryEditor categories={categories} videos={videos} />,
      );

      fireEvent.click(screen.getByTitle('Split into two categories'));

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: 'Split Category' }),
        ).toBeInTheDocument();
      });

      expect(screen.getByText('Video 1')).toBeInTheDocument();
      expect(screen.getByText('Video 2')).toBeInTheDocument();
      expect(screen.getByText('Video 3')).toBeInTheDocument();

      const updatedVideos = [
        createMockVideo({ id: 'vid-1', title: 'Updated Video 1' }),
        videos[1],
        videos[2],
      ];
      rerender(
        <CategoryEditor categories={categories} videos={updatedVideos} />,
      );
      expect(screen.getByText('Updated Video 1')).toBeInTheDocument();
    });

    it('allows selecting and deselecting videos for the new category with appropriate styling', async () => {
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

      const video1Btn = screen
        .getByText('Video 1')
        .closest('button') as HTMLElement;
      const video1Checkbox = video1Btn.querySelector('div') as HTMLElement;

      // Unselected styling
      expect(video1Btn).toHaveClass(
        'flex',
        'w-full',
        'items-center',
        'gap-3',
        'rounded-md',
        'p-2',
        'text-left',
        'transition-colors',
        'hover:bg-muted',
      );
      expect(video1Btn).not.toHaveClass(
        'bg-primary',
        'text-primary-foreground',
      );
      expect(video1Checkbox).toHaveClass(
        'flex',
        'h-5',
        'w-5',
        'shrink-0',
        'items-center',
        'justify-center',
        'rounded',
        'border',
        'border-input',
      );
      expect(video1Checkbox).not.toHaveClass('border-primary-foreground');

      fireEvent.click(screen.getByText('Video 1'));
      fireEvent.click(screen.getByText('Video 2'));
      expect(
        screen.getByText('Select videos to move (2 selected)'),
      ).toBeInTheDocument();

      // Selected styling
      expect(video1Btn).toHaveClass('bg-primary', 'text-primary-foreground');
      expect(video1Btn).not.toHaveClass('hover:bg-muted');
      expect(video1Checkbox).toHaveClass(
        'border-primary-foreground',
        'bg-primary-foreground',
        'text-primary',
      );
      expect(video1Checkbox).not.toHaveClass('border-input');

      // Deselect Video 1
      fireEvent.click(screen.getByText('Video 1'));
      expect(
        screen.getByText('Select videos to move (1 selected)'),
      ).toBeInTheDocument();
      expect(video1Btn).toHaveClass('hover:bg-muted');
      expect(video1Checkbox).toHaveClass('border-input');
    });

    it('calls onSplitCategory with trimmed name and selected videos when confirmed, then resets state', async () => {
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
      fireEvent.change(nameInput, { target: { value: '  New Category  ' } });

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

      await waitFor(() => {
        expect(
          screen.queryByRole('heading', { name: 'Split Category' }),
        ).not.toBeInTheDocument();
      });

      // Re-opening split dialog shows reset input and 0 selected videos
      fireEvent.click(screen.getByTitle('Split into two categories'));
      await waitFor(() => {
        expect(screen.getByLabelText('New Category Name')).toHaveValue('');
        expect(
          screen.getByText('Select videos to move (0 selected)'),
        ).toBeInTheDocument();
      });
    });

    it('disables split button and guards handleSplit when no name, whitespace-only name, or no videos selected', async () => {
      const onSplitCategory = vi.fn();
      const categories = [
        createMockCategory({ videoIds: ['vid-1', 'vid-2', 'vid-3'] }),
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

      const splitButtons = screen.getAllByRole('button', {
        name: 'Split Category',
      });
      const submitButton = splitButtons[0];

      // Initially disabled (no name, no videos)
      expect(submitButton).toBeDisabled();

      // Whitespace only name with no videos
      const nameInput = screen.getByLabelText('New Category Name');
      fireEvent.change(nameInput, { target: { value: '    ' } });
      expect(submitButton).toBeDisabled();

      // Select video with whitespace-only name: still disabled
      fireEvent.click(screen.getByText('Video 1'));
      expect(submitButton).toBeDisabled();

      // Bypassing disabled button with whitespace-only name should be blocked by handleSplit guard
      submitButton.removeAttribute('disabled');
      fireEvent.click(submitButton);
      expect(onSplitCategory).not.toHaveBeenCalled();

      // Add valid name: now enabled
      fireEvent.change(nameInput, { target: { value: 'Valid Name' } });
      expect(submitButton).not.toBeDisabled();

      // Deselect the video: disabled again
      fireEvent.click(screen.getByText('Video 1'));
      expect(submitButton).toBeDisabled();

      // Bypassing disabled button with 0 selected videos should be blocked by handleSplit guard
      submitButton.removeAttribute('disabled');
      fireEvent.click(submitButton);
      expect(onSplitCategory).not.toHaveBeenCalled();
    });

    it('disables split button when category has only one video', () => {
      const categories = [createMockCategory({ videoIds: ['vid-1'] })];
      const videos = createMockVideos(1);
      render(<CategoryEditor categories={categories} videos={videos} />);

      expect(
        screen.getByTitle('Need at least 2 videos to split'),
      ).toBeDisabled();
    });

    it('closes split dialog when cancel is clicked or Escape is pressed', async () => {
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

      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

      await waitFor(() => {
        expect(
          screen.queryByRole('heading', { name: 'Split Category' }),
        ).not.toBeInTheDocument();
      });

      // Reopen and close via Escape key
      fireEvent.click(screen.getByTitle('Split into two categories'));
      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: 'Split Category' }),
        ).toBeInTheDocument();
      });

      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

      await waitFor(() => {
        expect(
          screen.queryByRole('heading', { name: 'Split Category' }),
        ).not.toBeInTheDocument();
      });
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
