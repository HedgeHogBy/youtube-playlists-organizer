/**
 * Auth-specific types for the backend
 */

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

export interface EncryptedData {
  encrypted: string;
  version: number;
}

export interface AuthenticatedUser {
  id?: string;
  email?: string;
  name?: string;
  accessToken?: string;
  refreshToken?: string;
}

export interface AuthenticatedRequest {
  user?: AuthenticatedUser;
}
