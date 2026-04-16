/**
 * Playlists API routes
 * Requirements: 2.1, 7.1
 * 
 * GET /api/playlists - Fetch all user playlists
 * POST /api/playlists - Create a new playlist
 */

import { type NextRequest, NextResponse } from 'next/server';
import { auth, type YouTubeSession } from '@/lib/next-auth';
import { getPlaylists, createPlaylist, isAppError } from '@/lib/youtube';
import type { Playlist, AppError } from '@/lib/types';

/**
 * Response type for GET /api/playlists
 */
interface GetPlaylistsResponse {
  playlists: Playlist[];
  total: number;
}

/**
 * Response type for POST /api/playlists
 */
interface CreatePlaylistResponse {
  playlist: Playlist;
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
 * Request body for POST /api/playlists
 */
interface CreatePlaylistRequest {
  title: string;
  description?: string;
  privacyStatus?: 'public' | 'private' | 'unlisted';
}

/**
 * GET /api/playlists
 * 
 * Fetches all playlists for the authenticated user.
 * Requirement 2.1: Fetch all user playlists from YouTube API
 */
export async function GET(): Promise<NextResponse<GetPlaylistsResponse | ErrorResponse>> {
  try {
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

    // Fetch playlists from YouTube API
    const playlists = await getPlaylists(session.accessToken);

    return NextResponse.json({
      playlists,
      total: playlists.length,
    });
  } catch (error) {
    console.error('Error fetching playlists:', error);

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
        message: 'An unexpected error occurred while fetching playlists.',
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/playlists
 * 
 * Creates a new YouTube playlist.
 * Requirement 7.1: Create new YouTube playlists for each category
 */
export async function POST(request: NextRequest): Promise<NextResponse<CreatePlaylistResponse | ErrorResponse>> {
  try {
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

    // Parse request body
    let body: CreatePlaylistRequest;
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
    if (!body.title || typeof body.title !== 'string' || body.title.trim().length === 0) {
      return NextResponse.json(
        {
          error: 'INVALID_REQUEST',
          message: 'Playlist title is required.',
        },
        { status: 400 }
      );
    }

    // Validate privacy status if provided
    const validPrivacyStatuses = ['public', 'private', 'unlisted'];
    if (body.privacyStatus && !validPrivacyStatuses.includes(body.privacyStatus)) {
      return NextResponse.json(
        {
          error: 'INVALID_REQUEST',
          message: 'Invalid privacy status. Must be one of: public, private, unlisted.',
        },
        { status: 400 }
      );
    }

    // Create the playlist
    const playlist = await createPlaylist(session.accessToken, body.title, {
      description: body.description,
      privacyStatus: body.privacyStatus,
    });

    return NextResponse.json({ playlist }, { status: 201 });
  } catch (error) {
    console.error('Error creating playlist:', error);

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
        message: 'An unexpected error occurred while creating the playlist.',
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
