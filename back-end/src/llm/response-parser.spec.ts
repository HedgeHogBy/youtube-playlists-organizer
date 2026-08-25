import { extractJsonFromResponse } from './response-parser';

describe('extractJsonFromResponse', () => {
  it('should extract JSON from markdown code block', () => {
    const response = '```json\n{"categories": []}\n```';
    const json = extractJsonFromResponse(response);

    expect(json).toBe('{"categories": []}');
  });

  it('should extract JSON from plain code block', () => {
    const response = '```\n{"categories": []}\n```';
    const json = extractJsonFromResponse(response);

    expect(json).toBe('{"categories": []}');
  });

  it('should extract JSON object directly', () => {
    const response = 'Here is the result: {"categories": []}';
    const json = extractJsonFromResponse(response);

    expect(json).toBe('{"categories": []}');
  });

  it('should return trimmed response if no JSON found', () => {
    const response = '  no json here  ';
    const json = extractJsonFromResponse(response);

    expect(json).toBe('no json here');
  });

  it('should extract JSON from markdown code block with surrounding garbage text', () => {
    const response =
      'Here is your JSON output:\n```json\n{"categories": [{"name": "test"}]}\n```\nHope this helps!';
    const json = extractJsonFromResponse(response);

    expect(json).toBe('{"categories": [{"name": "test"}]}');
  });

  it('should extract JSON object directly with surrounding garbage text', () => {
    const response =
      'Here is the result: \n{"categories": [{"name": "test"}]}\n This is some text after.';
    const json = extractJsonFromResponse(response);

    expect(json).toBe('{"categories": [{"name": "test"}]}');
  });

  it('should handle multiple markdown code blocks by returning the first one', () => {
    const response =
      '```json\n{"categories": [{"name": "first"}]}\n```\nSome text\n```json\n{"categories": [{"name": "second"}]}\n```';
    const json = extractJsonFromResponse(response);

    expect(json).toBe('{"categories": [{"name": "first"}]}');
  });

  it('should extract JSON even with tricky characters inside and outside', () => {
    const response =
      'Garbage } { text ```json\n{"categories": [{"name": "tricky } { test"}]}\n```\n More } garbage {';
    const json = extractJsonFromResponse(response);

    expect(json).toBe('{"categories": [{"name": "tricky } { test"}]}');
  });

  it('should handle empty string response', () => {
    const response = '';
    const json = extractJsonFromResponse(response);

    expect(json).toBe('');
  });

  it('should return the original string if it is just a string that looks like an array without proper json wrappers', () => {
    const response = ' [1, 2, 3] ';
    const json = extractJsonFromResponse(response);

    expect(json).toBe('[1, 2, 3]');
  });
});
