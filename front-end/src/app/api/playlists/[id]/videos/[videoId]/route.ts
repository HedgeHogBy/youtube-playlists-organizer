/**
 * Single Video in Playlist API route
 * Requirement: 7.7
 * 
 * DELETE /api/playlists/[id]/videos/[videoId] - Remove a video from a playlist
 */

import { type NextRequest, NextResponse } from 'next/server';
import { auth, type YouTubeSession } from '@/lib/next-auth';
import { removeVideoFromPlaylist, isAppError } from '@/lib/youtube';
import type { AppError } from '@/lib/types';

/**
 * Response type for DELETE /api/playlists/[id]/videos/[videoId]
 */
interface DeleteVideoResponse {
  success: boolean;
  message: string;
  playlistId: string;
  playlistItemId: string;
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
 * Route params type
 */
interface RouteParams {
  params: Promise<{ id: string; videoId: string }>;
}

/**
 * DELETE /api/playlists/[id]/videos/[videoId]
 * 
 * Removes a video from a playlist.
 * Note: The videoId parameter is actually the playlistItemId (the ID of the video's
 * entry in the playlist, not the video's own ID). This is required by YouTube API.
 * 
 * Requirement 7.7: Optionally remove videos from the original source playlist
 */
export async function DELETE(
  _request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<DeleteVideoResponse | ErrorResponse>> {
  try {
    const { id: playlistId, videoId: playlistItemId } = await params;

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

    // Validate playlist item ID (the videoId param is actually the playlistItemId)
    if (!playlistItemId || playlistItemId.trim().length === 0) {
      return NextResponse.json(
        {
          error: 'INVALID_REQUEST',
          message: 'Playlist item ID is required.',
        },
        { status: 400 }
      );
    }

    // Get the session to access the access token (Auth.js v5)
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

    // Remove the video from the playlist
    await removeVideoFromPlaylist(session.accessToken, playlistItemId);

    return NextResponse.json({
      success: true,
      message: 'Video removed from playlist successfully.',
      playlistId,
      playlistItemId,
    });
  } catch (error) {
    console.error('Error removing video from playlist:', error);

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
        message: 'An unexpected error occurred while removing the video.',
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
