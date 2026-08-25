import * as fc from 'fast-check';
import { extractJsonFromResponse } from './response-parser';
import { defaultPropertyConfig } from '../test/utils';

describe('extractJsonFromResponse Property Tests', () => {
  it('should reliably extract JSON wrapped in markdown code blocks', () => {
    fc.assert(
      fc.property(
        fc.dictionary(fc.string(), fc.jsonValue()),
        fc.string().filter((s) => !s.includes('`')),
        fc.string().filter((s) => !s.includes('`')),
        fc.constantFrom('', 'json'),
        (jsonObj, prefix, suffix, lang) => {
          const jsonString = JSON.stringify(jsonObj);
          const markdownBlock = `\`\`\`${lang}\n${jsonString}\n\`\`\``;
          const fullResponse = `${prefix}${markdownBlock}${suffix}`;

          const result = extractJsonFromResponse(fullResponse);

          expect(result).toBe(jsonString.trim());
        },
      ),
      defaultPropertyConfig,
    );
  });

  it('should reliably extract JSON object directly without markdown', () => {
    fc.assert(
      fc.property(
        fc.dictionary(fc.string(), fc.jsonValue()),
        fc.string().filter((s) => !s.includes('```') && !s.includes('{')),
        fc.string().filter((s) => !s.includes('```') && !s.includes('}')),
        (jsonObj, prefix, suffix) => {
          const jsonString = JSON.stringify(jsonObj);
          const fullResponse = `${prefix}${jsonString}${suffix}`;

          const result = extractJsonFromResponse(fullResponse);

          expect(result).toBe(jsonString);
        },
      ),
      defaultPropertyConfig,
    );
  });

  it('should trim arbitrary text if no JSON pattern matches', () => {
    fc.assert(
      fc.property(
        fc.string().filter((s) => !s.includes('```') && !s.includes('{')),
        (text) => {
          const result = extractJsonFromResponse(text);
          expect(result).toBe(text.trim());
        },
      ),
      defaultPropertyConfig,
    );
  });
});
