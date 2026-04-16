/**
 * OAuth callback API route
 * Requirements: 1.1, 1.2, 1.4, 10.1
 * 
 * GET /api/auth/callback - Handles OAuth callback from YouTube/Google
 * 
 * This route:
 * - Validates the state parameter for CSRF protection (Requirement 1.1)
 * - Exchanges authorization code for tokens (Requirement 1.2)
 * - Stores tokens encrypted in HTTP-only cookies (Requirement 10.1)
 * - Handles errors and redirects appropriately (Requirement 1.4)
 */

import { type NextRequest, NextResponse } from 'next/server';
import {
  validateAndConsumeState,
  encryptTokenPair,
  serializeForCookie,
  createCookieOptions,
  TOKEN_COOKIE_NAME,
  type TokenPair,
} from '@/lib/auth';

/**
 * Token response from Google OAuth
 */
interface GoogleTokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  token_type: string;
  scope: string;
  error?: string;
  error_description?: string;
}

/**
 * Exchanges authorization code for access and refresh tokens
 * Requirement 1.2: Exchange authorization code for tokens via secure server-side request
 */
async function exchangeCodeForTokens(
  code: string,
  redirectUri: string
): Promise<TokenPair> {
  // Support both Auth.js v5 env vars and legacy names
  const clientId = process.env.AUTH_GOOGLE_ID || process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.AUTH_GOOGLE_SECRET || process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error('OAuth credentials not configured');
  }

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });

  const data: GoogleTokenResponse = await response.json();

  if (!response.ok || data.error) {
    throw new Error(data.error_description || data.error || 'Token exchange failed');
  }

  if (!data.access_token) {
    throw new Error('No access token received');
  }

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || '',
    expiresAt: Date.now() + data.expires_in * 1000,
  };
}

/**
 * GET /api/auth/callback
 * 
 * Handles the OAuth callback from YouTube/Google.
 * Validates state, exchanges code for tokens, and stores them securely.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');
  const errorDescription = searchParams.get('error_description');

  const baseUrl = process.env.AUTH_URL || process.env.NEXTAUTH_URL || process.env.VERCEL_URL || 'http://localhost:3000';
  const normalizedBaseUrl = baseUrl.startsWith('http') ? baseUrl : `https://${baseUrl}`;

  // Handle OAuth errors from Google
  if (error) {
    console.error('OAuth error from Google:', error, errorDescription);

    let errorMessage = 'auth_error';
    if (error === 'access_denied') {
      errorMessage = 'access_denied';
    } else if (error === 'invalid_scope') {
      errorMessage = 'invalid_scope';
    }

    return NextResponse.redirect(
      new URL(`/?error=${errorMessage}&message=${encodeURIComponent(errorDescription || error)}`, normalizedBaseUrl)
    );
  }

  // Validate required parameters
  if (!code) {
    return NextResponse.redirect(
      new URL('/?error=missing_code&message=Authorization%20code%20not%20received', normalizedBaseUrl)
    );
  }

  if (!state) {
    return NextResponse.redirect(
      new URL('/?error=missing_state&message=State%20parameter%20not%20received', normalizedBaseUrl)
    );
  }

  // Construct redirect URI (must match what was used in authorization request)
  const redirectUri = `${normalizedBaseUrl}/api/auth/callback`;

  // Validate state parameter for CSRF protection
  // Requirement 1.1: CSRF protection via state parameter
  const isValidState = validateAndConsumeState(state, redirectUri);

  if (!isValidState) {
    console.error('Invalid or expired state parameter');
    return NextResponse.redirect(
      new URL('/?error=invalid_state&message=Invalid%20or%20expired%20state%20parameter', normalizedBaseUrl)
    );
  }

  try {
    // Exchange code for tokens
    // Requirement 1.2: Exchange authorization code for tokens
    const tokens = await exchangeCodeForTokens(code, redirectUri);

    // Encrypt tokens for storage
    // Requirement 10.1: Encrypt tokens at rest
    const encryptionSecret = process.env.TOKEN_ENCRYPTION_SECRET;

    if (!encryptionSecret || encryptionSecret.length < 32) {
      throw new Error('Token encryption secret not configured or too short');
    }

    const encryptedTokens = await encryptTokenPair(tokens, encryptionSecret);
    const cookieValue = serializeForCookie(encryptedTokens);

    // Set encrypted tokens in HTTP-only cookie
    // Requirement 1.2: Store tokens in HTTP-only cookies
    const isDevelopment = process.env.NODE_ENV === 'development';
    const cookieOptions = createCookieOptions(isDevelopment);

    // Create response with redirect to dashboard
    const response = NextResponse.redirect(new URL('/dashboard', normalizedBaseUrl));

    // Set cookie on the response object (required for redirects)
    response.cookies.set(TOKEN_COOKIE_NAME, cookieValue, {
      httpOnly: cookieOptions.httpOnly,
      secure: cookieOptions.secure,
      sameSite: cookieOptions.sameSite,
      path: cookieOptions.path,
      maxAge: cookieOptions.maxAge,
    });

    return response;
  } catch (error) {
    console.error('Token exchange error:', error);

    // Requirement 1.4: Handle token exchange failures
    const errorMessage = error instanceof Error ? error.message : 'Token exchange failed';

    return NextResponse.redirect(
      new URL(`/?error=token_exchange&message=${encodeURIComponent(errorMessage)}`, normalizedBaseUrl)
    );
  }
}
