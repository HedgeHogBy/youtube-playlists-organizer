/**
 * Property-based tests for API key format validation
 * 
 * **Feature: youtube-playlist-organizer, Property 8: API Key Format Validation**
 * **Validates: Requirements 4.3**
 * 
 * Property 8: API Key Format Validation
 * *For any* string input as API key, the validation function SHALL correctly identify 
 * valid OpenAI API key format (starts with "sk-", appropriate length) and reject invalid formats.
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  validateApiKeyFormat,
  detectProviderFromKey,
  validateApiKeyFormatAutoDetect,
  type LLMProvider,
} from './api-key-validation';
import {
  openAiApiKeyArbitrary,
  openAiProjectApiKeyArbitrary,
  googleApiKeyArbitrary,
  anthropicApiKeyArbitrary,
  groqApiKeyArbitrary,
  anyValidApiKeyArbitrary,
  invalidApiKeyArbitrary,
} from '@/test/arbitraries';

describe('Property 8: API Key Format Validation', () => {
  /**
   * Property: Valid OpenAI keys (sk-) are always accepted
   * For any valid OpenAI API key format, validateApiKeyFormat SHALL return valid=true
   */
  it('accepts all valid OpenAI keys (sk-)', () => {
    fc.assert(
      fc.property(openAiApiKeyArbitrary, (apiKey) => {
        const result = validateApiKeyFormat(apiKey, 'openai');
        expect(result.valid).toBe(true);
        expect(result.provider).toBe('openai');
        expect(result.error).toBeUndefined();
      }),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Valid OpenAI project keys (sk-proj-) are always accepted
   * For any valid OpenAI project API key format, validateApiKeyFormat SHALL return valid=true
   */
  it('accepts all valid OpenAI project keys (sk-proj-)', () => {
    fc.assert(
      fc.property(openAiProjectApiKeyArbitrary, (apiKey) => {
        const result = validateApiKeyFormat(apiKey, 'openai');
        expect(result.valid).toBe(true);
        expect(result.provider).toBe('openai');
        expect(result.error).toBeUndefined();
      }),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Valid Google keys are always accepted
   * For any valid Google API key format, validateApiKeyFormat SHALL return valid=true
   */
  it('accepts all valid Google API keys', () => {
    fc.assert(
      fc.property(googleApiKeyArbitrary, (apiKey) => {
        const result = validateApiKeyFormat(apiKey, 'google');
        expect(result.valid).toBe(true);
        expect(result.provider).toBe('google');
        expect(result.error).toBeUndefined();
      }),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Valid Anthropic keys are always accepted
   * For any valid Anthropic API key format, validateApiKeyFormat SHALL return valid=true
   */
  it('accepts all valid Anthropic API keys', () => {
    fc.assert(
      fc.property(anthropicApiKeyArbitrary, (apiKey) => {
        const result = validateApiKeyFormat(apiKey, 'anthropic');
        expect(result.valid).toBe(true);
        expect(result.provider).toBe('anthropic');
        expect(result.error).toBeUndefined();
      }),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Valid Groq keys are always accepted
   * For any valid Groq API key format, validateApiKeyFormat SHALL return valid=true
   */
  it('accepts all valid Groq API keys', () => {
    fc.assert(
      fc.property(groqApiKeyArbitrary, (apiKey) => {
        const result = validateApiKeyFormat(apiKey, 'groq');
        expect(result.valid).toBe(true);
        expect(result.provider).toBe('groq');
        expect(result.error).toBeUndefined();
      }),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Provider detection is consistent with format validation
   * For any valid API key, detectProviderFromKey SHALL return the same provider
   * that validateApiKeyFormat accepts
   */
  it('provider detection is consistent with format validation', () => {
    fc.assert(
      fc.property(anyValidApiKeyArbitrary, (apiKey) => {
        const detectedProvider = detectProviderFromKey(apiKey);
        expect(detectedProvider).not.toBeNull();
        
        // Validation with detected provider should succeed
        const result = validateApiKeyFormat(apiKey, detectedProvider as LLMProvider);
        expect(result.valid).toBe(true);
        expect(result.provider).toBe(detectedProvider);
      }),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Auto-detect validation is consistent with manual validation
   * For any valid API key, validateApiKeyFormatAutoDetect SHALL return the same
   * result as validateApiKeyFormat with the correct provider
   */
  it('auto-detect validation matches manual validation', () => {
    fc.assert(
      fc.property(anyValidApiKeyArbitrary, (apiKey) => {
        const autoResult = validateApiKeyFormatAutoDetect(apiKey);
        expect(autoResult.valid).toBe(true);
        expect(autoResult.provider).not.toBeNull();
        
        // Manual validation should match
        const manualResult = validateApiKeyFormat(apiKey, autoResult.provider as LLMProvider);
        expect(manualResult.valid).toBe(autoResult.valid);
        expect(manualResult.provider).toBe(autoResult.provider);
      }),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Invalid keys are always rejected
   * For any string that doesn't match a valid API key format, validation SHALL fail
   */
  it('rejects all invalid API keys', () => {
    fc.assert(
      fc.property(invalidApiKeyArbitrary, (apiKey) => {
        const autoResult = validateApiKeyFormatAutoDetect(apiKey);
        expect(autoResult.valid).toBe(false);
        
        // Also test against each provider explicitly
        const providers: LLMProvider[] = ['openai', 'google', 'anthropic', 'groq'];
        for (const provider of providers) {
          const result = validateApiKeyFormat(apiKey, provider);
          expect(result.valid).toBe(false);
        }
      }),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Whitespace handling is consistent
   * For any valid API key with leading/trailing whitespace, validation SHALL
   * still succeed (keys are trimmed)
   */
  it('handles whitespace consistently for valid keys', () => {
    fc.assert(
      fc.property(
        anyValidApiKeyArbitrary,
        fc.string({ minLength: 0, maxLength: 5 }).filter(s => s.trim() === ''),
        fc.string({ minLength: 0, maxLength: 5 }).filter(s => s.trim() === ''),
        (apiKey, leadingSpace, trailingSpace) => {
          const paddedKey = leadingSpace + apiKey + trailingSpace;
          const autoResult = validateApiKeyFormatAutoDetect(paddedKey);
          expect(autoResult.valid).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Cross-provider validation correctly rejects mismatched keys
   * For any valid API key of one provider, validation against a different provider SHALL fail
   */
  it('rejects keys validated against wrong provider', () => {
    const providerKeyPairs: [LLMProvider, fc.Arbitrary<string>][] = [
      ['openai', openAiApiKeyArbitrary],
      ['google', googleApiKeyArbitrary],
      ['anthropic', anthropicApiKeyArbitrary],
      ['groq', groqApiKeyArbitrary],
    ];

    for (const [correctProvider, keyArbitrary] of providerKeyPairs) {
      fc.assert(
        fc.property(keyArbitrary, (apiKey) => {
          // Validate against all other providers - should fail
          const otherProviders = providerKeyPairs
            .map(([p]) => p)
            .filter(p => p !== correctProvider);
          
          for (const wrongProvider of otherProviders) {
            const result = validateApiKeyFormat(apiKey, wrongProvider);
            expect(result.valid).toBe(false);
          }
        }),
        { numRuns: 25 } // Fewer runs since we test multiple providers per key
      );
    }
  });

  /**
   * Property: Empty and whitespace-only strings are always rejected
   * For any string that is empty or contains only whitespace, validation SHALL fail
   */
  it('rejects empty and whitespace-only strings', () => {
    const whitespaceArbitrary = fc.oneof(
      fc.constant(''),
      fc.array(fc.constantFrom(' ', '\t', '\n', '\r'), { minLength: 1, maxLength: 10 })
        .map(chars => chars.join(''))
    );

    fc.assert(
      fc.property(whitespaceArbitrary, (apiKey) => {
        const autoResult = validateApiKeyFormatAutoDetect(apiKey);
        expect(autoResult.valid).toBe(false);
        expect(autoResult.error).toBe('API key cannot be empty');
        
        // Also test against each provider
        const providers: LLMProvider[] = ['openai', 'google', 'anthropic', 'groq'];
        for (const provider of providers) {
          const result = validateApiKeyFormat(apiKey, provider);
          expect(result.valid).toBe(false);
          expect(result.error).toBe('API key cannot be empty');
        }
      }),
      { numRuns: 100 }
    );
  });
});
