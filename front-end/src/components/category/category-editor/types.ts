// Types for CategoryEditor component
// Requirements: 6.2

import type { CategorySuggestion, Video } from '@/lib/types';

export interface CategoryEditorProps {
  /** Array of categories available for editing */
  categories: CategorySuggestion[];
  /** All videos (used to resolve video IDs to Video objects) */
  videos: Video[];
  /** Callback when a category is renamed */
  onRenameCategory?: (categoryId: string, newName: string) => void;
  /** Callback when categories are merged */
  onMergeCategories?: (sourceId: string, targetId: string) => void;
  /** Callback when a category is split */
  onSplitCategory?: (
    categoryId: string,
    newCategoryName: string,
    videoIds: string[],
  ) => void;
  /** Additional CSS classes */
  className?: string;
}

export type EditorMode = 'rename' | 'merge' | 'split' | null;

export interface EditorState {
  mode: EditorMode;
  selectedCategoryId: string | null;
  targetCategoryId: string | null;
  newName: string;
  selectedVideoIds: string[];
}

export interface RenameDialogProps {
  open: boolean;
  categoryName: string;
  newName: string;
  onNewNameChange: (name: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export interface MergeDialogProps {
  open: boolean;
  sourceCategoryName: string;
  targetCategories: CategorySuggestion[];
  selectedTargetId: string | null;
  onSelectTarget: (categoryId: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export interface SplitDialogProps {
  open: boolean;
  categoryName: string;
  videos: Video[];
  newCategoryName: string;
  selectedVideoIds: string[];
  onNewNameChange: (name: string) => void;
  onToggleVideo: (videoId: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export interface CategoryEditRowProps {
  category: CategorySuggestion;
  videoCount: number;
  onRename: () => void;
  onMerge: () => void;
  onSplit: () => void;
  canMerge: boolean;
  canSplit: boolean;
}
