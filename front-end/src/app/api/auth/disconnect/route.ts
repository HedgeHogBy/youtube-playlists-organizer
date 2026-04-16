/**
 * Account disconnect API route
 * Requirements: 1.6, 10.5
 * 
 * POST /api/auth/disconnect - Disconnects user's YouTube account
 * 
 * This route:
 * - Revokes OAuth tokens via YouTube/Google API (Requirement 1.6)
 * - Clears all stored credentials (Requirement 10.5)
 * - Redirects to landing page with confirmation
 */

import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  TOKEN_COOKIE_NAME,
  deserializeFromCookie,
  decryptTokenPair,
} from '@/lib/auth';

/**
 * Response type for disconnect operation
 */
interface DisconnectResponse {
  success: boolean;
  message: string;
}

/**
 * Error response type
 */
interface ErrorResponse {
  error: string;
  message: string;
}

/**
 * Revokes an OAuth token via Google's revocation endpoint
 * Requirement 1.6: Revoke OAuth tokens via YouTube API
 * 
 * @param token - The access token or refresh token to revoke
 * @returns true if revocation was successful
 */
async function revokeToken(token: string): Promise<boolean> {
  try {
    const response = await fetch(
      `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    );

    // Google returns 200 on success, or 400 if token is already invalid/revoked
    // Both cases are acceptable for our purposes
    return response.ok || response.status === 400;
  } catch (error) {
    console.error('Token revocation error:', error);
    return false;
  }
}

/**
 * Clears all authentication-related cookies
 * Requirement 10.5: Delete all stored credentials immediately
 */
async function clearAuthCookies(): Promise<void> {
  const cookieStore = await cookies();

  // Clear the main token cookie
  cookieStore.delete(TOKEN_COOKIE_NAME);

  // Clear any NextAuth.js related cookies
  const nextAuthCookies = [
    'next-auth.session-token',
    'next-auth.csrf-token',
    'next-auth.callback-url',
    '__Secure-next-auth.session-token',
    '__Secure-next-auth.csrf-token',
    '__Secure-next-auth.callback-url',
    '__Host-next-auth.csrf-token',
  ];

  for (const cookieName of nextAuthCookies) {
    cookieStore.delete(cookieName);
  }
}

/**
 * POST /api/auth/disconnect
 * 
 * Disconnects the user's YouTube account by:
 * 1. Revoking OAuth tokens via Google API
 * 2. Clearing all stored credentials
 * 3. Returning success response
 * 
 * Requirements: 1.6, 10.5
 */
export async function POST(): Promise<NextResponse<DisconnectResponse | ErrorResponse>> {
  try {
    const cookieStore = await cookies();
    const tokenCookie = cookieStore.get(TOKEN_COOKIE_NAME);

    let tokensRevoked = false;

    // If we have stored tokens, try to revoke them
    if (tokenCookie?.value) {
      try {
        const encryptionSecret = process.env.TOKEN_ENCRYPTION_SECRET;

        if (encryptionSecret && encryptionSecret.length >= 32) {
          const encryptedData = deserializeFromCookie(tokenCookie.value);
          const tokens = await decryptTokenPair(encryptedData, encryptionSecret);

          // Revoke both access and refresh tokens
          // Requirement 1.6: Revoke OAuth tokens via YouTube API
          const accessRevoked = await revokeToken(tokens.accessToken);
          const refreshRevoked = tokens.refreshToken
            ? await revokeToken(tokens.refreshToken)
            : true;

          tokensRevoked = accessRevoked || refreshRevoked;

          if (!tokensRevoked) {
            console.warn('Token revocation may have failed, but continuing with cleanup');
          }
        }
      } catch (decryptError) {
        // If we can't decrypt the tokens, they may be corrupted
        // Continue with cleanup anyway
        console.warn('Could not decrypt tokens for revocation:', decryptError);
      }
    }

    // Clear all authentication cookies regardless of revocation result
    // Requirement 10.5: Delete all stored credentials immediately
    await clearAuthCookies();

    return NextResponse.json({
      success: true,
      message: 'Account disconnected successfully',
    });
  } catch (error) {
    console.error('Disconnect error:', error);

    // Even on error, try to clear cookies
    try {
      await clearAuthCookies();
    } catch (clearError) {
      console.error('Failed to clear cookies:', clearError);
    }

    return NextResponse.json(
      {
        error: 'DISCONNECT_ERROR',
        message: error instanceof Error ? error.message : 'Failed to disconnect account',
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/auth/disconnect
 * 
 * Alternative HTTP method for disconnect operation.
 * Delegates to POST handler.
 */
export async function DELETE(): Promise<NextResponse<DisconnectResponse | ErrorResponse>> {
  return POST();
}
