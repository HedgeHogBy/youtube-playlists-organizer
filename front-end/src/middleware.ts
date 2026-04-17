/**
 * Next.js Middleware for session persistence and authentication
 * Requirements: 9.4
 *
 * - Maintain session state during idle periods
 * - Handle session expiration gracefully
 * - Protect authenticated routes
 */

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { auth } from '@/lib/next-auth';

/**
 * Routes that require authentication
 */
const PROTECTED_ROUTES = [
  '/dashboard',
  '/videos',
  '/analyze',
  '/review',
  '/execute',
  '/restore',
];

/**
 * API routes that require authentication
 */
const PROTECTED_API_ROUTES = [
  '/api/playlists',
  '/api/analyze',
  '/api/backup',
  '/api/cache',
  '/api/execution',
];

/**
 * Check if a path matches any of the protected routes
 */
function isProtectedRoute(
  pathname: string,
  protectedRoutes: string[],
): boolean {
  return protectedRoutes.some((route) => pathname.startsWith(route));
}

/**
 * Middleware function to handle session persistence and authentication
 * Requirement 9.4: Maintain session state during idle periods
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Check if this is a protected route
  const isProtectedPage = isProtectedRoute(pathname, PROTECTED_ROUTES);
  const isProtectedAPI = isProtectedRoute(pathname, PROTECTED_API_ROUTES);

  // Skip middleware for public routes
  if (!isProtectedPage && !isProtectedAPI) {
    return NextResponse.next();
  }

  // Get the session
  const session = await auth();

  // Handle unauthenticated access to protected routes
  if (!session?.user) {
    // For API routes, return 401
    if (isProtectedAPI) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Authentication required' },
        { status: 401 },
      );
    }

    // For pages, redirect to landing page
    const url = request.nextUrl.clone();
    url.pathname = '/';
    url.searchParams.set('redirected', 'true');
    return NextResponse.redirect(url);
  }

  // Check for session errors (e.g., refresh token expired)
  const sessionWithError = session as { error?: string };
  if (sessionWithError.error === 'RefreshAccessTokenError') {
    // For API routes, return 401
    if (isProtectedAPI) {
      return NextResponse.json(
        {
          error: 'SessionExpired',
          message: 'Your session has expired. Please sign in again.',
        },
        { status: 401 },
      );
    }

    // For pages, redirect to landing page with error message
    const url = request.nextUrl.clone();
    url.pathname = '/';
    url.searchParams.set('session_expired', 'true');
    return NextResponse.redirect(url);
  }

  // Session is valid, continue with the request
  const response = NextResponse.next();

  // Add session activity header for tracking
  response.headers.set('X-Session-Active', 'true');
  response.headers.set('X-Session-User', session.user.id || 'unknown');

  return response;
}

/**
 * Middleware configuration
 * Specify which routes should run through middleware
 */
export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files (public folder)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
