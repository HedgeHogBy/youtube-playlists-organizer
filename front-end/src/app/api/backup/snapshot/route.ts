/**
 * Backup Snapshot API routes
 * Requirements: 11.1, 11.2
 * 
 * POST /api/backup/snapshot - Create a playlist snapshot
 */

import { type NextRequest, NextResponse } from 'next/server';

import { auth, type YouTubeSession } from '@/lib/next-auth';
import { getPlaylistVideos, isAppError } from '@/lib/youtube';
import { createPlaylistSnapshotFromData, exportSnapshot } from '@/lib/backup';
import type { PlaylistSnapshot, AppError } from '@/lib/types';

/**
 * Request body for POST /api/backup/snapshot
 */
interface CreateSnapshotRequest {
  /** Playlist ID to create snapshot for */
  playlistId: string;
  /** Playlist title for the snapshot */
  playlistTitle: string;
}

/**
 * Response type for POST /api/backup/snapshot
 */
interface CreateSnapshotResponse {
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
 * POST /api/backup/snapshot
 * 
 * Creates a playlist snapshot containing video IDs, titles, positions, and metadata.
 * Requirement 11.1: Automatically create a playlist snapshot
 * Requirement 11.2: Offer "Download Backup" option providing JSON file
 */
export async function POST(
  request: NextRequest
): Promise<NextResponse<CreateSnapshotResponse | ErrorResponse>> {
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
    let body: CreateSnapshotRequest;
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
    if (!body.playlistId || typeof body.playlistId !== 'string' || body.playlistId.trim().length === 0) {
      return NextResponse.json(
        {
          error: 'INVALID_REQUEST',
          message: 'Playlist ID is required.',
        },
        { status: 400 }
      );
    }

    if (!body.playlistTitle || typeof body.playlistTitle !== 'string') {
      return NextResponse.json(
        {
          error: 'INVALID_REQUEST',
          message: 'Playlist title is required.',
        },
        { status: 400 }
      );
    }

    // Fetch videos from the playlist
    const videos = await getPlaylistVideos(session.accessToken, body.playlistId);

    // Create the snapshot
    const snapshot = createPlaylistSnapshotFromData(
      body.playlistId,
      body.playlistTitle,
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
    console.error('Error creating snapshot:', error);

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
        message: 'An unexpected error occurred while creating the snapshot.',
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
