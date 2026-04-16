/**
 * YouTube OAuth initiation API route
 * Requirements: 1.1, 10.3
 * 
 * POST /api/auth/youtube - Initiates YouTube OAuth 2.0 authorization flow
 * 
 * This route generates an OAuth authorization URL with:
 * - Minimum required scopes for playlist read/write (Requirement 10.3)
 * - CSRF protection via state parameter (Requirement 1.1)
 */

import { NextResponse } from 'next/server';
import { generateOAuthUrl, YOUTUBE_OAUTH_SCOPES } from '@/lib/auth';

/**
 * Response type for OAuth initiation
 */
interface OAuthInitResponse {
  authUrl: string;
  state: string;
}

/**
 * Error response type
 */
interface ErrorResponse {
  error: string;
  message: string;
}

/**
 * POST /api/auth/youtube
 * 
 * Initiates the YouTube OAuth 2.0 authorization flow by generating
 * an authorization URL with CSRF protection.
 * 
 * @returns JSON response with authUrl and state parameter
 */
export async function POST(): Promise<NextResponse<OAuthInitResponse | ErrorResponse>> {
  if (process.env.NEXT_PUBLIC_USE_MOCK_DATA === 'true') {
    return NextResponse.json({
      authUrl: '/api/auth/signin',
      state: 'mock-state',
    });
  }

  try {
    // Support both Auth.js v5 env vars and legacy names
    const clientId = process.env.AUTH_GOOGLE_ID || process.env.GOOGLE_CLIENT_ID;
    const baseUrl = process.env.AUTH_URL || process.env.NEXTAUTH_URL || process.env.VERCEL_URL;
    
    if (!clientId) {
      return NextResponse.json(
        {
          error: 'CONFIGURATION_ERROR',
          message: 'OAuth client ID is not configured',
        },
        { status: 500 }
      );
    }

    if (!baseUrl) {
      return NextResponse.json(
        {
          error: 'CONFIGURATION_ERROR',
          message: 'Application URL is not configured',
        },
        { status: 500 }
      );
    }

    // Construct the callback URL
    const redirectUri = `${baseUrl.startsWith('http') ? baseUrl : `https://${baseUrl}`}/api/auth/callback`;

    // Generate OAuth URL with CSRF protection
    const { url, state } = generateOAuthUrl({
      clientId,
      redirectUri,
      scopes: YOUTUBE_OAUTH_SCOPES,
    });

    return NextResponse.json({
      authUrl: url,
      state,
    });
  } catch (error) {
    console.error('OAuth initiation error:', error);
    
    return NextResponse.json(
      {
        error: 'OAUTH_INIT_ERROR',
        message: error instanceof Error ? error.message : 'Failed to initiate OAuth flow',
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/auth/youtube
 * 
 * Redirects directly to the YouTube OAuth authorization page.
 * This is an alternative to POST that performs an immediate redirect.
 */
export async function GET(): Promise<NextResponse> {
  if (process.env.NEXT_PUBLIC_USE_MOCK_DATA === 'true') {
    return NextResponse.redirect(new URL('/api/auth/signin', process.env.AUTH_URL || 'http://localhost:3000'));
  }

  try {
    // Support both Auth.js v5 env vars and legacy names
    const clientId = process.env.AUTH_GOOGLE_ID || process.env.GOOGLE_CLIENT_ID;
    const baseUrl = process.env.AUTH_URL || process.env.NEXTAUTH_URL || process.env.VERCEL_URL;
    
    if (!clientId || !baseUrl) {
      return NextResponse.redirect(new URL('/?error=configuration', baseUrl || 'http://localhost:3000'));
    }

    const redirectUri = `${baseUrl.startsWith('http') ? baseUrl : `https://${baseUrl}`}/api/auth/callback`;

    const { url } = generateOAuthUrl({
      clientId,
      redirectUri,
      scopes: YOUTUBE_OAUTH_SCOPES,
    });

    return NextResponse.redirect(url);
  } catch (error) {
    console.error('OAuth redirect error:', error);
    const baseUrl = process.env.NEXTAUTH_URL || process.env.VERCEL_URL || 'http://localhost:3000';
    return NextResponse.redirect(new URL('/?error=oauth_init', baseUrl));
  }
}
