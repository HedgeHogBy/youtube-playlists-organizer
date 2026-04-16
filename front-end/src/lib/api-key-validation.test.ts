/**
 * Unit tests for API key validation
 * Requirements: 4.3, 4.4
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  validateApiKeyFormat,
  detectProviderFromKey,
  validateApiKeyFormatAutoDetect,
  getSupportedProviders,
  getApiKeyFormatDescription,
  testApiKeyConnectivity,
  testApiKeyConnectivityAutoDetect,
  validateAndTestApiKey,
} from './api-key-validation';

describe('API Key Format Validation', () => {
  describe('validateApiKeyFormat', () => {
    // OpenAI key validation
    describe('OpenAI keys', () => {
      it('accepts valid OpenAI key format (sk-)', () => {
        const result = validateApiKeyFormat(
          'sk-abcdefghijklmnopqrstuvwxyz123456789012345678',
          'openai'
        );
        expect(result.valid).toBe(true);
        expect(result.provider).toBe('openai');
        expect(result.error).toBeUndefined();
      });

      it('accepts valid OpenAI project key format (sk-proj-)', () => {
        const result = validateApiKeyFormat(
          'sk-proj-abcdefghijklmnopqrstuvwxyz123456789012345678',
          'openai'
        );
        expect(result.valid).toBe(true);
        expect(result.provider).toBe('openai');
      });

      it('rejects OpenAI key that is too short', () => {
        const result = validateApiKeyFormat('sk-short', 'openai');
        expect(result.valid).toBe(false);
        expect(result.error).toBeDefined();
      });

      it('rejects key without sk- prefix for OpenAI', () => {
        const result = validateApiKeyFormat(
          'abcdefghijklmnopqrstuvwxyz123456789012345678',
          'openai'
        );
        expect(result.valid).toBe(false);
      });
    });

    // Google key validation
    describe('Google keys', () => {
      it('accepts valid Google API key format', () => {
        // Google API keys are exactly 39 chars: AIza + 35 chars
        const result = validateApiKeyFormat(
          'AIzaSyAbcdefghijklmnopqrstuvwxyz1234567',
          'google'
        );
        expect(result.valid).toBe(true);
        expect(result.provider).toBe('google');
      });

      it('rejects Google key without AIza prefix', () => {
        const result = validateApiKeyFormat(
          'ABCDSyAbcdefghijklmnopqrstuvwxyz1234567',
          'google'
        );
        expect(result.valid).toBe(false);
      });

      it('rejects Google key with wrong length', () => {
        const result = validateApiKeyFormat('AIzaSyAbc', 'google');
        expect(result.valid).toBe(false);
      });
    });

    // Anthropic key validation
    describe('Anthropic keys', () => {
      it('accepts valid Anthropic key format', () => {
        const result = validateApiKeyFormat(
          'sk-ant-abcdefghijklmnopqrstuvwxyz123456789012',
          'anthropic'
        );
        expect(result.valid).toBe(true);
        expect(result.provider).toBe('anthropic');
      });

      it('rejects Anthropic key without sk-ant- prefix', () => {
        const result = validateApiKeyFormat(
          'sk-abcdefghijklmnopqrstuvwxyz123456789012',
          'anthropic'
        );
        expect(result.valid).toBe(false);
      });
    });

    // Groq key validation
    describe('Groq keys', () => {
      it('accepts valid Groq key format', () => {
        const result = validateApiKeyFormat(
          'gsk_abcdefghijklmnopqrstuvwxyz123456789012',
          'groq'
        );
        expect(result.valid).toBe(true);
        expect(result.provider).toBe('groq');
      });

      it('rejects Groq key without gsk_ prefix', () => {
        const result = validateApiKeyFormat(
          'sk_abcdefghijklmnopqrstuvwxyz123456789012',
          'groq'
        );
        expect(result.valid).toBe(false);
      });
    });

    // Edge cases
    describe('edge cases', () => {
      it('rejects empty string', () => {
        const result = validateApiKeyFormat('', 'openai');
        expect(result.valid).toBe(false);
        expect(result.error).toBe('API key cannot be empty');
      });

      it('rejects whitespace-only string', () => {
        const result = validateApiKeyFormat('   ', 'openai');
        expect(result.valid).toBe(false);
        expect(result.error).toBe('API key cannot be empty');
      });

      it('trims whitespace from valid key', () => {
        const result = validateApiKeyFormat(
          '  sk-abcdefghijklmnopqrstuvwxyz123456789012345678  ',
          'openai'
        );
        expect(result.valid).toBe(true);
      });
    });
  });

  describe('detectProviderFromKey', () => {
    it('detects OpenAI provider', () => {
      expect(detectProviderFromKey('sk-abcdefghijklmnopqrstuvwxyz123456789012345678')).toBe('openai');
      expect(detectProviderFromKey('sk-proj-abcdefghijklmnopqrstuvwxyz123456789012345678')).toBe('openai');
    });

    it('detects Google provider', () => {
      expect(detectProviderFromKey('AIzaSyAbcdefghijklmnopqrstuvwxyz1234567')).toBe('google');
    });

    it('detects Anthropic provider', () => {
      expect(detectProviderFromKey('sk-ant-abcdefghijklmnopqrstuvwxyz123456789012')).toBe('anthropic');
    });

    it('detects Groq provider', () => {
      expect(detectProviderFromKey('gsk_abcdefghijklmnopqrstuvwxyz123456789012')).toBe('groq');
    });

    it('returns null for unrecognized format', () => {
      expect(detectProviderFromKey('unknown-key-format')).toBeNull();
    });

    it('returns null for empty string', () => {
      expect(detectProviderFromKey('')).toBeNull();
    });
  });

  describe('validateApiKeyFormatAutoDetect', () => {
    it('validates and detects OpenAI key', () => {
      const result = validateApiKeyFormatAutoDetect(
        'sk-abcdefghijklmnopqrstuvwxyz123456789012345678'
      );
      expect(result.valid).toBe(true);
      expect(result.provider).toBe('openai');
    });

    it('validates and detects Google key', () => {
      const result = validateApiKeyFormatAutoDetect(
        'AIzaSyAbcdefghijklmnopqrstuvwxyz1234567'
      );
      expect(result.valid).toBe(true);
      expect(result.provider).toBe('google');
    });

    it('returns error for unrecognized format', () => {
      const result = validateApiKeyFormatAutoDetect('unknown-format');
      expect(result.valid).toBe(false);
      expect(result.provider).toBeNull();
      expect(result.error).toContain('not recognized');
    });
  });

  describe('getSupportedProviders', () => {
    it('returns all supported providers', () => {
      const providers = getSupportedProviders();
      expect(providers).toContain('openai');
      expect(providers).toContain('google');
      expect(providers).toContain('anthropic');
      expect(providers).toContain('groq');
      expect(providers.length).toBe(4);
    });
  });

  describe('getApiKeyFormatDescription', () => {
    it('returns description for OpenAI', () => {
      const desc = getApiKeyFormatDescription('openai');
      expect(desc).toContain('sk-');
    });

    it('returns description for Google', () => {
      const desc = getApiKeyFormatDescription('google');
      expect(desc).toContain('AIza');
    });
  });
});

describe('API Key Connectivity Testing', () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch);
    mockFetch.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('testApiKeyConnectivity', () => {
    it('returns valid for successful OpenAI response', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ data: [] }),
      });

      const result = await testApiKeyConnectivity(
        'sk-abcdefghijklmnopqrstuvwxyz123456789012345678',
        'openai'
      );

      expect(result.valid).toBe(true);
      expect(result.provider).toBe('openai');
      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.openai.com/v1/models',
        expect.objectContaining({
          method: 'GET',
          headers: expect.objectContaining({
            Authorization: 'Bearer sk-abcdefghijklmnopqrstuvwxyz123456789012345678',
          }),
        })
      );
    });

    it('returns invalid for 401 unauthorized', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ error: { message: 'Invalid API key' } }),
      });

      const result = await testApiKeyConnectivity(
        'sk-abcdefghijklmnopqrstuvwxyz123456789012345678',
        'openai'
      );

      expect(result.valid).toBe(false);
      expect(result.error).toContain('Invalid API key');
    });

    it('returns valid for 429 rate limit (key is valid)', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({ error: { message: 'Rate limited' } }),
      });

      const result = await testApiKeyConnectivity(
        'sk-abcdefghijklmnopqrstuvwxyz123456789012345678',
        'openai'
      );

      expect(result.valid).toBe(true);
      expect(result.error).toContain('Rate limited');
    });

    it('returns invalid for format validation failure', async () => {
      const result = await testApiKeyConnectivity('invalid-key', 'openai');

      expect(result.valid).toBe(false);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('handles network errors gracefully', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      const result = await testApiKeyConnectivity(
        'sk-abcdefghijklmnopqrstuvwxyz123456789012345678',
        'openai'
      );

      expect(result.valid).toBe(false);
      expect(result.error).toContain('Connection failed');
    });

    it('uses correct endpoint for Google', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ models: [] }),
      });

      await testApiKeyConnectivity(
        'AIzaSyAbcdefghijklmnopqrstuvwxyz1234567',
        'google'
      );

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('generativelanguage.googleapis.com'),
        expect.any(Object)
      );
    });

    it('uses correct headers for Anthropic', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({}),
      });

      await testApiKeyConnectivity(
        'sk-ant-abcdefghijklmnopqrstuvwxyz123456789012',
        'anthropic'
      );

      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'x-api-key': 'sk-ant-abcdefghijklmnopqrstuvwxyz123456789012',
            'anthropic-version': '2023-06-01',
          }),
        })
      );
    });
  });

  describe('testApiKeyConnectivityAutoDetect', () => {
    it('auto-detects provider and tests connectivity', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ data: [] }),
      });

      const result = await testApiKeyConnectivityAutoDetect(
        'sk-abcdefghijklmnopqrstuvwxyz123456789012345678'
      );

      expect(result.valid).toBe(true);
      expect(result.provider).toBe('openai');
    });

    it('returns error for unrecognized key format', async () => {
      const result = await testApiKeyConnectivityAutoDetect('unknown-format');

      expect(result.valid).toBe(false);
      expect(result.error).toContain('Could not detect provider');
    });
  });

  describe('validateAndTestApiKey', () => {
    it('validates format and tests connectivity', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ data: [] }),
      });

      const result = await validateAndTestApiKey(
        'sk-abcdefghijklmnopqrstuvwxyz123456789012345678',
        'openai'
      );

      expect(result.valid).toBe(true);
      expect(result.provider).toBe('openai');
    });

    it('auto-detects provider when not provided', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ data: [] }),
      });

      const result = await validateAndTestApiKey(
        'sk-abcdefghijklmnopqrstuvwxyz123456789012345678'
      );

      expect(result.valid).toBe(true);
      expect(result.provider).toBe('openai');
    });

    it('returns format error without making network request', async () => {
      const result = await validateAndTestApiKey('invalid', 'openai');

      expect(result.valid).toBe(false);
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });
});
