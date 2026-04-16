/**
 * Unit tests for OAuth URL generation and CSRF protection
 * Requirements: 1.1, 10.3
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  generateStateParameter,
  isValidStateFormat,
  generateOAuthUrl,
  parseOAuthUrl,
  hasRequiredScopes,
  hasMinimalScopes,
  storeState,
  validateAndConsumeState,
  YOUTUBE_OAUTH_SCOPES,
} from './auth';

describe('generateStateParameter', () => {
  it('should generate a 32-character hex string', async () => {
    const state = generateStateParameter();
    expect(state).toHaveLength(32);
    expect(/^[a-f0-9]{32}$/.test(state)).toBe(true);
  });

  it('should generate unique values on each call', async () => {
    const states = new Set<string>();
    for (let i = 0; i < 100; i++) {
      states.add(generateStateParameter());
    }
    // All 100 should be unique
    expect(states.size).toBe(100);
  });
});

describe('isValidStateFormat', () => {
  it('should return true for valid 32-char hex strings', async () => {
    expect(isValidStateFormat('a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4')).toBe(true);
    expect(isValidStateFormat('ABCDEF0123456789abcdef0123456789')).toBe(true);
  });

  it('should return false for invalid formats', async () => {
    expect(isValidStateFormat('')).toBe(false);
    expect(isValidStateFormat('short')).toBe(false);
    expect(isValidStateFormat('a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4extra')).toBe(false);
    expect(isValidStateFormat('g1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4')).toBe(false); // 'g' is not hex
  });
});

describe('generateOAuthUrl', () => {
  const validConfig = {
    clientId: 'test-client-id.apps.googleusercontent.com',
    redirectUri: 'http://localhost:3000/api/auth/callback',
  };

  it('should generate a valid OAuth URL with all required parameters', async () => {
    const result = generateOAuthUrl(validConfig);
    
    expect(result.url).toContain('https://accounts.google.com/o/oauth2/v2/auth');
    expect(result.url).toContain(`client_id=${encodeURIComponent(validConfig.clientId)}`);
    expect(result.url).toContain(`redirect_uri=${encodeURIComponent(validConfig.redirectUri)}`);
    expect(result.url).toContain('response_type=code');
    expect(result.url).toContain(`state=${result.state}`);
    expect(result.url).toContain('access_type=offline');
  });

  it('should include YouTube OAuth scopes', async () => {
    const result = generateOAuthUrl(validConfig);
    
    for (const scope of YOUTUBE_OAUTH_SCOPES) {
      expect(result.url).toContain(encodeURIComponent(scope));
    }
  });

  it('should generate a valid state parameter', async () => {
    const result = generateOAuthUrl(validConfig);
    
    expect(isValidStateFormat(result.state)).toBe(true);
  });

  it('should throw error for missing clientId', async () => {
    expect(() => generateOAuthUrl({ clientId: '', redirectUri: validConfig.redirectUri }))
      .toThrow('clientId is required');
  });

  it('should throw error for missing redirectUri', async () => {
    expect(() => generateOAuthUrl({ clientId: validConfig.clientId, redirectUri: '' }))
      .toThrow('redirectUri is required');
  });

  it('should allow custom scopes', async () => {
    const customScopes = ['https://www.googleapis.com/auth/youtube.readonly'];
    const result = generateOAuthUrl({ ...validConfig, scopes: customScopes });
    
    const parsed = parseOAuthUrl(result.url);
    expect(parsed?.scope).toBe(customScopes[0]);
  });
});

describe('parseOAuthUrl', () => {
  it('should parse a valid OAuth URL', async () => {
    const result = generateOAuthUrl({
      clientId: 'test-client-id',
      redirectUri: 'http://localhost:3000/callback',
    });
    
    const parsed = parseOAuthUrl(result.url);
    
    expect(parsed).not.toBeNull();
    expect(parsed?.clientId).toBe('test-client-id');
    expect(parsed?.redirectUri).toBe('http://localhost:3000/callback');
    expect(parsed?.responseType).toBe('code');
    expect(parsed?.state).toBe(result.state);
    expect(parsed?.accessType).toBe('offline');
  });

  it('should return null for invalid URLs', async () => {
    expect(parseOAuthUrl('not-a-url')).toBeNull();
    expect(parseOAuthUrl('https://example.com')).toBeNull(); // Missing required params
  });
});

describe('hasRequiredScopes', () => {
  it('should return true when all required scopes are present', async () => {
    const scopes = YOUTUBE_OAUTH_SCOPES.join(' ');
    expect(hasRequiredScopes(scopes)).toBe(true);
  });

  it('should return true when extra scopes are present', async () => {
    const scopes = [...YOUTUBE_OAUTH_SCOPES, 'https://extra.scope'].join(' ');
    expect(hasRequiredScopes(scopes)).toBe(true);
  });

  it('should return false when required scopes are missing', async () => {
    expect(hasRequiredScopes('https://www.googleapis.com/auth/youtube.readonly')).toBe(false);
    expect(hasRequiredScopes('')).toBe(false);
  });

  it('should accept array input', async () => {
    expect(hasRequiredScopes([...YOUTUBE_OAUTH_SCOPES])).toBe(true);
  });
});

describe('hasMinimalScopes', () => {
  it('should return true when scopes are exactly the minimum required', async () => {
    const scopes = YOUTUBE_OAUTH_SCOPES.join(' ');
    expect(hasMinimalScopes(scopes)).toBe(true);
  });

  it('should return false when extra scopes are present', async () => {
    const scopes = [...YOUTUBE_OAUTH_SCOPES, 'https://extra.scope'].join(' ');
    expect(hasMinimalScopes(scopes)).toBe(false);
  });

  it('should return false when required scopes are missing', async () => {
    expect(hasMinimalScopes('https://www.googleapis.com/auth/youtube.readonly')).toBe(false);
  });
});

describe('State validation', () => {
  beforeEach(() => {
    // Clear any stored states between tests
  });

  it('should validate and consume a stored state', async () => {
    const state = generateStateParameter();
    const redirectUri = 'http://localhost:3000/callback';
    
    storeState(state, redirectUri);
    
    // First validation should succeed
    expect(validateAndConsumeState(state, redirectUri)).toBe(true);
    
    // Second validation should fail (state consumed)
    expect(validateAndConsumeState(state, redirectUri)).toBe(false);
  });

  it('should reject unknown states', async () => {
    expect(validateAndConsumeState('unknown-state-12345678901234567', 'http://localhost:3000')).toBe(false);
  });

  it('should reject mismatched redirect URIs', async () => {
    const state = generateStateParameter();
    storeState(state, 'http://localhost:3000/callback');
    
    expect(validateAndConsumeState(state, 'http://different-uri.com/callback')).toBe(false);
  });
});

describe('YOUTUBE_OAUTH_SCOPES', () => {
  it('should contain exactly the minimum required scopes', async () => {
    expect(YOUTUBE_OAUTH_SCOPES).toHaveLength(2);
    expect(YOUTUBE_OAUTH_SCOPES).toContain('https://www.googleapis.com/auth/youtube.readonly');
    expect(YOUTUBE_OAUTH_SCOPES).toContain('https://www.googleapis.com/auth/youtube');
  });
});

// ============================================
// Token Encryption Tests
// Requirements: 1.2, 10.1
// ============================================

import {
  encryptToken,
  decryptToken,
  encryptTokenPair,
  decryptTokenPair,
  isEncrypted,
  serializeForCookie,
  deserializeFromCookie,
  createCookieOptions,
  DEFAULT_COOKIE_OPTIONS,
  TOKEN_COOKIE_NAME,
  type TokenPair,
  type EncryptedData,
} from './auth';

const TEST_SECRET = 'test-secret-key-that-is-at-least-32-characters-long';

describe('Token Encryption', () => {
  describe('encryptToken', () => {
    it('should encrypt a plaintext string', async () => {
      const plaintext = 'my-secret-token';
      const result = await encryptToken(plaintext, TEST_SECRET);
      
      expect(result).toHaveProperty('encrypted');
      expect(result).toHaveProperty('version', 1);
      expect(result.encrypted).not.toBe(plaintext);
      expect(result.encrypted.length).toBeGreaterThan(0);
    });

    it('should produce different ciphertext for same plaintext (due to random IV)', async () => {
      const plaintext = 'my-secret-token';
      const result1 = await encryptToken(plaintext, TEST_SECRET);
      const result2 = await encryptToken(plaintext, TEST_SECRET);
      
      expect(result1.encrypted).not.toBe(result2.encrypted);
    });

    it('should throw error for empty plaintext', async () => {
      await expect(encryptToken('', TEST_SECRET)).rejects.toThrow('Plaintext is required');
    });

    it('should throw error for short secret', async () => {
      await expect(encryptToken('test', 'short')).rejects.toThrow('Secret must be at least 32 characters');
    });
  });

  describe('decryptToken', () => {
    it('should decrypt an encrypted token back to original', async () => {
      const plaintext = 'my-secret-token-12345';
      const encrypted = await encryptToken(plaintext, TEST_SECRET);
      const decrypted = await decryptToken(encrypted, TEST_SECRET);
      
      expect(decrypted).toBe(plaintext);
    });

    it('should handle special characters', async () => {
      const plaintext = 'token-with-special-chars!@#$%^&*()_+-=[]{}|;:,.<>?';
      const encrypted = await encryptToken(plaintext, TEST_SECRET);
      const decrypted = await decryptToken(encrypted, TEST_SECRET);
      
      expect(decrypted).toBe(plaintext);
    });

    it('should handle unicode characters', async () => {
      const plaintext = 'token-with-unicode-🔐🔑🛡️';
      const encrypted = await encryptToken(plaintext, TEST_SECRET);
      const decrypted = await decryptToken(encrypted, TEST_SECRET);
      
      expect(decrypted).toBe(plaintext);
    });

    it('should throw error for wrong secret', async () => {
      const plaintext = 'my-secret-token';
      const encrypted = await encryptToken(plaintext, TEST_SECRET);
      const wrongSecret = 'wrong-secret-key-that-is-at-least-32-characters';
      
      await expect(decryptToken(encrypted, wrongSecret)).rejects.toThrow();
    });

    it('should throw error for tampered ciphertext', async () => {
      const plaintext = 'my-secret-token';
      const encrypted = await encryptToken(plaintext, TEST_SECRET);
      
      // Tamper with the encrypted data
      const tampered: EncryptedData = {
        ...encrypted,
        encrypted: encrypted.encrypted.slice(0, -4) + 'XXXX',
      };
      
      await expect(decryptToken(tampered, TEST_SECRET)).rejects.toThrow();
    });

    it('should throw error for invalid encrypted data', async () => {
      await expect(decryptToken({ encrypted: 'invalid', version: 1 }, TEST_SECRET)).rejects.toThrow();
    });
  });

  describe('encryptTokenPair / decryptTokenPair', () => {
    const tokenPair: TokenPair = {
      accessToken: 'ya29.access-token-here',
      refreshToken: '1//refresh-token-here',
      expiresAt: Date.now() + 3600000,
    };

    it('should encrypt and decrypt a token pair', async () => {
      const encrypted = await encryptTokenPair(tokenPair, TEST_SECRET);
      const decrypted = await decryptTokenPair(encrypted, TEST_SECRET);
      
      expect(decrypted.accessToken).toBe(tokenPair.accessToken);
      expect(decrypted.refreshToken).toBe(tokenPair.refreshToken);
      expect(decrypted.expiresAt).toBe(tokenPair.expiresAt);
    });

    it('should throw error for invalid token pair structure', async () => {
      const invalidJson = await encryptToken('{"invalid": "data"}', TEST_SECRET);
      
      await expect(decryptTokenPair(invalidJson, TEST_SECRET)).rejects.toThrow('Invalid token pair');
    });
  });

  describe('isEncrypted', () => {
    it('should return true for valid encrypted data', async () => {
      const encrypted = await encryptToken('test', TEST_SECRET);
      expect(isEncrypted(encrypted)).toBe(true);
    });

    it('should return false for null', async () => {
      expect(isEncrypted(null)).toBe(false);
    });

    it('should return false for undefined', async () => {
      expect(isEncrypted(undefined)).toBe(false);
    });

    it('should return false for plain string', async () => {
      expect(isEncrypted('plain-text')).toBe(false);
    });

    it('should return false for object without encrypted field', async () => {
      expect(isEncrypted({ version: 1 })).toBe(false);
    });

    it('should return false for object without version field', async () => {
      expect(isEncrypted({ encrypted: 'abc' })).toBe(false);
    });

    it('should return false for too short encrypted data', async () => {
      expect(isEncrypted({ encrypted: 'abc', version: 1 })).toBe(false);
    });
  });
});

describe('Cookie Serialization', () => {
  describe('serializeForCookie / deserializeFromCookie', () => {
    it('should serialize and deserialize encrypted data', async () => {
      const encrypted = await encryptToken('test-token', TEST_SECRET);
      const serialized = serializeForCookie(encrypted);
      const deserialized = deserializeFromCookie(serialized);
      
      expect(deserialized.encrypted).toBe(encrypted.encrypted);
      expect(deserialized.version).toBe(encrypted.version);
    });

    it('should throw error for invalid cookie value', async () => {
      expect(() => deserializeFromCookie('')).toThrow('Invalid cookie value');
      expect(() => deserializeFromCookie('not-json')).toThrow();
    });

    it('should throw error for non-encrypted cookie data', async () => {
      expect(() => deserializeFromCookie('{"foo": "bar"}')).toThrow('does not contain valid encrypted data');
    });
  });

  describe('createCookieOptions', () => {
    it('should return secure options for production', async () => {
      const options = createCookieOptions(false);
      
      expect(options.httpOnly).toBe(true);
      expect(options.secure).toBe(true);
      expect(options.sameSite).toBe('lax');
      expect(options.path).toBe('/');
    });

    it('should allow HTTP in development', async () => {
      const options = createCookieOptions(true);
      
      expect(options.httpOnly).toBe(true);
      expect(options.secure).toBe(false);
    });

    it('should allow custom maxAge', async () => {
      const customMaxAge = 7 * 24 * 60 * 60; // 7 days
      const options = createCookieOptions(false, customMaxAge);
      
      expect(options.maxAge).toBe(customMaxAge);
    });
  });

  describe('DEFAULT_COOKIE_OPTIONS', () => {
    it('should have secure defaults', async () => {
      expect(DEFAULT_COOKIE_OPTIONS.httpOnly).toBe(true);
      expect(DEFAULT_COOKIE_OPTIONS.secure).toBe(true);
      expect(DEFAULT_COOKIE_OPTIONS.sameSite).toBe('lax');
    });
  });

  describe('TOKEN_COOKIE_NAME', () => {
    it('should be defined', async () => {
      expect(TOKEN_COOKIE_NAME).toBe('yt_organizer_tokens');
    });
  });
});
