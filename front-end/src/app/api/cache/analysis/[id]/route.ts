/**
 * Analysis Cache API routes
 * Requirements: 11.4, 11.5, 11.9
 * 
 * GET /api/cache/analysis/[id] - Get cached analysis for a playlist
 */

import { type NextRequest, NextResponse } from 'next/server';

import { auth, type YouTubeSession } from '@/lib/next-auth';
import { 
  getCachedAnalysisByPlaylistId,
  isExpired,
  getCacheAgeInDays,
  getDaysUntilExpiration,
  getCacheStatus,
} from '@/lib/cache';
import type { AnalysisCache, CategorySuggestion } from '@/lib/types';

/**
 * Response type for GET /api/cache/analysis/[id]
 */
interface GetCacheResponse {
  /** Whether cache exists for this playlist */
  exists: boolean;
  /** Whether the cache has expired (older than 30 days) */
  expired: boolean;
  /** Whether the content hash matches (if provided) */
  contentHashMatch: boolean;
  /** The cached analysis (if exists) */
  cache: AnalysisCache | null;
  /** Categories from the cache (if exists and not expired) */
  categories: CategorySuggestion[] | null;
  /** Age of the cache in days */
  ageInDays: number | null;
  /** Days until cache expires (negative if expired) */
  daysUntilExpiration: number | null;
}

/**
 * Error response type
 */
interface ErrorResponse {
  error: string;
  message: string;
}

/**
 * GET /api/cache/analysis/[id]
 * 
 * Retrieves cached analysis for a playlist.
 * Requirement 11.4: Cache categorization results keyed by playlist ID and content hash
 * Requirement 11.5: Offer to restore cached analysis results
 * Requirement 11.9: Prompt user to refresh if cache is older than 30 days
 * 
 * Query parameters:
 * - contentHash: Optional content hash to match against cached data
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse<GetCacheResponse | ErrorResponse>> {
  try {
    const { id: playlistId } = await params;

    // Get the session to verify authentication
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

    // Get optional content hash from query params
    const { searchParams } = new URL(request.url);
    const contentHash = searchParams.get('contentHash');

    // Get cache status
    if (contentHash) {
      // If content hash provided, use getCacheStatus for comprehensive info
      const status = getCacheStatus(playlistId, contentHash);
      
      return NextResponse.json({
        exists: status.exists,
        expired: status.expired,
        contentHashMatch: status.contentHashMatch,
        cache: status.cache,
        categories: status.cache && !status.expired ? status.cache.categories : null,
        ageInDays: status.ageInDays,
        daysUntilExpiration: status.daysUntilExpiration,
      });
    }

    // If no content hash, try to find any cache for this playlist
    const cache = getCachedAnalysisByPlaylistId(playlistId);

    if (!cache) {
      return NextResponse.json({
        exists: false,
        expired: false,
        contentHashMatch: false,
        cache: null,
        categories: null,
        ageInDays: null,
        daysUntilExpiration: null,
      });
    }

    const expired = isExpired(cache);
    const ageInDays = getCacheAgeInDays(cache);
    const daysUntilExpiration = getDaysUntilExpiration(cache);

    return NextResponse.json({
      exists: true,
      expired,
      contentHashMatch: false, // No content hash provided to match
      cache,
      categories: !expired ? cache.categories : null,
      ageInDays,
      daysUntilExpiration,
    });
  } catch (error) {
    console.error('Error getting cached analysis:', error);

    return NextResponse.json(
      {
        error: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred while retrieving cached analysis.',
      },
      { status: 500 }
    );
  }
}
