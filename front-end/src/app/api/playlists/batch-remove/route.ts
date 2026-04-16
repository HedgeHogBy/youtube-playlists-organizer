// API route for batch removing videos from playlist
// Requirements: 7.7 - Remove videos from the original source playlist

import { type NextRequest, NextResponse } from 'next/server';
import { auth, type YouTubeSession } from '@/lib/next-auth';
import { removeVideosFromPlaylist } from '@/lib/youtube';

/**
 * POST /api/playlists/batch-remove
 * Removes multiple videos from a playlist
 * 
 * Request body:
 * {
 *   playlistItemIds: string[] - Array of playlist item IDs to remove
 * }
 * 
 * Response:
 * {
 *   successCount: number - Number of successfully removed videos
 *   failureCount: number - Number of failed removals
 *   results: Array<{ playlistItemId: string; success: boolean; error?: { message: string } }>
 * }
 */
export async function POST(request: NextRequest) {
  try {
    // Check authentication
    const session = await auth() as YouTubeSession | null;

    if (!session?.accessToken) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'You must be signed in to remove videos' },
        { status: 401 }
      );
    }

    // Parse request body
    const body = await request.json();
    const { playlistItemIds } = body;

    // Validate input
    if (!Array.isArray(playlistItemIds) || playlistItemIds.length === 0) {
      return NextResponse.json(
        { error: 'Invalid input', message: 'playlistItemIds must be a non-empty array' },
        { status: 400 }
      );
    }

    // Validate all IDs are strings
    if (!playlistItemIds.every((id) => typeof id === 'string' && id.trim().length > 0)) {
      return NextResponse.json(
        { error: 'Invalid input', message: 'All playlist item IDs must be non-empty strings' },
        { status: 400 }
      );
    }

    // Remove videos from playlist
    const results = await removeVideosFromPlaylist(
      session.accessToken,
      playlistItemIds
    );

    // Count successes and failures
    const successCount = results.filter((r) => r.success).length;
    const failureCount = results.filter((r) => !r.success).length;

    // Format results for response
    const formattedResults = results.map((r) => ({
      playlistItemId: r.playlistItemId,
      success: r.success,
      error: r.error ? { message: r.error.userMessage } : undefined,
    }));

    return NextResponse.json({
      successCount,
      failureCount,
      results: formattedResults,
    });
  } catch (error) {
    console.error('Batch remove error:', error);

    return NextResponse.json(
      {
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Failed to remove videos from playlist',
      },
      { status: 500 }
    );
  }
}
