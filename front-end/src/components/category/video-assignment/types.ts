// Types for VideoAssignment component
// Requirements: 6.3, 6.4

import type { CategorySuggestion, Video } from '@/lib/types';

export interface VideoAssignmentProps {
  /** Array of categories with assigned videos */
  categories: CategorySuggestion[];
  /** All videos (used to resolve video IDs to Video objects) */
  videos: Video[];
  /** Callback when a video is moved between categories */
  onMoveVideo?: (
    videoId: string,
    fromCategoryId: string,
    toCategoryId: string,
  ) => void;
  /** Callback when a video is removed from categorization */
  onRemoveVideo?: (videoId: string, categoryId: string) => void;
  /** Additional CSS classes */
  className?: string;
}

export interface DragState {
  videoId: string;
  fromCategoryId: string;
}

export interface DraggableVideoCardProps {
  video: Video;
  categoryId: string;
  onDragStart: (videoId: string, categoryId: string) => void;
  onDragEnd: () => void;
  onRemove?: (videoId: string, categoryId: string) => void;
  isDragging: boolean;
}

export interface DroppableCategoryProps {
  category: CategorySuggestion;
  videos: Video[];
  dragState: DragState | null;
  onDragStart: (videoId: string, categoryId: string) => void;
  onDragEnd: () => void;
  onDrop: (categoryId: string) => void;
  onRemoveVideo?: (videoId: string, categoryId: string) => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
}
