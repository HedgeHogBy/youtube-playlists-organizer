/**
 * Backup Snapshot by ID API routes
 * Requirements: 11.1, 11.2
 * 
 * GET /api/backup/snapshot/[id] - Get snapshot for a specific playlist
 */

import { type NextRequest, NextResponse } from 'next/server';

import { auth, type YouTubeSession } from '@/lib/next-auth';
import { getPlaylistVideos, getPlaylists, isAppError } from '@/lib/youtube';
import { createPlaylistSnapshotFromData, exportSnapshot } from '@/lib/backup';
import type { PlaylistSnapshot, AppError } from '@/lib/types';

/**
 * Response type for GET /api/backup/snapshot/[id]
 */
interface GetSnapshotResponse {
  /** The created snapshot */
  snapshot: PlaylistSnapshot;
  /** JSON string for download */
  json: string;
  /** Number of videos in the snapshot */
  videoCount: number;
}

/**
 * Error response type
 */
interface ErrorResponse {
  error: string;
  message: string;
  retryable?: boolean;
  retryAfter?: number;
}

/**
 * GET /api/backup/snapshot/[id]
 * 
 * Creates and returns a snapshot for the specified playlist.
 * Requirement 11.1: Create playlist snapshot containing video IDs, titles, positions, and metadata
 * Requirement 11.2: Offer "Download Backup" option providing JSON file
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse<GetSnapshotResponse | ErrorResponse>> {
  try {
    const { id: playlistId } = await params;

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

    // Validate playlist ID
    if (!playlistId || playlistId.trim().length === 0) {
      return NextResponse.json(
        {
          error: 'INVALID_REQUEST',
          message: 'Playlist ID is required.',
        },
        { status: 400 }
      );
    }

    // Fetch playlists to get the title
    const playlists = await getPlaylists(session.accessToken);
    const playlist = playlists.find(p => p.id === playlistId);
    
    const playlistTitle = playlist?.title || 'Unknown Playlist';

    // Fetch videos from the playlist
    const videos = await getPlaylistVideos(session.accessToken, playlistId);

    // Create the snapshot
    const snapshot = createPlaylistSnapshotFromData(
      playlistId,
      playlistTitle,
      videos
    );

    // Export to JSON for download
    const json = exportSnapshot(snapshot);

    return NextResponse.json({
      snapshot,
      json,
      videoCount: snapshot.videos.length,
    });
  } catch (error) {
    console.error('Error getting snapshot:', error);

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
        message: 'An unexpected error occurred while getting the snapshot.',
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
