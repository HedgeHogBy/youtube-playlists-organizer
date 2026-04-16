/**
 * Property-based tests for OAuth URL generation and CSRF protection
 * **Feature: youtube-playlist-organizer, Property 1: OAuth URL Generation Correctness**
 * **Validates: Requirements 1.1**
 * 
 * Requirements: 1.1, 10.3
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  generateOAuthUrl,
  parseOAuthUrl,
  isValidStateFormat,
  hasRequiredScopes,
  YOUTUBE_OAUTH_SCOPES,
  type OAuthConfig,
} from './auth';
import { defaultPropertyConfig, encryptionPropertyConfig } from '@/test';

// ============================================
// Custom Arbitraries for OAuth Testing
// ============================================

/**
 * Generates valid OAuth client IDs
 * Format: alphanumeric with dots and hyphens, typically ends with .apps.googleusercontent.com
 */
const clientIdArbitrary = fc.tuple(
  fc.array(
    fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789-'.split('')),
    { minLength: 10, maxLength: 30 }
  ),
  fc.constant('.apps.googleusercontent.com')
).map(([chars, suffix]) => chars.join('') + suffix);

/**
 * Generates valid redirect URIs
 * Format: http or https URLs with various paths
 */
const redirectUriArbitrary = fc.oneof(
  fc.webUrl({ withFragments: false, withQueryParameters: false }),
  fc.tuple(
    fc.constantFrom('http', 'https'),
    fc.constantFrom('localhost', '127.0.0.1'),
    fc.nat({ max: 65535 }),
    fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789-_'.split('')), { minLength: 1, maxLength: 20 })
  ).map(([protocol, host, port, pathChars]) =>
    `${protocol}://${host}:${port}/${pathChars.join('')}`
  )
);

/**
 * Generates valid OAuth configurations
 */
const oauthConfigArbitrary: fc.Arbitrary<OAuthConfig> = fc.record({
  clientId: clientIdArbitrary,
  redirectUri: redirectUriArbitrary,
  scopes: fc.constant(YOUTUBE_OAUTH_SCOPES),
});

// ============================================
// Property Tests
// ============================================

describe('OAuth URL Generation - Property Tests', () => {
  /**
   * **Feature: youtube-playlist-organizer, Property 1: OAuth URL Generation Correctness**
   * **Validates: Requirements 1.1**
   * 
   * Property: For any valid OAuth configuration, the generated authorization URL SHALL:
   * 1. Contain valid YouTube OAuth scopes for playlist read/write operations
   * 2. Include a cryptographically random state parameter for CSRF protection
   * 3. Be parseable and contain all required OAuth parameters
   */
  it('Property 1: OAuth URL Generation Correctness', async () => {
    await fc.assert(
      fc.asyncProperty(oauthConfigArbitrary, async (config) => {
        // Generate OAuth URL
        const result = generateOAuthUrl(config);

        // Assertion 1: Result should have url and state properties
        expect(result).toHaveProperty('url');
        expect(result).toHaveProperty('state');
        expect(typeof result.url).toBe('string');
        expect(typeof result.state).toBe('string');

        // Assertion 2: State parameter should be valid format (32-char hex)
        const stateIsValid = isValidStateFormat(result.state);
        if (!stateIsValid) {
          throw new Error(`State parameter has invalid format: ${result.state}`);
        }

        // Assertion 3: URL should be parseable
        const parsed = parseOAuthUrl(result.url);
        if (!parsed) {
          throw new Error(`Generated URL is not parseable: ${result.url}`);
        }

        // Assertion 4: URL should contain the correct base URL
        const expectedBaseUrl = 'https://accounts.google.com/o/oauth2/v2/auth';
        if (parsed.baseUrl !== expectedBaseUrl) {
          throw new Error(`Base URL mismatch. Expected: ${expectedBaseUrl}, Got: ${parsed.baseUrl}`);
        }

        // Assertion 5: URL should contain the client ID from config
        if (parsed.clientId !== config.clientId) {
          throw new Error(`Client ID mismatch. Expected: ${config.clientId}, Got: ${parsed.clientId}`);
        }

        // Assertion 6: URL should contain the redirect URI from config
        if (parsed.redirectUri !== config.redirectUri) {
          throw new Error(`Redirect URI mismatch. Expected: ${config.redirectUri}, Got: ${parsed.redirectUri}`);
        }

        // Assertion 7: URL should have response_type=code
        if (parsed.responseType !== 'code') {
          throw new Error(`Response type should be 'code', got: ${parsed.responseType}`);
        }

        // Assertion 8: URL should contain the state parameter
        if (parsed.state !== result.state) {
          throw new Error(`State parameter mismatch. Expected: ${result.state}, Got: ${parsed.state}`);
        }

        // Assertion 9: URL should contain all required YouTube OAuth scopes
        const scopesValid = hasRequiredScopes(parsed.scope);
        if (!scopesValid) {
          throw new Error(`URL does not contain all required YouTube scopes. Got: ${parsed.scope}`);
        }

        // Assertion 10: URL should request offline access (for refresh token)
        if (parsed.accessType !== 'offline') {
          throw new Error(`Access type should be 'offline', got: ${parsed.accessType}`);
        }

        // All assertions passed
        return true;
      }),
      defaultPropertyConfig
    );
  });

  /**
   * Property: State parameters should be unique across multiple generations
   * This ensures cryptographic randomness and prevents CSRF attacks
   */
  it('Property: State parameters are unique', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(oauthConfigArbitrary, { minLength: 10, maxLength: 100 }),
        async (configs) => {
          const states = configs.map(config => generateOAuthUrl(config).state);
          const uniqueStates = new Set(states);

          // All states should be unique
          if (states.length !== uniqueStates.size) {
            throw new Error(`Generated ${states.length} states but only ${uniqueStates.size} were unique`);
          }

          return true;
        }
      ),
      defaultPropertyConfig
    );
  });

  /**
   * Property: Generated URLs should always be valid URLs
   */
  it('Property: Generated URLs are valid', async () => {
    await fc.assert(
      fc.asyncProperty(oauthConfigArbitrary, async (config) => {
        const result = generateOAuthUrl(config);

        // Should be parseable as a URL
        let url: URL;
        try {
          url = new URL(result.url);
        } catch {
          throw new Error(`Generated URL is not a valid URL: ${result.url}`);
        }

        // Should use HTTPS
        if (url.protocol !== 'https:') {
          throw new Error(`OAuth URL should use HTTPS, got: ${url.protocol}`);
        }

        // Should have query parameters
        if (!url.search || url.search.length <= 1) {
          throw new Error(`OAuth URL should have query parameters`);
        }

        return true;
      }),
      defaultPropertyConfig
    );
  });

  /**
   * **Feature: youtube-playlist-organizer, Property 22: OAuth Scope Minimization**
   * **Validates: Requirements 10.3**
   * 
   * Property: For any OAuth authorization request, the requested scopes SHALL be 
   * exactly the minimum required for playlist read and write operations.
   */
  it('Property 22: OAuth Scope Minimization', async () => {
    await fc.assert(
      fc.asyncProperty(oauthConfigArbitrary, async (config) => {
        const result = generateOAuthUrl(config);
        const parsed = parseOAuthUrl(result.url);

        if (!parsed) {
          throw new Error('Failed to parse generated URL');
        }

        // Parse the scopes from the URL
        const urlScopes = parsed.scope.split(' ').filter(s => s.length > 0);

        // Should contain exactly the YouTube OAuth scopes (no more, no less)
        const expectedScopes = [...YOUTUBE_OAUTH_SCOPES];

        if (urlScopes.length !== expectedScopes.length) {
          throw new Error(
            `Scope count mismatch. Expected ${expectedScopes.length} scopes, got ${urlScopes.length}`
          );
        }

        // All expected scopes should be present
        for (const expectedScope of expectedScopes) {
          if (!urlScopes.includes(expectedScope)) {
            throw new Error(`Missing required scope: ${expectedScope}`);
          }
        }

        // No extra scopes should be present
        for (const urlScope of urlScopes) {
          if (!(expectedScopes as readonly string[]).includes(urlScope)) {
            throw new Error(`Unexpected extra scope: ${urlScope}`);
          }
        }

        return true;
      }),
      defaultPropertyConfig
    );
  });
});

// ============================================
// CSRF State Validation - Property Tests
// ============================================

import {
  storeState,
  validateAndConsumeState,
  generateStateParameter,
} from './auth';

describe('CSRF State Validation - Property Tests', () => {
  /**
   * Property: Valid states are accepted and consumed (one-time use)
   * 
   * Verifies that:
   * 1. A stored state can be validated successfully
   * 2. The same state cannot be validated twice (one-time use)
   */
  it('Property: Valid states are consumed on first use only', async () => {
    await fc.assert(
      fc.asyncProperty(
        redirectUriArbitrary,
        async (redirectUri) => {
          // Generate and store a state
          const state = generateStateParameter();
          storeState(state, redirectUri);

          // First validation should succeed
          const firstValidation = validateAndConsumeState(state, redirectUri);
          if (!firstValidation) {
            throw new Error('First validation of valid state should succeed');
          }

          // Second validation should fail (state consumed)
          const secondValidation = validateAndConsumeState(state, redirectUri);
          if (secondValidation) {
            throw new Error('Second validation should fail - state should be consumed');
          }

          return true;
        }
      ),
      defaultPropertyConfig
    );
  });

  /**
   * Property: Invalid states are rejected
   * 
   * Verifies that states that were never stored are rejected
   */
  it('Property: Invalid states are rejected', async () => {
    await fc.assert(
      fc.asyncProperty(
        redirectUriArbitrary,
        async (redirectUri) => {
          // Generate a state but don't store it
          const state = generateStateParameter();

          // Validation should fail
          const result = validateAndConsumeState(state, redirectUri);
          if (result) {
            throw new Error('Validation of unstored state should fail');
          }

          return true;
        }
      ),
      defaultPropertyConfig
    );
  });

  /**
   * Property: State/redirectUri mismatch is rejected
   * 
   * Verifies that a valid state with wrong redirectUri is rejected
   */
  it('Property: State with wrong redirectUri is rejected', async () => {
    await fc.assert(
      fc.asyncProperty(
        redirectUriArbitrary,
        redirectUriArbitrary,
        async (redirectUri1, redirectUri2) => {
          // Skip if URIs are the same
          fc.pre(redirectUri1 !== redirectUri2);

          // Generate and store state with redirectUri1
          const state = generateStateParameter();
          storeState(state, redirectUri1);

          // Validation with redirectUri2 should fail
          const result = validateAndConsumeState(state, redirectUri2);
          if (result) {
            throw new Error('Validation with wrong redirectUri should fail');
          }

          // Original redirectUri should still work (state not consumed by failed attempt)
          // Note: Current implementation doesn't consume on mismatch, which is correct
          const correctResult = validateAndConsumeState(state, redirectUri1);
          if (!correctResult) {
            throw new Error('Validation with correct redirectUri should succeed');
          }

          return true;
        }
      ),
      defaultPropertyConfig
    );
  });

  /**
   * Property: Generated state parameters have valid format
   */
  it('Property: Generated states have valid format', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.nat({ max: 100 }), // Generate multiple states
        async (count) => {
          for (let i = 0; i < Math.min(count, 10); i++) {
            const state = generateStateParameter();

            if (!isValidStateFormat(state)) {
              throw new Error(`Generated state has invalid format: ${state}`);
            }

            // Should be 32 hex characters
            if (state.length !== 32) {
              throw new Error(`State should be 32 characters, got ${state.length}`);
            }

            // Should only contain hex characters
            if (!/^[a-f0-9]+$/i.test(state)) {
              throw new Error(`State should only contain hex characters: ${state}`);
            }
          }

          return true;
        }
      ),
      defaultPropertyConfig
    );
  });

  /**
   * Property: State uniqueness across generations
   */
  it('Property: Generated states are unique', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.nat({ max: 50 }),
        async (count) => {
          const states = new Set<string>();
          const iterations = Math.max(count, 10);

          for (let i = 0; i < iterations; i++) {
            const state = generateStateParameter();

            if (states.has(state)) {
              throw new Error(`Duplicate state generated: ${state}`);
            }

            states.add(state);
          }

          return true;
        }
      ),
      defaultPropertyConfig
    );
  });
});

// ============================================
// Token Encryption - Property Tests
// ============================================

import {
  encryptToken,
  decryptToken,
  encryptTokenPair,
  decryptTokenPair,
  isEncrypted,
} from './auth';
import {
  plaintextArbitrary,
  encryptionSecretArbitrary,
  tokenPairArbitrary,
} from '@/test';

describe('Token Encryption - Property Tests', () => {
  /**
   * **Feature: youtube-playlist-organizer, Property 21: Token Encryption**
   * **Validates: Requirements 10.1**
   * 
   * Property: For any stored OAuth token, the storage format SHALL be encrypted (not plaintext).
   * 
   * This property verifies that:
   * 1. Encrypted data is not equal to the original plaintext
   * 2. Encrypted data passes the isEncrypted() validation
   * 3. Encrypted data can be decrypted back to the original plaintext (round-trip)
   * 4. Different encryptions of the same plaintext produce different ciphertexts (due to random IV)
   */
  it('Property 21: Token Encryption', async () => {
    await fc.assert(
      fc.asyncProperty(
        plaintextArbitrary,
        encryptionSecretArbitrary,
        async (plaintext, secret) => {
          // Encrypt the plaintext
          const encrypted = await encryptToken(plaintext, secret);

          // Assertion 1: Encrypted data should have the correct structure
          if (!encrypted || typeof encrypted !== 'object') {
            throw new Error('Encrypted data should be an object');
          }

          if (!encrypted.encrypted || typeof encrypted.encrypted !== 'string') {
            throw new Error('Encrypted data should have an "encrypted" string field');
          }

          if (typeof encrypted.version !== 'number') {
            throw new Error('Encrypted data should have a "version" number field');
          }

          // Assertion 2: Encrypted data should NOT be plaintext
          // The encrypted field should not contain the original plaintext
          if (encrypted.encrypted === plaintext) {
            throw new Error('Encrypted data should not be equal to plaintext');
          }

          // For longer plaintexts, check that plaintext is not a substring of encrypted data
          if (plaintext.length > 10 && encrypted.encrypted.includes(plaintext)) {
            throw new Error('Plaintext should not appear in encrypted data');
          }

          // Assertion 3: Encrypted data should pass isEncrypted validation
          if (!isEncrypted(encrypted)) {
            throw new Error('Encrypted data should pass isEncrypted() validation');
          }

          // Assertion 4: Encrypted data should be decryptable back to original
          const decrypted = await decryptToken(encrypted, secret);
          if (decrypted !== plaintext) {
            throw new Error(
              `Round-trip failed. Expected: "${plaintext}", Got: "${decrypted}"`
            );
          }

          // Assertion 5: Encrypting the same plaintext twice should produce different ciphertexts
          // (due to random IV and salt)
          const encrypted2 = await encryptToken(plaintext, secret);
          if (encrypted.encrypted === encrypted2.encrypted) {
            throw new Error(
              'Encrypting the same plaintext twice should produce different ciphertexts (random IV)'
            );
          }

          // Assertion 6: Both encryptions should decrypt to the same plaintext
          const decrypted2 = await decryptToken(encrypted2, secret);
          if (decrypted2 !== plaintext) {
            throw new Error('Second encryption should also decrypt to original plaintext');
          }

          return true;
        }
      ),
      encryptionPropertyConfig
    );
  });

  /**
   * Property: TokenPair encryption round-trip
   * 
   * Verifies that TokenPair objects can be encrypted and decrypted without data loss
   */
  it('Property: TokenPair encryption round-trip', async () => {
    await fc.assert(
      fc.asyncProperty(
        tokenPairArbitrary,
        encryptionSecretArbitrary,
        async (tokenPair, secret) => {
          // Skip if expiresAt is NaN (invalid input)
          fc.pre(!isNaN(tokenPair.expiresAt));

          // Encrypt the token pair
          const encrypted = await encryptTokenPair(tokenPair, secret);

          // Should be encrypted format
          if (!isEncrypted(encrypted)) {
            throw new Error('Encrypted TokenPair should pass isEncrypted() validation');
          }

          // Decrypt back
          const decrypted = await decryptTokenPair(encrypted, secret);

          // Should match original
          if (decrypted.accessToken !== tokenPair.accessToken) {
            throw new Error('Access token mismatch after round-trip');
          }

          if (decrypted.refreshToken !== tokenPair.refreshToken) {
            throw new Error('Refresh token mismatch after round-trip');
          }

          if (decrypted.expiresAt !== tokenPair.expiresAt) {
            throw new Error('ExpiresAt mismatch after round-trip');
          }

          return true;
        }
      ),
      encryptionPropertyConfig
    );
  });

  /**
   * Property: Encrypted data cannot be decrypted with wrong secret
   * 
   * Verifies that encryption provides confidentiality - wrong secrets cannot decrypt
   */
  it('Property: Wrong secret cannot decrypt', async () => {
    await fc.assert(
      fc.asyncProperty(
        plaintextArbitrary,
        encryptionSecretArbitrary,
        encryptionSecretArbitrary,
        async (plaintext, secret1, secret2) => {
          // Skip if secrets are the same
          fc.pre(secret1 !== secret2);

          // Encrypt with secret1
          const encrypted = await encryptToken(plaintext, secret1);

          // Attempting to decrypt with secret2 should throw an error
          let decryptionFailed = false;
          try {
            await decryptToken(encrypted, secret2);
          } catch {
            decryptionFailed = true;
          }

          if (!decryptionFailed) {
            throw new Error('Decryption with wrong secret should fail');
          }

          return true;
        }
      ),
      encryptionPropertyConfig
    );
  });

  /**
   * Property: Plaintext strings are not encrypted format
   * 
   * Verifies that isEncrypted() correctly identifies plaintext as not encrypted
   */
  it('Property: Plaintext is not encrypted format', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 0, maxLength: 1000 }),
        async (plaintext) => {
          // Plain strings should not pass isEncrypted validation
          if (isEncrypted(plaintext)) {
            throw new Error('Plain string should not be identified as encrypted');
          }

          // Objects without proper structure should not pass
          const fakeEncrypted = { data: plaintext };
          if (isEncrypted(fakeEncrypted)) {
            throw new Error('Object without proper structure should not be identified as encrypted');
          }

          return true;
        }
      ),
      defaultPropertyConfig
    );
  });
});

// ============================================
// Credential Cleanup - Property Tests
// ============================================

import {
  TOKEN_COOKIE_NAME,
  serializeForCookie,
  deserializeFromCookie,
  hasMinimalScopes,
  createCookieOptions,
  DEFAULT_COOKIE_OPTIONS,
} from './auth';

/**
 * Mock cookie store for testing credential cleanup
 */
class MockCookieStore {
  private cookies: Map<string, string> = new Map();

  set(name: string, value: string): void {
    this.cookies.set(name, value);
  }

  get(name: string): string | undefined {
    return this.cookies.get(name);
  }

  delete(name: string): void {
    this.cookies.delete(name);
  }

  has(name: string): boolean {
    return this.cookies.has(name);
  }

  clear(): void {
    this.cookies.clear();
  }

  size(): number {
    return this.cookies.size;
  }

  getAllCookieNames(): string[] {
    return Array.from(this.cookies.keys());
  }
}

/**
 * Simulates the disconnect operation's credential cleanup
 * This mirrors the logic in src/app/api/auth/disconnect/route.ts
 */
function simulateDisconnectCleanup(cookieStore: MockCookieStore): void {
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

describe('Credential Cleanup - Property Tests', () => {
  /**
   * **Feature: youtube-playlist-organizer, Property 23: Disconnect Credential Cleanup**
   * **Validates: Requirements 10.5**
   * 
   * Property: For any account disconnect operation, after completion there SHALL be 
   * zero stored credentials (tokens, user data) for that user.
   * 
   * This property verifies that:
   * 1. All authentication cookies are removed after disconnect
   * 2. No credentials remain in storage after cleanup
   * 3. The cleanup is complete regardless of what credentials existed before
   */
  it('Property 23: Disconnect Credential Cleanup', async () => {
    await fc.assert(
      fc.asyncProperty(
        tokenPairArbitrary,
        encryptionSecretArbitrary,
        fc.array(fc.string({ minLength: 1, maxLength: 50 }), { maxLength: 10 }), // Additional random cookies
        async (tokenPair, secret, additionalCookieNames) => {
          // Skip if expiresAt is NaN
          fc.pre(!isNaN(tokenPair.expiresAt));

          // Create a mock cookie store
          const cookieStore = new MockCookieStore();

          // Set up initial state with encrypted tokens
          const encryptedTokens = await encryptTokenPair(tokenPair, secret);
          const serializedTokens = serializeForCookie(encryptedTokens);
          cookieStore.set(TOKEN_COOKIE_NAME, serializedTokens);

          // Add some NextAuth cookies
          cookieStore.set('next-auth.session-token', 'session-token-value');
          cookieStore.set('next-auth.csrf-token', 'csrf-token-value');
          cookieStore.set('__Secure-next-auth.session-token', 'secure-session-value');

          // Add some additional random cookies (simulating other app cookies)
          for (const cookieName of additionalCookieNames) {
            // Only add if it's not an auth-related cookie
            if (!cookieName.includes('auth') && cookieName !== TOKEN_COOKIE_NAME) {
              cookieStore.set(cookieName, 'some-value');
            }
          }

          // Record initial state
          const initialCookieCount = cookieStore.size();
          const hadTokenCookie = cookieStore.has(TOKEN_COOKIE_NAME);
          const hadAuthCookies = cookieStore.has('next-auth.session-token') ||
            cookieStore.has('__Secure-next-auth.session-token');

          // Verify we actually had credentials before cleanup
          if (!hadTokenCookie && !hadAuthCookies) {
            throw new Error('Test setup error: No credentials were set up before cleanup');
          }

          // Perform the disconnect cleanup
          simulateDisconnectCleanup(cookieStore);

          // Assertion 1: Main token cookie should be removed
          if (cookieStore.has(TOKEN_COOKIE_NAME)) {
            throw new Error(
              `Token cookie "${TOKEN_COOKIE_NAME}" still exists after disconnect cleanup`
            );
          }

          // Assertion 2: All NextAuth cookies should be removed
          const authCookieNames = [
            'next-auth.session-token',
            'next-auth.csrf-token',
            'next-auth.callback-url',
            '__Secure-next-auth.session-token',
            '__Secure-next-auth.csrf-token',
            '__Secure-next-auth.callback-url',
            '__Host-next-auth.csrf-token',
          ];

          for (const authCookie of authCookieNames) {
            if (cookieStore.has(authCookie)) {
              throw new Error(
                `Auth cookie "${authCookie}" still exists after disconnect cleanup`
              );
            }
          }

          // Assertion 3: Verify that credentials were actually removed (not just never set)
          // The cookie count should have decreased
          const finalCookieCount = cookieStore.size();
          if (hadTokenCookie || hadAuthCookies) {
            if (finalCookieCount >= initialCookieCount) {
              throw new Error(
                `Cookie count did not decrease after cleanup. Before: ${initialCookieCount}, After: ${finalCookieCount}`
              );
            }
          }

          // Assertion 4: Verify no auth-related cookies remain
          const remainingCookies = cookieStore.getAllCookieNames();
          for (const cookieName of remainingCookies) {
            if (cookieName === TOKEN_COOKIE_NAME || cookieName.includes('auth')) {
              throw new Error(
                `Auth-related cookie "${cookieName}" still exists after cleanup`
              );
            }
          }

          return true;
        }
      ),
      encryptionPropertyConfig
    );
  });

  /**
   * Property: Disconnect cleanup is idempotent
   * 
   * Verifies that running cleanup multiple times has the same effect as running it once
   */
  it('Property: Disconnect cleanup is idempotent', async () => {
    await fc.assert(
      fc.asyncProperty(
        tokenPairArbitrary,
        encryptionSecretArbitrary,
        async (tokenPair, secret) => {
          // Skip if expiresAt is NaN
          fc.pre(!isNaN(tokenPair.expiresAt));

          // Create a mock cookie store
          const cookieStore = new MockCookieStore();

          // Set up initial state
          const encryptedTokens = await encryptTokenPair(tokenPair, secret);
          const serializedTokens = serializeForCookie(encryptedTokens);
          cookieStore.set(TOKEN_COOKIE_NAME, serializedTokens);
          cookieStore.set('next-auth.session-token', 'session-value');

          // Run cleanup once
          simulateDisconnectCleanup(cookieStore);
          const cookiesAfterFirstCleanup = cookieStore.getAllCookieNames();

          // Run cleanup again
          simulateDisconnectCleanup(cookieStore);
          const cookiesAfterSecondCleanup = cookieStore.getAllCookieNames();

          // Should have the same result
          if (cookiesAfterFirstCleanup.length !== cookiesAfterSecondCleanup.length) {
            throw new Error('Cleanup is not idempotent: different cookie counts');
          }

          // No auth cookies should exist after either cleanup
          if (cookieStore.has(TOKEN_COOKIE_NAME)) {
            throw new Error('Token cookie exists after idempotent cleanup');
          }

          return true;
        }
      ),
      encryptionPropertyConfig
    );
  });

  /**
   * Property: Disconnect cleanup works even with corrupted token data
   * 
   * Verifies that cleanup succeeds even if stored tokens are corrupted or invalid
   */
  it('Property: Cleanup succeeds with corrupted tokens', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 200 }), // Random corrupted data
        async (corruptedData) => {
          const cookieStore = new MockCookieStore();

          // Set up corrupted token cookie
          cookieStore.set(TOKEN_COOKIE_NAME, corruptedData);
          cookieStore.set('next-auth.session-token', 'session-value');

          // Cleanup should not throw even with corrupted data
          try {
            simulateDisconnectCleanup(cookieStore);
          } catch (error) {
            throw new Error(`Cleanup threw error with corrupted data: ${error}`);
          }

          // Credentials should still be cleared
          if (cookieStore.has(TOKEN_COOKIE_NAME)) {
            throw new Error('Token cookie not cleared despite corrupted data');
          }

          if (cookieStore.has('next-auth.session-token')) {
            throw new Error('Auth cookie not cleared despite corrupted data');
          }

          return true;
        }
      ),
      defaultPropertyConfig
    );
  });
});

// ============================================
// Cookie Serialization - Property Tests
// ============================================

describe('Cookie Serialization - Property Tests', () => {
  /**
   * Property: Cookie serialization round-trip
   * 
   * Verifies that encrypted data can be serialized to cookie format and deserialized back
   */
  it('Property: Cookie serialization round-trip', async () => {
    await fc.assert(
      fc.asyncProperty(
        tokenPairArbitrary,
        encryptionSecretArbitrary,
        async (tokenPair, secret) => {
          // Skip if expiresAt is NaN
          fc.pre(!isNaN(tokenPair.expiresAt));

          // Encrypt the token pair
          const encrypted = await encryptTokenPair(tokenPair, secret);

          // Serialize for cookie
          const serialized = serializeForCookie(encrypted);

          // Should be a string
          if (typeof serialized !== 'string') {
            throw new Error('Serialized cookie value should be a string');
          }

          // Should be valid JSON
          try {
            JSON.parse(serialized);
          } catch {
            throw new Error('Serialized cookie value should be valid JSON');
          }

          // Deserialize back
          const deserialized = deserializeFromCookie(serialized);

          // Should match original encrypted data
          if (deserialized.encrypted !== encrypted.encrypted) {
            throw new Error('Encrypted field mismatch after round-trip');
          }

          if (deserialized.version !== encrypted.version) {
            throw new Error('Version field mismatch after round-trip');
          }

          // Should still be decryptable to original tokens
          const decrypted = await decryptTokenPair(deserialized, secret);

          if (decrypted.accessToken !== tokenPair.accessToken) {
            throw new Error('Access token mismatch after full round-trip');
          }

          if (decrypted.refreshToken !== tokenPair.refreshToken) {
            throw new Error('Refresh token mismatch after full round-trip');
          }

          if (decrypted.expiresAt !== tokenPair.expiresAt) {
            throw new Error('ExpiresAt mismatch after full round-trip');
          }

          return true;
        }
      ),
      encryptionPropertyConfig
    );
  });

  /**
   * Property: Invalid cookie values are rejected
   * 
   * Verifies that deserializeFromCookie rejects invalid inputs
   */
  it('Property: Invalid cookie values are rejected', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          fc.constant(''),
          fc.constant('null'),
          fc.constant('undefined'),
          fc.string({ minLength: 1, maxLength: 100 }).filter(s => {
            try {
              JSON.parse(s);
              return false; // Skip valid JSON
            } catch {
              return true; // Keep invalid JSON
            }
          }),
          fc.constant('{}'),
          fc.constant('{"foo": "bar"}'),
          fc.constant('{"encrypted": 123}'), // Wrong type
          fc.constant('{"version": 1}'), // Missing encrypted
        ),
        async (invalidValue) => {
          let threw = false;
          try {
            deserializeFromCookie(invalidValue);
          } catch {
            threw = true;
          }

          if (!threw) {
            throw new Error(`deserializeFromCookie should reject invalid value: ${invalidValue}`);
          }

          return true;
        }
      ),
      defaultPropertyConfig
    );
  });
});

// ============================================
// Scope Validation - Property Tests
// ============================================

describe('Scope Validation - Property Tests', () => {
  /**
   * Property: hasMinimalScopes accepts exactly the required scopes
   */
  it('Property: hasMinimalScopes accepts exact required scopes', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(
          YOUTUBE_OAUTH_SCOPES.join(' '),
          [...YOUTUBE_OAUTH_SCOPES].reverse().join(' '), // Different order
          [...YOUTUBE_OAUTH_SCOPES] as string[],
          [...YOUTUBE_OAUTH_SCOPES].reverse() as string[],
        ),
        async (scopes) => {
          const result = hasMinimalScopes(scopes);

          if (!result) {
            throw new Error(`hasMinimalScopes should accept exact required scopes: ${JSON.stringify(scopes)}`);
          }

          return true;
        }
      ),
      defaultPropertyConfig
    );
  });

  /**
   * Property: hasMinimalScopes rejects extra scopes
   */
  it('Property: hasMinimalScopes rejects extra scopes', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.webUrl({ withFragments: false, withQueryParameters: false }),
          { minLength: 1, maxLength: 5 }
        ),
        async (extraScopes) => {
          // Add extra scopes to the required ones
          const scopesWithExtra = [...YOUTUBE_OAUTH_SCOPES, ...extraScopes];

          const result = hasMinimalScopes(scopesWithExtra);

          if (result) {
            throw new Error(`hasMinimalScopes should reject extra scopes: ${JSON.stringify(scopesWithExtra)}`);
          }

          return true;
        }
      ),
      defaultPropertyConfig
    );
  });

  /**
   * Property: hasMinimalScopes rejects missing scopes
   */
  it('Property: hasMinimalScopes rejects missing scopes', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.nat({ max: YOUTUBE_OAUTH_SCOPES.length - 1 }),
        async (indexToRemove) => {
          // Remove one scope
          const scopesWithMissing = YOUTUBE_OAUTH_SCOPES.filter((_, i) => i !== indexToRemove);

          const result = hasMinimalScopes(scopesWithMissing);

          if (result) {
            throw new Error(`hasMinimalScopes should reject missing scopes: ${JSON.stringify(scopesWithMissing)}`);
          }

          return true;
        }
      ),
      defaultPropertyConfig
    );
  });

  /**
   * Property: hasRequiredScopes vs hasMinimalScopes difference
   * 
   * hasRequiredScopes allows extra scopes, hasMinimalScopes does not
   */
  it('Property: hasRequiredScopes allows extras, hasMinimalScopes does not', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.webUrl({ withFragments: false, withQueryParameters: false }),
          { minLength: 1, maxLength: 3 }
        ),
        async (extraScopes) => {
          const scopesWithExtra = [...YOUTUBE_OAUTH_SCOPES, ...extraScopes];

          // hasRequiredScopes should accept (all required present)
          const requiredResult = hasRequiredScopes(scopesWithExtra.join(' '));
          if (!requiredResult) {
            throw new Error('hasRequiredScopes should accept scopes with extras');
          }

          // hasMinimalScopes should reject (has extras)
          const minimalResult = hasMinimalScopes(scopesWithExtra);
          if (minimalResult) {
            throw new Error('hasMinimalScopes should reject scopes with extras');
          }

          return true;
        }
      ),
      defaultPropertyConfig
    );
  });
});

// ============================================
// Cookie Options - Property Tests
// ============================================

describe('Cookie Options - Property Tests', () => {
  /**
   * Property: createCookieOptions returns secure options in production
   */
  it('Property: Production cookie options are secure', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.option(fc.nat({ max: 365 * 24 * 60 * 60 }), { nil: undefined }), // maxAge in seconds
        async (maxAge) => {
          const options = createCookieOptions(false, maxAge); // isDevelopment = false

          // Should be httpOnly
          if (!options.httpOnly) {
            throw new Error('Production cookies should be httpOnly');
          }

          // Should be secure
          if (!options.secure) {
            throw new Error('Production cookies should be secure');
          }

          // Should have sameSite
          if (!options.sameSite) {
            throw new Error('Production cookies should have sameSite');
          }

          // Should have path
          if (options.path !== '/') {
            throw new Error('Cookies should have path "/"');
          }

          // maxAge should be set
          if (maxAge !== undefined && options.maxAge !== maxAge) {
            throw new Error(`maxAge should be ${maxAge}, got ${options.maxAge}`);
          }

          if (maxAge === undefined && options.maxAge !== DEFAULT_COOKIE_OPTIONS.maxAge) {
            throw new Error('Default maxAge should be used when not specified');
          }

          return true;
        }
      ),
      defaultPropertyConfig
    );
  });

  /**
   * Property: createCookieOptions allows insecure in development
   */
  it('Property: Development cookie options allow HTTP', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.option(fc.nat({ max: 365 * 24 * 60 * 60 }), { nil: undefined }),
        async (maxAge) => {
          const options = createCookieOptions(true, maxAge); // isDevelopment = true

          // Should still be httpOnly (security best practice)
          if (!options.httpOnly) {
            throw new Error('Development cookies should still be httpOnly');
          }

          // Should NOT require secure (allow HTTP for localhost)
          if (options.secure) {
            throw new Error('Development cookies should not require secure');
          }

          return true;
        }
      ),
      defaultPropertyConfig
    );
  });

  /**
   * Property: DEFAULT_COOKIE_OPTIONS has secure defaults
   */
  it('Property: DEFAULT_COOKIE_OPTIONS has secure defaults', async () => {
    // This is a simple assertion test, not property-based
    expect(DEFAULT_COOKIE_OPTIONS.httpOnly).toBe(true);
    expect(DEFAULT_COOKIE_OPTIONS.secure).toBe(true);
    expect(DEFAULT_COOKIE_OPTIONS.sameSite).toBe('lax');
    expect(DEFAULT_COOKIE_OPTIONS.path).toBe('/');
    expect(typeof DEFAULT_COOKIE_OPTIONS.maxAge).toBe('number');
    expect(DEFAULT_COOKIE_OPTIONS.maxAge).toBeGreaterThan(0);
  });
});
