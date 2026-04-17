'use client';

// CategoryEditor component - Category editing functionality
// Requirements: 6.2 - Enable category renaming, merging, and splitting

import * as React from 'react';
import { cn } from '@/lib/utils';
import type { Video } from '@/lib/types';
import type { CategoryEditorProps, EditorState } from './types';
import { CategoryEditRow } from './CategoryEditRow';
import { RenameDialog } from './RenameDialog';
import { MergeDialog } from './MergeDialog';
import { SplitDialog } from './SplitDialog';

/**
 * CategoryEditor provides UI for editing categories:
 * - Renaming categories
 * - Merging two categories into one
 * - Splitting a category into two
 *
 * Requirements:
 * - 6.2: Allow renaming, merging, or splitting categories
 */
export function CategoryEditor({
  categories,
  videos,
  onRenameCategory,
  onMergeCategories,
  onSplitCategory,
  className,
}: CategoryEditorProps) {
  const [editorState, setEditorState] = React.useState<EditorState>({
    mode: null,
    selectedCategoryId: null,
    targetCategoryId: null,
    newName: '',
    selectedVideoIds: [],
  });

  // Create a map for quick video lookup by ID
  const videoMap = React.useMemo(() => {
    const map = new Map<string, Video>();
    videos.forEach((video) => map.set(video.id, video));
    return map;
  }, [videos]);

  const resetState = () => {
    setEditorState({
      mode: null,
      selectedCategoryId: null,
      targetCategoryId: null,
      newName: '',
      selectedVideoIds: [],
    });
  };

  const openRenameDialog = (categoryId: string, categoryName: string) => {
    setEditorState({
      mode: 'rename',
      selectedCategoryId: categoryId,
      targetCategoryId: null,
      newName: categoryName,
      selectedVideoIds: [],
    });
  };

  const openMergeDialog = (categoryId: string) => {
    setEditorState({
      mode: 'merge',
      selectedCategoryId: categoryId,
      targetCategoryId: null,
      newName: '',
      selectedVideoIds: [],
    });
  };

  const openSplitDialog = (categoryId: string) => {
    setEditorState({
      mode: 'split',
      selectedCategoryId: categoryId,
      targetCategoryId: null,
      newName: '',
      selectedVideoIds: [],
    });
  };

  const handleRename = () => {
    if (editorState.selectedCategoryId && editorState.newName.trim()) {
      onRenameCategory?.(
        editorState.selectedCategoryId,
        editorState.newName.trim(),
      );
      resetState();
    }
  };

  const handleMerge = () => {
    if (editorState.selectedCategoryId && editorState.targetCategoryId) {
      onMergeCategories?.(
        editorState.selectedCategoryId,
        editorState.targetCategoryId,
      );
      resetState();
    }
  };

  const handleSplit = () => {
    if (
      editorState.selectedCategoryId &&
      editorState.newName.trim() &&
      editorState.selectedVideoIds.length > 0
    ) {
      onSplitCategory?.(
        editorState.selectedCategoryId,
        editorState.newName.trim(),
        editorState.selectedVideoIds,
      );
      resetState();
    }
  };

  const toggleVideoSelection = (videoId: string) => {
    setEditorState((prev) => ({
      ...prev,
      selectedVideoIds: prev.selectedVideoIds.includes(videoId)
        ? prev.selectedVideoIds.filter((id) => id !== videoId)
        : [...prev.selectedVideoIds, videoId],
    }));
  };

  const selectedCategory = categories.find(
    (c) => c.id === editorState.selectedCategoryId,
  );
  const otherCategories = categories.filter(
    (c) => c.id !== editorState.selectedCategoryId,
  );

  // Get videos for the selected category (for split dialog)
  const selectedCategoryVideos = React.useMemo(() => {
    if (!selectedCategory) return [];
    return selectedCategory.videoIds
      .map((id) => videoMap.get(id))
      .filter((video): video is Video => video !== undefined);
  }, [selectedCategory, videoMap]);

  return (
    <div className={cn('space-y-4', className)}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Edit Categories</h2>
          <p className="text-sm text-muted-foreground">
            Rename, merge, or split categories to organize your videos
          </p>
        </div>
      </div>

      {/* Category List with Edit Actions */}
      <div className="space-y-2">
        {categories.map((category) => (
          <CategoryEditRow
            key={category.id}
            category={category}
            videoCount={category.videoIds.length}
            onRename={() => openRenameDialog(category.id, category.name)}
            onMerge={() => openMergeDialog(category.id)}
            onSplit={() => openSplitDialog(category.id)}
            canMerge={categories.length > 1}
            canSplit={category.videoIds.length > 1}
          />
        ))}
      </div>

      {/* Rename Dialog */}
      <RenameDialog
        open={editorState.mode === 'rename'}
        categoryName={selectedCategory?.name ?? ''}
        newName={editorState.newName}
        onNewNameChange={(name) =>
          setEditorState((prev) => ({ ...prev, newName: name }))
        }
        onConfirm={handleRename}
        onCancel={resetState}
      />

      {/* Merge Dialog */}
      <MergeDialog
        open={editorState.mode === 'merge'}
        sourceCategoryName={selectedCategory?.name ?? ''}
        targetCategories={otherCategories}
        selectedTargetId={editorState.targetCategoryId}
        onSelectTarget={(id) =>
          setEditorState((prev) => ({ ...prev, targetCategoryId: id }))
        }
        onConfirm={handleMerge}
        onCancel={resetState}
      />

      {/* Split Dialog */}
      <SplitDialog
        open={editorState.mode === 'split'}
        categoryName={selectedCategory?.name ?? ''}
        videos={selectedCategoryVideos}
        newCategoryName={editorState.newName}
        selectedVideoIds={editorState.selectedVideoIds}
        onNewNameChange={(name) =>
          setEditorState((prev) => ({ ...prev, newName: name }))
        }
        onToggleVideo={toggleVideoSelection}
        onConfirm={handleSplit}
        onCancel={resetState}
      />
    </div>
  );
}

export default CategoryEditor;
