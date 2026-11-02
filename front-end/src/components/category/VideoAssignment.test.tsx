// VideoAssignment component tests
// Requirements: 6.3, 6.4

import { render, screen, fireEvent, createEvent } from '@testing-library/react';
import { VideoAssignment } from './VideoAssignment';
import { DroppableCategory } from './video-assignment/DroppableCategory';
import { DraggableVideoCard } from './video-assignment/DraggableVideoCard';
import { formatDuration } from './video-assignment/utils';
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

describe('formatDuration utility', () => {
  it('formats multi-digit hours, minutes, and seconds', () => {
    expect(formatDuration('PT12H5M3S')).toBe('12:05:03');
    expect(formatDuration('PT1H23M45S')).toBe('1:23:45');
  });

  it('formats durations without minutes or hours', () => {
    expect(formatDuration('PT45S')).toBe('0:45');
    expect(formatDuration('PT5S')).toBe('0:05');
    expect(formatDuration('PT1H5S')).toBe('1:00:05');
    expect(formatDuration('PT5M3S')).toBe('5:03');
  });

  it('returns 0:00 for non-matching ISO duration string', () => {
    expect(formatDuration('INVALID')).toBe('0:00');
  });
});

describe('DraggableVideoCard', () => {
  it('applies base, cursor, hover, and dragging classes and aria-label', () => {
    const onDragStart = vi.fn();
    const onDragEnd = vi.fn();
    const { rerender } = render(
      <DraggableVideoCard
        video={mockVideos[0]}
        categoryId="cat1"
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        isDragging={false}
      />,
    );

    const card = screen.getByRole('listitem');
    expect(card).toHaveAttribute(
      'aria-label',
      'Introduction to React, drag to reassign',
    );
    expect(card).toHaveClass(
      'group',
      'relative',
      'flex',
      'items-center',
      'gap-3',
      'rounded-lg',
      'border',
      'bg-card',
      'p-2',
      'transition-all',
      'duration-200',
      'cursor-grab',
      'active:cursor-grabbing',
      'hover:shadow-md',
      'hover:border-primary/50',
    );
    expect(card).not.toHaveClass('opacity-50', 'scale-95');

    rerender(
      <DraggableVideoCard
        video={mockVideos[0]}
        categoryId="cat1"
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        isDragging
      />,
    );
    expect(card).toHaveClass('opacity-50', 'scale-95');
  });

  it('sets dataTransfer payload on dragStart and stops propagation on remove click', () => {
    const onDragStart = vi.fn();
    const onDragEnd = vi.fn();
    const onRemove = vi.fn();
    const onParentClick = vi.fn();
    const setData = vi.fn();

    render(
      <div onClick={onParentClick}>
        <DraggableVideoCard
          video={mockVideos[0]}
          categoryId="cat1"
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onRemove={onRemove}
          isDragging={false}
        />
      </div>,
    );

    const card = screen.getByRole('listitem');
    const dataTransfer = { effectAllowed: 'none', setData };
    fireEvent.dragStart(card, { dataTransfer });

    expect(dataTransfer.effectAllowed).toBe('move');
    expect(setData).toHaveBeenCalledWith(
      'text/plain',
      JSON.stringify({ videoId: 'video1', categoryId: 'cat1' }),
    );
    expect(onDragStart).toHaveBeenCalledWith('video1', 'cat1');

    fireEvent.dragEnd(card);
    expect(onDragEnd).toHaveBeenCalled();

    const removeBtn = screen.getByRole('button', {
      name: /Remove Introduction to React from category/i,
    });
    fireEvent.click(removeBtn);
    expect(onRemove).toHaveBeenCalledWith('video1', 'cat1');
    expect(onParentClick).not.toHaveBeenCalled();
  });
});

describe('DroppableCategory', () => {
  it('handles dragOver, dragLeave, and drop when dragState is null or from same category vs different category', () => {
    const onDragStart = vi.fn();
    const onDragEnd = vi.fn();
    const onDrop = vi.fn();
    const onToggleExpand = vi.fn();

    // 1. Render empty category with dragState = null
    const { container, rerender } = render(
      <DroppableCategory
        category={mockCategories[2]}
        videos={[]}
        dragState={null}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDrop={onDrop}
        isExpanded
        onToggleExpand={onToggleExpand}
      />,
    );

    const rootContainer = container.firstElementChild as HTMLElement;
    const chevronSvg = rootContainer.querySelector('button svg') as SVGElement;
    expect(chevronSvg).toHaveClass(
      'h-4',
      'w-4',
      'transition-transform',
      'rotate-90',
    );

    expect(rootContainer).not.toHaveClass('border-dashed', 'border-primary');
    const emptyDropZone = screen.getByText('Drag videos here to assign')
      .parentElement as HTMLElement;
    expect(emptyDropZone).toHaveClass(
      'flex',
      'flex-col',
      'items-center',
      'justify-center',
      'rounded-lg',
      'border',
      'border-dashed',
      'p-8',
      'text-center',
    );
    expect(emptyDropZone).not.toHaveClass('border-primary', 'bg-primary/10');

    // dragOver when dragState is null: prevents default, does NOT set isDragOver
    const dtNull = { dropEffect: 'none' };
    const dragOverNullAllowed = fireEvent.dragOver(rootContainer, {
      dataTransfer: dtNull,
    });
    expect(dragOverNullAllowed).toBe(false); // preventDefault called
    expect(dtNull.dropEffect).toBe('move');
    expect(screen.getByText('Drag videos here to assign')).toBeInTheDocument();

    // drop when dragState is null: prevents default, does NOT call onDrop
    const dropNullAllowed = fireEvent.drop(rootContainer);
    expect(dropNullAllowed).toBe(false); // preventDefault called
    expect(onDrop).not.toHaveBeenCalled();

    // 2. Rerender with dragState from SAME category (cat3)
    rerender(
      <DroppableCategory
        category={mockCategories[2]}
        videos={[]}
        dragState={{ videoId: 'video1', fromCategoryId: 'cat3' }}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDrop={onDrop}
        isExpanded
        onToggleExpand={onToggleExpand}
      />,
    );

    expect(rootContainer).not.toHaveClass('border-dashed', 'border-primary');
    fireEvent.dragOver(rootContainer, { dataTransfer: { dropEffect: 'none' } });
    expect(screen.getByText('Drag videos here to assign')).toBeInTheDocument();
    fireEvent.drop(rootContainer);
    expect(onDrop).not.toHaveBeenCalled();

    // 3. Rerender with dragState from DIFFERENT category (cat1)
    rerender(
      <DroppableCategory
        category={mockCategories[2]}
        videos={[]}
        dragState={{ videoId: 'video1', fromCategoryId: 'cat1' }}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDrop={onDrop}
        isExpanded
        onToggleExpand={onToggleExpand}
      />,
    );

    // Valid drop target before dragOver: has border-dashed
    expect(rootContainer).toHaveClass('border-dashed');
    expect(rootContainer).not.toHaveClass('border-primary');

    // dragOver activates isDragOver
    fireEvent.dragOver(rootContainer, { dataTransfer: { dropEffect: 'none' } });
    expect(rootContainer).toHaveClass(
      'border-primary',
      'border-2',
      'bg-primary/5',
    );
    expect(rootContainer).not.toHaveClass('border-dashed');
    expect(screen.getByText('Drop video here')).toBeInTheDocument();
    expect(screen.getByText('Drop video here').parentElement).toHaveClass(
      'border-primary',
      'bg-primary/10',
    );

    // dragLeave into a child element inside rootContainer should NOT reset isDragOver
    const heading = screen.getByText('Empty Category');
    const leaveInsideEvent = createEvent.dragLeave(rootContainer);
    Object.defineProperty(leaveInsideEvent, 'relatedTarget', {
      value: heading,
    });
    fireEvent(rootContainer, leaveInsideEvent);
    expect(rootContainer).toHaveClass('border-primary');
    expect(screen.getByText('Drop video here')).toBeInTheDocument();

    // dragLeave to outside element resets isDragOver to false
    const leaveOutsideEvent = createEvent.dragLeave(rootContainer);
    Object.defineProperty(leaveOutsideEvent, 'relatedTarget', {
      value: document.body,
    });
    fireEvent(rootContainer, leaveOutsideEvent);
    expect(rootContainer).not.toHaveClass('border-primary');
    expect(rootContainer).toHaveClass('border-dashed');
    expect(screen.getByText('Drag videos here to assign')).toBeInTheDocument();

    // dragOver again and drop resets isDragOver to false and calls onDrop
    fireEvent.dragOver(rootContainer, { dataTransfer: { dropEffect: 'none' } });
    expect(screen.getByText('Drop video here')).toBeInTheDocument();
    fireEvent.drop(rootContainer);
    expect(onDrop).toHaveBeenCalledWith('cat3');
    expect(screen.getByText('Drag videos here to assign')).toBeInTheDocument();
    expect(rootContainer).not.toHaveClass('border-primary');

    // 4. Rerender collapsed to verify chevron does not have rotate-90
    rerender(
      <DroppableCategory
        category={mockCategories[2]}
        videos={[]}
        dragState={null}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDrop={onDrop}
        isExpanded={false}
        onToggleExpand={onToggleExpand}
      />,
    );
    expect(chevronSvg).toHaveClass('h-4', 'w-4', 'transition-transform');
    expect(chevronSvg).not.toHaveClass('rotate-90');
  });
});

describe('VideoAssignment', () => {
  describe('rendering', () => {
    it('renders all categories with default and custom className', () => {
      const { container } = render(
        <VideoAssignment
          categories={mockCategories}
          videos={mockVideos}
          className="custom-assignment-class"
        />,
      );

      expect(container.firstElementChild).toHaveClass(
        'space-y-4',
        'custom-assignment-class',
      );
      expect(screen.getByText('Programming')).toBeInTheDocument();
      expect(screen.getByText('Cooking')).toBeInTheDocument();
      expect(screen.getByText('Empty Category')).toBeInTheDocument();
    });

    it('displays video count for each category and filters out missing video IDs', () => {
      const categoriesWithMissing: CategorySuggestion[] = [
        {
          id: 'cat1',
          name: 'Programming',
          videoIds: ['video1', 'video2', 'missing-video-id'],
          confidence: 0.9,
        },
        mockCategories[1],
        mockCategories[2],
      ];
      render(
        <VideoAssignment
          categories={categoriesWithMissing}
          videos={mockVideos}
        />,
      );

      expect(screen.getByText('2 videos')).toBeInTheDocument();
      expect(screen.getByText('1 video')).toBeInTheDocument();
      expect(screen.getByText('0 videos')).toBeInTheDocument();
    });

    it('shows total videos and categories in summary and updates when props change', () => {
      const { rerender } = render(
        <VideoAssignment categories={mockCategories} videos={mockVideos} />,
      );

      expect(screen.getByText('3 categories')).toBeInTheDocument();
      expect(screen.getByText('3 videos assigned')).toBeInTheDocument();

      const updatedVideos = [
        { ...mockVideos[0], title: 'Updated React Video' },
        mockVideos[1],
        mockVideos[2],
      ];
      const updatedCategories = [
        { ...mockCategories[0], videoIds: ['video1'] },
        mockCategories[1],
      ];
      rerender(
        <VideoAssignment
          categories={updatedCategories}
          videos={updatedVideos}
        />,
      );

      expect(screen.getByText('2 categories')).toBeInTheDocument();
      expect(screen.getByText('2 videos assigned')).toBeInTheDocument();
      expect(screen.getByText('Updated React Video')).toBeInTheDocument();
    });

    it('shows empty state when no categories with default and custom classes', () => {
      const { container } = render(
        <VideoAssignment
          categories={[]}
          videos={mockVideos}
          className="empty-assignment-class"
        />,
      );

      expect(container.firstElementChild).toHaveClass(
        'flex',
        'flex-col',
        'items-center',
        'justify-center',
        'rounded-lg',
        'border',
        'border-dashed',
        'p-12',
        'text-center',
        'empty-assignment-class',
      );
      expect(screen.getByText('No categories yet')).toBeInTheDocument();
    });

    it('shows existing playlist badge for matching categories', () => {
      render(
        <VideoAssignment categories={mockCategories} videos={mockVideos} />,
      );

      expect(screen.getByText('Existing Playlist')).toBeInTheDocument();
    });

    it('displays confidence percentage for each category', () => {
      render(
        <VideoAssignment categories={mockCategories} videos={mockVideos} />,
      );

      expect(screen.getByText('90%')).toBeInTheDocument();
      expect(screen.getByText('85%')).toBeInTheDocument();
      expect(screen.getByText('70%')).toBeInTheDocument();
    });
  });

  describe('expand/collapse functionality', () => {
    it('expands only first 3 categories by default when more than 3 categories exist', () => {
      const fourCategories: CategorySuggestion[] = [
        ...mockCategories,
        {
          id: 'cat4',
          name: 'Fourth Category',
          videoIds: ['video3'],
          confidence: 0.6,
        },
      ];
      render(
        <VideoAssignment categories={fourCategories} videos={mockVideos} />,
      );

      expect(screen.getByText('Programming').closest('button')).toHaveAttribute(
        'aria-expanded',
        'true',
      );
      expect(screen.getByText('Cooking').closest('button')).toHaveAttribute(
        'aria-expanded',
        'true',
      );
      expect(
        screen.getByText('Empty Category').closest('button'),
      ).toHaveAttribute('aria-expanded', 'true');
      expect(
        screen.getByText('Fourth Category').closest('button'),
      ).toHaveAttribute('aria-expanded', 'false');
    });

    it('toggles category expansion off and back on when clicked', () => {
      render(
        <VideoAssignment categories={mockCategories} videos={mockVideos} />,
      );

      const programmingHeader = screen.getByRole('button', {
        name: /Programming/i,
      });
      // Click to collapse Programming category
      fireEvent.click(programmingHeader);
      expect(
        screen.queryByText('Introduction to React'),
      ).not.toBeInTheDocument();

      // Click again to expand Programming category
      fireEvent.click(programmingHeader);
      expect(screen.getByText('Introduction to React')).toBeInTheDocument();
    });

    it('collapses all categories and then expands all categories', () => {
      render(
        <VideoAssignment categories={mockCategories} videos={mockVideos} />,
      );

      const collapseAllButton = screen.getByRole('button', {
        name: /Collapse All/i,
      });
      fireEvent.click(collapseAllButton);

      // No videos should be visible
      expect(
        screen.queryByText('Introduction to React'),
      ).not.toBeInTheDocument();
      expect(screen.queryByText('Cooking Pasta')).not.toBeInTheDocument();

      const expandAllButton = screen.getByRole('button', {
        name: /Expand All/i,
      });
      fireEvent.click(expandAllButton);

      // All categories should be expanded again
      expect(screen.getByText('Introduction to React')).toBeInTheDocument();
      expect(screen.getByText('Cooking Pasta')).toBeInTheDocument();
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
        />,
      );

      // Find and click the remove button for the first video
      const removeButtons = screen.getAllByRole('button', {
        name: /Remove.*from category/i,
      });
      fireEvent.click(removeButtons[0]);

      expect(onRemoveVideo).toHaveBeenCalledWith('video1', 'cat1');
    });
  });

  describe('drag and drop (Requirement 6.3)', () => {
    it('makes video cards draggable and resets dragState on dragEnd', () => {
      render(
        <VideoAssignment categories={mockCategories} videos={mockVideos} />,
      );

      const videoCards = screen.getAllByRole('listitem');
      const firstVideoCard = videoCards[0];
      const secondVideoCard = videoCards[1];
      expect(firstVideoCard).toHaveAttribute('draggable', 'true');

      fireEvent.dragStart(firstVideoCard, {
        dataTransfer: {
          effectAllowed: 'move',
          setData: vi.fn(),
        },
      });

      // Only the dragged video has dragging styles
      expect(firstVideoCard).toHaveClass('opacity-50', 'scale-95');
      expect(secondVideoCard).not.toHaveClass('opacity-50', 'scale-95');

      const cookingContainer = screen
        .getByText('Cooking')
        .closest('.rounded-lg') as HTMLElement;
      expect(cookingContainer).toHaveClass('border-dashed');

      // Drag end clears dragState
      fireEvent.dragEnd(firstVideoCard);
      expect(firstVideoCard).not.toHaveClass('opacity-50', 'scale-95');
      expect(cookingContainer).not.toHaveClass('border-dashed');
    });

    it('calls onMoveVideo and resets dragState when video is dropped on different category', () => {
      const onMoveVideo = vi.fn();

      render(
        <VideoAssignment
          categories={mockCategories}
          videos={mockVideos}
          onMoveVideo={onMoveVideo}
        />,
      );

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

      expect(firstVideoCard).toHaveClass('opacity-50');

      // Find the Cooking category drop container (different category)
      const cookingHeading = screen.getByText('Cooking');
      const cookingContainer = cookingHeading.closest(
        '.rounded-lg',
      ) as HTMLElement;
      expect(cookingContainer).toBeTruthy();

      // While dragging, other categories become valid drop targets (dashed border)
      expect(cookingContainer).toHaveClass('border-dashed');
      expect(cookingContainer).not.toHaveClass('border-primary');

      // Simulate drag over - activates active drop indicator
      const dataTransfer = { dropEffect: 'none' };
      fireEvent.dragOver(cookingContainer, {
        dataTransfer,
      });

      expect(dataTransfer.dropEffect).toBe('move');
      expect(cookingContainer).toHaveClass('border-primary');
      expect(cookingContainer).toHaveClass('border-2');

      // Simulate drag leave - resets active drop indicator back to dashed
      fireEvent.dragLeave(cookingContainer, {
        relatedTarget: document.body,
      });

      expect(cookingContainer).not.toHaveClass('border-primary');
      expect(cookingContainer).toHaveClass('border-dashed');

      // Drag over again and drop
      fireEvent.dragOver(cookingContainer, {
        dataTransfer: { dropEffect: 'none' },
      });
      expect(cookingContainer).toHaveClass('border-primary');

      fireEvent.drop(cookingContainer);

      expect(onMoveVideo).toHaveBeenCalledWith('video1', 'cat1', 'cat2');
      expect(cookingContainer).not.toHaveClass(
        'border-primary',
        'border-dashed',
      );
      expect(firstVideoCard).not.toHaveClass('opacity-50');
    });

    it('does not call onMoveVideo when dropping on same category', () => {
      const onMoveVideo = vi.fn();

      render(
        <VideoAssignment
          categories={mockCategories}
          videos={mockVideos}
          onMoveVideo={onMoveVideo}
        />,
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
      const programmingCategory = screen
        .getByText('Programming')
        .closest('.rounded-lg') as HTMLElement;

      // Simulate drop on same category
      fireEvent.drop(programmingCategory);

      expect(onMoveVideo).not.toHaveBeenCalled();
    });
  });

  describe('video display', () => {
    it('displays video thumbnails', () => {
      render(
        <VideoAssignment categories={mockCategories} videos={mockVideos} />,
      );

      const thumbnails = screen.getAllByRole('img');
      expect(thumbnails.length).toBeGreaterThan(0);
    });

    it('displays video titles', () => {
      render(
        <VideoAssignment categories={mockCategories} videos={mockVideos} />,
      );

      expect(screen.getByText('Introduction to React')).toBeInTheDocument();
      expect(screen.getByText('Advanced TypeScript')).toBeInTheDocument();
    });

    it('displays channel names', () => {
      render(
        <VideoAssignment categories={mockCategories} videos={mockVideos} />,
      );

      expect(screen.getByText('Tech Channel')).toBeInTheDocument();
      expect(screen.getByText('Code Academy')).toBeInTheDocument();
    });

    it('formats and displays video duration', () => {
      render(
        <VideoAssignment categories={mockCategories} videos={mockVideos} />,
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
        <VideoAssignment categories={mockCategories} videos={mockVideos} />,
      );

      // Empty Category is the 3rd category and is expanded by default
      // The drop zone message should be visible
      expect(
        screen.getByText('Drag videos here to assign'),
      ).toBeInTheDocument();
    });
  });
});
