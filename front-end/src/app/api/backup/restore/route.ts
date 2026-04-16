/**
 * Backup Restore API routes
 * Requirements: 11.7, 11.8
 * 
 * POST /api/backup/restore - Restore from uploaded snapshot
 */

import { type NextRequest, NextResponse } from 'next/server';

import { auth, type YouTubeSession } from '@/lib/next-auth';
import { 
  safeImportSnapshot, 
} from '@/lib/backup';
import { 
  createPlaylist, 
  addVideoToPlaylist, 
  isAppError 
} from '@/lib/youtube';
import type { PlaylistSnapshot, AppError } from '@/lib/types';

/**
 * Request body for POST /api/backup/restore
 */
interface RestoreRequest {
  /** JSON string of the snapshot to restore */
  snapshotJson: string;
  /** Whether to only validate without executing (preview mode) */
  previewOnly?: boolean;
  /** Optional new playlist title (defaults to original title with " (Restored)" suffix) */
  newPlaylistTitle?: string;
}

/**
 * Response type for POST /api/backup/restore (preview mode)
 */
interface RestorePreviewResponse {
  /** Whether the snapshot is valid */
  valid: boolean;
  /** Validation errors if any */
  errors: string[];
  /** The parsed snapshot (if valid) */
  snapshot: PlaylistSnapshot | null;
  /** Number of videos to restore */
  videoCount: number;
  /** Preview mode indicator */
  preview: true;
}

/**
 * Response type for POST /api/backup/restore (execute mode)
 */
interface RestoreExecuteResponse {
  /** Whether restoration was successful */
  success: boolean;
  /** The created playlist ID */
  playlistId: string;
  /** The created playlist URL */
  playlistUrl: string;
  /** Number of videos restored */
  videosRestored: number;
  /** Videos that failed to restore */
  failedVideos: Array<{
    videoId: string;
    title: string;
    error: string;
  }>;
  /** Preview mode indicator */
  preview: false;
}

/**
 * Error response type
 */
interface ErrorResponse {
  error: string;
  message: string;
  validationErrors?: string[];
  retryable?: boolean;
  retryAfter?: number;
}

/**
 * POST /api/backup/restore
 * 
 * Validates and optionally restores a playlist from a JSON snapshot.
 * Requirement 11.7: Provide "Import Backup" option to upload JSON snapshot
 * Requirement 11.8: Validate JSON structure and display preview before execution
 */
export async function POST(
  request: NextRequest
): Promise<NextResponse<RestorePreviewResponse | RestoreExecuteResponse | ErrorResponse>> {
  try {
    // Get the session to access the access token
    const session = await auth() as YouTubeSession | null;
    
    if (!session?.accessToken) {
      return NextResponse.json(
        {
          error: 'UNAUTHORIZED',
          message: 'Authentication required. Please sign in with YouTube.',
        },
        { status: 401 }
      );
    }

    // Check for refresh error
    if (session.error === 'RefreshAccessTokenError') {
      return NextResponse.json(
        {
          error: 'AUTH_EXPIRED',
          message: 'Your session has expired. Please sign in again.',
        },
        { status: 401 }
      );
    }

    // Parse request body
    let body: RestoreRequest;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          error: 'INVALID_REQUEST',
          message: 'Invalid request body. Expected JSON.',
        },
        { status: 400 }
      );
    }

    // Validate required fields
    if (!body.snapshotJson || typeof body.snapshotJson !== 'string') {
      return NextResponse.json(
        {
          error: 'INVALID_REQUEST',
          message: 'Snapshot JSON is required.',
        },
        { status: 400 }
      );
    }

    // Parse and validate the snapshot
    const { snapshot, validation } = safeImportSnapshot(body.snapshotJson);

    // If preview mode or validation failed, return validation result
    if (body.previewOnly || !validation.valid) {
      return NextResponse.json({
        valid: validation.valid,
        errors: validation.errors,
        snapshot,
        videoCount: snapshot?.videos.length ?? 0,
        preview: true as const,
      });
    }

    // Execute restoration
    if (!snapshot) {
      return NextResponse.json(
        {
          error: 'INVALID_SNAPSHOT',
          message: 'Snapshot validation failed.',
          validationErrors: validation.errors,
        },
        { status: 400 }
      );
    }

    // Create new playlist
    const playlistTitle = body.newPlaylistTitle || `${snapshot.playlistTitle} (Restored)`;
    const newPlaylist = await createPlaylist(session.accessToken, playlistTitle, {
      description: `Restored from backup created on ${snapshot.createdAt}`,
    });

    // Add videos to the playlist
    const failedVideos: Array<{ videoId: string; title: string; error: string }> = [];
    let videosRestored = 0;

    // Sort videos by position to maintain order
    const sortedVideos = [...snapshot.videos].sort((a, b) => a.position - b.position);

    for (const video of sortedVideos) {
      try {
        await addVideoToPlaylist(session.accessToken, newPlaylist.id, video.videoId);
        videosRestored++;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        failedVideos.push({
          videoId: video.videoId,
          title: video.title,
          error: errorMessage,
        });
      }
    }

    return NextResponse.json({
      success: failedVideos.length === 0,
      playlistId: newPlaylist.id,
      playlistUrl: `https://www.youtube.com/playlist?list=${newPlaylist.id}`,
      videosRestored,
      failedVideos,
      preview: false as const,
    });
  } catch (error) {
    console.error('Error restoring snapshot:', error);

    if (isAppError(error)) {
      const appError = error as AppError;
      return NextResponse.json(
        {
          error: appError.code,
          message: appError.userMessage,
          retryable: appError.retryable,
          retryAfter: appError.retryAfter,
        },
        { status: getStatusCodeForError(appError) }
      );
    }

    return NextResponse.json(
      {
        error: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred while restoring the snapshot.',
      },
      { status: 500 }
    );
  }
}

/**
 * Maps AppError codes to HTTP status codes
 */
function getStatusCodeForError(error: AppError): number {
  switch (error.code) {
    case 'AUTH_EXPIRED':
    case 'AUTH_REVOKED':
      return 401;
    case 'YOUTUBE_QUOTA':
    case 'YOUTUBE_RATE_LIMIT':
      return 429;
    case 'NETWORK_ERROR':
      return 503;
    default:
      return 500;
  }
}
