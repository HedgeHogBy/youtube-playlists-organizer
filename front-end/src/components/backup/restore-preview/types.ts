// Types for RestorePreview component
// Requirements: 11.8

import type { PlaylistSnapshot, VideoMetadata } from '@/lib/types';

export interface RestorePreviewProps {
  /** The snapshot to preview */
  snapshot: PlaylistSnapshot | null;
  /** Callback when user confirms restore */
  onConfirm?: (snapshot: PlaylistSnapshot) => void;
  /** Callback when user cancels */
  onCancel?: () => void;
  /** Whether restore is in progress */
  isRestoring?: boolean;
  /** Maximum height for the video list */
  maxHeight?: number;
  /** Additional CSS classes */
  className?: string;
}

export interface ValidationStatus {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  hashValid: boolean;
}

export interface VideoPreviewItemProps {
  videoId: string;
  title: string;
  position: number;
  metadata: VideoMetadata;
}

export interface ValidationStatusDisplayProps {
  status: ValidationStatus;
}
