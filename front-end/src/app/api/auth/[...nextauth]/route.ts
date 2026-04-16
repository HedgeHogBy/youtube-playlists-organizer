/**
 * Auth.js v5 API route handler
 * Requirements: 1.1, 1.2, 1.3
 * 
 * This route handles all Auth.js authentication endpoints:
 * - GET /api/auth/signin - Sign in page
 * - GET /api/auth/signout - Sign out page
 * - GET /api/auth/callback/google - OAuth callback
 * - GET /api/auth/session - Get session
 * - POST /api/auth/signin/google - Initiate OAuth
 * - POST /api/auth/signout - Sign out
 */

import { handlers } from '@/lib/next-auth';

export const { GET, POST } = handlers;
