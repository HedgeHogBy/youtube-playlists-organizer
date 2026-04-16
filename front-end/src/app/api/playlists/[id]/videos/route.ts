/**
 * Playlist Videos API routes
 * Requirements: 2.5, 7.3
 * 
 * GET /api/playlists/[id]/videos - Fetch videos from a playlist
 * POST /api/playlists/[id]/videos - Add videos to a playlist
 */

import { type NextRequest, NextResponse } from 'next/server';
import { auth, type YouTubeSession } from '@/lib/next-auth';
import { getPlaylistVideos, addVideoToPlaylist, addVideosToPlaylist, isAppError } from '@/lib/youtube';
import type { Video, AppError } from '@/lib/types';

/**
 * Response type for GET /api/playlists/[id]/videos
 */
interface GetVideosResponse {
  videos: Video[];
  total: number;
  playlistId: string;
}

/**
 * Response type for POST /api/playlists/[id]/videos (single video)
 */
interface AddVideoResponse {
  playlistItemId: string;
  videoId: string;
}

/**
 * Response type for POST /api/playlists/[id]/videos (batch)
 */
interface AddVideosResponse {
  results: Array<{
    videoId: string;
    playlistItemId?: string;
    error?: {
      code: string;
      message: string;
    };
  }>;
  successCount: number;
  failureCount: number;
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
 * Request body for POST /api/playlists/[id]/videos
 */
interface AddVideosRequest {
  videoId?: string;
  videoIds?: string[];
  position?: number;
}

/**
 * Route params type
 */
interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/playlists/[id]/videos
 * 
 * Fetches all videos from a specific playlist.
 * Requirement 2.5: Fetch all videos using YouTube API pagination with progress indication
 */
export async function GET(
  request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<GetVideosResponse | ErrorResponse>> {
  try {
    const { id: playlistId } = await params;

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

    // Parse optional maxResults from query params
    const searchParams = request.nextUrl.searchParams;
    const maxResultsParam = searchParams.get('maxResults');
    const maxResults = maxResultsParam ? parseInt(maxResultsParam, 10) : undefined;

    // Fetch videos from the playlist
    const videos = await getPlaylistVideos(session.accessToken, playlistId, {
      maxResults: maxResults && !isNaN(maxResults) ? maxResults : undefined,
    });

    return NextResponse.json({
      videos,
      total: videos.length,
      playlistId,
    });
  } catch (error) {
    console.error('Error fetching playlist videos:', error);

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
        message: 'An unexpected error occurred while fetching videos.',
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/playlists/[id]/videos
 * 
 * Adds one or more videos to a playlist.
 * Requirement 7.3: Add videos to their respective playlists via YouTube API
 */
export async function POST(
  request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<AddVideoResponse | AddVideosResponse | ErrorResponse>> {
  try {
    const { id: playlistId } = await params;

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
    let body: AddVideosRequest;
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

    // Handle batch add (videoIds array)
    if (body.videoIds && Array.isArray(body.videoIds)) {
      // Validate video IDs
      const validVideoIds = body.videoIds.filter(
        (id): id is string => typeof id === 'string' && id.trim().length > 0
      );

      if (validVideoIds.length === 0) {
        return NextResponse.json(
          {
            error: 'INVALID_REQUEST',
            message: 'At least one valid video ID is required.',
          },
          { status: 400 }
        );
      }

      // Add videos in batch
      const results = await addVideosToPlaylist(
        session.accessToken,
        playlistId,
        validVideoIds
      );

      // Transform results for response
      const transformedResults = results.map(result => ({
        videoId: result.videoId,
        playlistItemId: result.playlistItemId,
        error: result.error ? {
          code: result.error.code,
          message: result.error.userMessage,
        } : undefined,
      }));

      const successCount = results.filter(r => r.playlistItemId).length;
      const failureCount = results.filter(r => r.error).length;

      return NextResponse.json({
        results: transformedResults,
        successCount,
        failureCount,
      }, { status: failureCount === results.length ? 500 : (failureCount > 0 ? 207 : 201) });
    }

    // Handle single video add
    if (!body.videoId || typeof body.videoId !== 'string' || body.videoId.trim().length === 0) {
      return NextResponse.json(
        {
          error: 'INVALID_REQUEST',
          message: 'Video ID is required. Provide either videoId (string) or videoIds (array).',
        },
        { status: 400 }
      );
    }

    // Add single video
    const playlistItemId = await addVideoToPlaylist(
      session.accessToken,
      playlistId,
      body.videoId,
      { position: body.position }
    );

    return NextResponse.json({
      playlistItemId,
      videoId: body.videoId,
    }, { status: 201 });
  } catch (error) {
    console.error('Error adding video(s) to playlist:', error);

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
        message: 'An unexpected error occurred while adding video(s) to the playlist.',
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
