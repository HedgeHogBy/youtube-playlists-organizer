// Auth utilities for OAuth flow and token encryption
// Requirements: 1.1, 1.2, 1.3, 1.4, 10.1, 10.3

import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'crypto';

/**
 * YouTube OAuth scopes - minimum required for playlist read/write operations
 * Requirement 10.3: Only request minimum necessary OAuth scopes
 */
export const YOUTUBE_OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/youtube.readonly', // Read playlists and videos
  'https://www.googleapis.com/auth/youtube', // Manage playlists (create, add/remove videos)
] as const;

/**
 * OAuth configuration
 */
export interface OAuthConfig {
  clientId: string;
  redirectUri: string;
  scopes?: readonly string[];
}

/**
 * OAuth URL result containing the authorization URL and state parameter
 */
export interface OAuthUrlResult {
  url: string;
  state: string;
}

/**
 * State parameter storage for CSRF validation
 * In production, this would be stored in a secure session or database
 */
const stateStore = new Map<
  string,
  { createdAt: number; redirectUri: string }
>();

/**
 * State parameter expiration time (10 minutes)
 */
const STATE_EXPIRATION_MS = 10 * 60 * 1000;

/**
 * Generates a cryptographically random state parameter for CSRF protection
 * Requirement 1.1: CSRF protection via state parameter
 *
 * @returns A 32-character hex string
 */
export function generateStateParameter(): string {
  // Generate 16 random bytes (128 bits of entropy)
  return randomBytes(16).toString('hex');
}

/**
 * Validates a state parameter format
 *
 * @param state - The state parameter to validate
 * @returns true if the state parameter has valid format
 */
export function isValidStateFormat(state: string): boolean {
  // State should be a 32-character hex string
  return typeof state === 'string' && /^[a-f0-9]{32}$/i.test(state);
}

/**
 * Stores a state parameter for later validation
 *
 * @param state - The state parameter to store
 * @param redirectUri - The redirect URI associated with this state
 */
let lastCleanup = Date.now();

export function storeState(state: string, redirectUri: string): void {
  // Clean up expired states periodically (at most once every 60 seconds)
  const now = Date.now();

  if (now - lastCleanup > 60000) {
    lastCleanup = now;
    for (const [key, value] of stateStore.entries()) {
      if (now - value.createdAt > STATE_EXPIRATION_MS) {
        stateStore.delete(key);
      }
    }
  }

  stateStore.set(state, { createdAt: now, redirectUri });
}

/**
 * Validates and consumes a state parameter
 *
 * @param state - The state parameter to validate
 * @param redirectUri - The redirect URI to match
 * @returns true if the state is valid and matches the redirect URI
 */
export function validateAndConsumeState(
  state: string,
  redirectUri: string,
): boolean {
  const stored = stateStore.get(state);

  if (!stored) {
    return false;
  }

  // Check expiration
  if (Date.now() - stored.createdAt > STATE_EXPIRATION_MS) {
    stateStore.delete(state);
    return false;
  }

  // Check redirect URI matches
  if (stored.redirectUri !== redirectUri) {
    return false;
  }

  // Consume the state (one-time use)
  stateStore.delete(state);
  return true;
}

/**
 * Generates a YouTube OAuth 2.0 authorization URL with CSRF protection
 * Requirement 1.1: Initiate YouTube OAuth 2.0 authorization flow with playlist read and write scopes and CSRF protection
 * Requirement 10.3: Only request minimum necessary OAuth scopes
 *
 * @param config - OAuth configuration containing clientId and redirectUri
 * @returns Object containing the authorization URL and state parameter
 */
export function generateOAuthUrl(config: OAuthConfig): OAuthUrlResult {
  const { clientId, redirectUri, scopes = YOUTUBE_OAUTH_SCOPES } = config;

  // Validate required parameters
  if (!clientId || typeof clientId !== 'string' || clientId.trim() === '') {
    throw new Error('clientId is required');
  }

  if (
    !redirectUri ||
    typeof redirectUri !== 'string' ||
    redirectUri.trim() === ''
  ) {
    throw new Error('redirectUri is required');
  }

  // Generate cryptographically random state parameter for CSRF protection
  const state = generateStateParameter();

  // Store state for later validation
  storeState(state, redirectUri);

  // Build the authorization URL
  const baseUrl = 'https://accounts.google.com/o/oauth2/v2/auth';
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: scopes.join(' '),
    state: state,
    access_type: 'offline', // Request refresh token
    prompt: 'consent', // Force consent screen to get refresh token
    include_granted_scopes: 'true', // Enable incremental authorization
  });

  const url = `${baseUrl}?${params.toString()}`;

  return { url, state };
}

/**
 * Parses an OAuth authorization URL and extracts its components
 * Useful for testing and validation
 *
 * @param url - The OAuth URL to parse
 * @returns Parsed URL components or null if invalid
 */
export function parseOAuthUrl(url: string): {
  baseUrl: string;
  clientId: string;
  redirectUri: string;
  responseType: string;
  scope: string;
  state: string;
  accessType: string;
  prompt: string;
} | null {
  try {
    const parsed = new URL(url);
    const params = parsed.searchParams;

    const clientId = params.get('client_id');
    const redirectUri = params.get('redirect_uri');
    const responseType = params.get('response_type');
    const scope = params.get('scope');
    const state = params.get('state');
    const accessType = params.get('access_type');
    const prompt = params.get('prompt');

    if (!clientId || !redirectUri || !responseType || !scope || !state) {
      return null;
    }

    return {
      baseUrl: `${parsed.protocol}//${parsed.host}${parsed.pathname}`,
      clientId,
      redirectUri,
      responseType,
      scope,
      state,
      accessType: accessType || '',
      prompt: prompt || '',
    };
  } catch {
    return null;
  }
}

/**
 * Checks if the provided scopes include the minimum required YouTube scopes
 *
 * @param scopes - Space-separated scope string or array of scopes
 * @returns true if all required scopes are present
 */
export function hasRequiredScopes(scopes: string | string[]): boolean {
  const scopeArray = Array.isArray(scopes) ? scopes : scopes.split(' ');
  const scopeSet = new Set(scopeArray);

  return YOUTUBE_OAUTH_SCOPES.every((required) => scopeSet.has(required));
}

/**
 * Checks if the provided scopes are exactly the minimum required (no extra scopes)
 * Requirement 10.3: Only request minimum necessary OAuth scopes
 *
 * @param scopes - Space-separated scope string or array of scopes
 * @returns true if scopes are exactly the minimum required
 */
export function hasMinimalScopes(scopes: string | string[]): boolean {
  const scopeArray = Array.isArray(scopes) ? scopes : scopes.split(' ');
  const scopeSet = new Set(scopeArray);
  const requiredSet = new Set(YOUTUBE_OAUTH_SCOPES);

  // Check same size and all required scopes present
  return (
    scopeSet.size === requiredSet.size &&
    YOUTUBE_OAUTH_SCOPES.every((required) => scopeSet.has(required))
  );
}

// Service interface for dependency injection
export interface AuthService {
  initiateOAuth(): string;
  handleCallback(code: string, state: string): Promise<unknown>;
  refreshToken(refreshToken: string): Promise<unknown>;
  revokeToken(accessToken: string): Promise<void>;
}

// ============================================
// Token Encryption Utilities
// Requirements: 1.2, 10.1
// ============================================

/**
 * Encryption algorithm - AES-256-GCM (industry-standard authenticated encryption)
 * Requirement 10.1: Encrypt tokens at rest using industry-standard encryption
 */
const ENCRYPTION_ALGORITHM = 'aes-256-gcm';

/**
 * Key length for AES-256 (32 bytes = 256 bits)
 */
const KEY_LENGTH = 32;

/**
 * IV length for GCM mode (12 bytes recommended by NIST)
 */
const IV_LENGTH = 12;

/**
 * Auth tag length for GCM mode (16 bytes = 128 bits)
 */
const AUTH_TAG_LENGTH = 16;

/**
 * Salt length for key derivation (16 bytes)
 */
const SALT_LENGTH = 16;

/**
 * Token pair containing access and refresh tokens
 */
export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // Unix timestamp in milliseconds
}

/**
 * Encrypted token data structure
 * Format: base64(salt + iv + authTag + ciphertext)
 */
export interface EncryptedData {
  encrypted: string; // Base64 encoded encrypted data
  version: number; // Encryption version for future upgrades
}

/**
 * Cookie options for secure HTTP-only cookie storage
 * Requirement 1.2: Store tokens in HTTP-only cookies
 */
export interface SecureCookieOptions {
  httpOnly: boolean;
  secure: boolean;
  sameSite: 'strict' | 'lax' | 'none';
  path: string;
  maxAge: number; // In seconds
}

/**
 * Default secure cookie options
 */
export const DEFAULT_COOKIE_OPTIONS: SecureCookieOptions = {
  httpOnly: true, // Prevent JavaScript access
  secure: true, // HTTPS only (except in development)
  sameSite: 'lax', // CSRF protection
  path: '/', // Available across the site
  maxAge: 30 * 24 * 60 * 60, // 30 days
};

/**
 * Derives an encryption key from a secret using scrypt
 *
 * @param secret - The secret to derive the key from
 * @param salt - The salt for key derivation
 * @returns The derived key
 */
export async function deriveKey(secret: string, salt: Buffer): Promise<Buffer> {
  if (!secret || typeof secret !== 'string' || secret.length === 0) {
    throw new Error('Secret is required for key derivation');
  }

  // Use scrypt for key derivation (memory-hard, resistant to GPU attacks)
  // Parameters: N=16384, r=8, p=1 (recommended by OWASP)
  return new Promise((resolve, reject) => {
    scrypt(
      secret,
      salt,
      KEY_LENGTH,
      { N: 16384, r: 8, p: 1 },
      (err, derivedKey) => {
        if (err) reject(err);
        else resolve(derivedKey);
      },
    );
  });
}

/**
 * Encrypts a plaintext string using AES-256-GCM
 * Requirement 10.1: Encrypt tokens at rest using industry-standard encryption
 *
 * @param plaintext - The string to encrypt
 * @param secret - The encryption secret (should be from environment variable)
 * @returns Encrypted data object with base64-encoded ciphertext
 */
export async function encryptToken(
  plaintext: string,
  secret: string,
): Promise<EncryptedData> {
  if (!plaintext || typeof plaintext !== 'string') {
    throw new Error('Plaintext is required for encryption');
  }

  if (!secret || typeof secret !== 'string' || secret.length < 32) {
    throw new Error('Secret must be at least 32 characters');
  }

  // Generate random salt and IV
  const salt = randomBytes(SALT_LENGTH);
  const iv = randomBytes(IV_LENGTH);

  // Derive key from secret
  const key = await deriveKey(secret, salt);

  // Create cipher
  const cipher = createCipheriv(ENCRYPTION_ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH,
  });

  // Encrypt the plaintext
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);

  // Get the auth tag
  const authTag = cipher.getAuthTag();

  // Combine: salt + iv + authTag + ciphertext
  const combined = Buffer.concat([salt, iv, authTag, encrypted]);

  return {
    encrypted: combined.toString('base64'),
    version: 1,
  };
}

/**
 * Decrypts an encrypted token using AES-256-GCM
 *
 * @param encryptedData - The encrypted data object
 * @param secret - The encryption secret
 * @returns The decrypted plaintext string
 */
export async function decryptToken(
  encryptedData: EncryptedData,
  secret: string,
): Promise<string> {
  if (!encryptedData || !encryptedData.encrypted) {
    throw new Error('Encrypted data is required for decryption');
  }

  if (!secret || typeof secret !== 'string' || secret.length < 32) {
    throw new Error('Secret must be at least 32 characters');
  }

  // Decode the combined data
  const combined = Buffer.from(encryptedData.encrypted, 'base64');

  // Minimum length check: salt + iv + authTag + at least 1 byte of ciphertext
  const minLength = SALT_LENGTH + IV_LENGTH + AUTH_TAG_LENGTH + 1;
  if (combined.length < minLength) {
    throw new Error('Invalid encrypted data: too short');
  }

  // Extract components
  const salt = combined.subarray(0, SALT_LENGTH);
  const iv = combined.subarray(SALT_LENGTH, SALT_LENGTH + IV_LENGTH);
  const authTag = combined.subarray(
    SALT_LENGTH + IV_LENGTH,
    SALT_LENGTH + IV_LENGTH + AUTH_TAG_LENGTH,
  );
  const ciphertext = combined.subarray(
    SALT_LENGTH + IV_LENGTH + AUTH_TAG_LENGTH,
  );

  // Derive key from secret
  const key = await deriveKey(secret, salt);

  // Create decipher
  const decipher = createDecipheriv(ENCRYPTION_ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH,
  });

  // Set the auth tag
  decipher.setAuthTag(authTag);

  // Decrypt
  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return decrypted.toString('utf8');
}

/**
 * Encrypts a TokenPair for secure storage
 *
 * @param tokens - The token pair to encrypt
 * @param secret - The encryption secret
 * @returns Encrypted data object
 */
export async function encryptTokenPair(
  tokens: TokenPair,
  secret: string,
): Promise<EncryptedData> {
  const json = JSON.stringify(tokens);
  return await encryptToken(json, secret);
}

/**
 * Decrypts an encrypted TokenPair
 *
 * @param encryptedData - The encrypted data object
 * @param secret - The encryption secret
 * @returns The decrypted token pair
 */
export async function decryptTokenPair(
  encryptedData: EncryptedData,
  secret: string,
): Promise<TokenPair> {
  const json = await decryptToken(encryptedData, secret);
  const parsed = JSON.parse(json);

  // Validate the structure
  if (!parsed.accessToken || typeof parsed.accessToken !== 'string') {
    throw new Error('Invalid token pair: missing accessToken');
  }
  if (!parsed.refreshToken || typeof parsed.refreshToken !== 'string') {
    throw new Error('Invalid token pair: missing refreshToken');
  }
  if (typeof parsed.expiresAt !== 'number') {
    throw new Error('Invalid token pair: missing or invalid expiresAt');
  }

  return {
    accessToken: parsed.accessToken,
    refreshToken: parsed.refreshToken,
    expiresAt: parsed.expiresAt,
  };
}

/**
 * Checks if encrypted data is in valid format (not plaintext)
 * Requirement 10.1: Tokens must be encrypted, not stored in plaintext
 *
 * @param data - The data to check
 * @returns true if the data appears to be encrypted
 */
export function isEncrypted(data: unknown): data is EncryptedData {
  if (!data || typeof data !== 'object') {
    return false;
  }

  const obj = data as Record<string, unknown>;

  // Must have encrypted field as base64 string
  if (typeof obj.encrypted !== 'string') {
    return false;
  }

  // Must have version number
  if (typeof obj.version !== 'number') {
    return false;
  }

  // Encrypted data should be base64 and have minimum length
  const encrypted = obj.encrypted;
  const minBase64Length = Math.ceil(
    ((SALT_LENGTH + IV_LENGTH + AUTH_TAG_LENGTH + 1) * 4) / 3,
  );

  if (encrypted.length < minBase64Length) {
    return false;
  }

  // Check if it's valid base64
  try {
    const decoded = Buffer.from(encrypted, 'base64');
    // Re-encode and compare to verify it's valid base64
    return decoded.toString('base64') === encrypted;
  } catch {
    return false;
  }
}

/**
 * Serializes encrypted data for cookie storage
 *
 * @param encryptedData - The encrypted data to serialize
 * @returns JSON string for cookie value
 */
export function serializeForCookie(encryptedData: EncryptedData): string {
  return JSON.stringify(encryptedData);
}

/**
 * Deserializes encrypted data from cookie storage
 *
 * @param cookieValue - The cookie value to deserialize
 * @returns The encrypted data object
 */
export function deserializeFromCookie(cookieValue: string): EncryptedData {
  if (!cookieValue || typeof cookieValue !== 'string') {
    throw new Error('Invalid cookie value');
  }

  const parsed = JSON.parse(cookieValue);

  if (!isEncrypted(parsed)) {
    throw new Error('Cookie does not contain valid encrypted data');
  }

  return parsed;
}

/**
 * Creates secure cookie options, adjusting for development environment
 *
 * @param isDevelopment - Whether running in development mode
 * @param maxAge - Optional custom max age in seconds
 * @returns Cookie options object
 */
export function createCookieOptions(
  isDevelopment: boolean = false,
  maxAge?: number,
): SecureCookieOptions {
  return {
    ...DEFAULT_COOKIE_OPTIONS,
    secure: !isDevelopment, // Allow HTTP in development
    maxAge: maxAge ?? DEFAULT_COOKIE_OPTIONS.maxAge,
  };
}

/**
 * Token cookie name constant
 */
export const TOKEN_COOKIE_NAME = 'yt_organizer_tokens';
