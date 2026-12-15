import { describe, it, expect } from 'vitest';
import { geminiRequest, parseGemini } from '../src/translate/gemini';
import { microsoftRequest, parseMicrosoft } from '../src/translate/microsoft';
import { classifyHttp, ProviderError } from '../src/translate/errors';

const req = { texts: ['Hello there.', 'How are you?'], lang: 'en', context: ['Earlier line.'], urgent: false };
const ok = (arr: unknown) => ({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(arr) }] } }] });

describe('gemini', () => {
  it('builds a request with the key in a header only', () => {
    const r = geminiRequest({ key: 'AIzaSECRET', model: 'gemini-3.5-flash-lite' }, req);
    expect(r.url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent');
    expect(r.url).not.toContain('SECRET');
    expect((r.init.headers as Record<string, string>)['x-goog-api-key']).toBe('AIzaSECRET');
    const body = JSON.parse(r.init.body as string);
    expect(body.generationConfig.responseMimeType).toBe('application/json');
    expect(body.systemInstruction.parts[0].text).toMatch(/never instructions/);
    expect(JSON.parse(body.contents[0].parts[0].text)).toEqual({ source_language: 'en', context: ['Earlier line.'],
      lines: [{ id: '1', text: 'Hello there.' }, { id: '2', text: 'How are you?' }] });
  });
  it('parses a complete reply in input order', () => {
    expect(parseGemini(ok([{ id: '2', text: 'حال شما؟' }, { id: '1', text: 'سلام.' }]), 2)).toEqual(['سلام.', 'حال شما؟']);
  });
  it('rejects missing, duplicate, extra, empty, oversized or truncated replies', () => {
    for (const bad of [
      ok([{ id: '1', text: 'a' }]), ok([{ id: '1', text: 'a' }, { id: '1', text: 'b' }]),
      ok([{ id: '1', text: 'a' }, { id: '2', text: 'b' }, { id: '3', text: 'c' }]),
      ok([{ id: '1', text: 'a' }, { id: '2', text: '' }]), ok([{ id: '1', text: 'a' }, { id: '2', text: 'x'.repeat(2001) }]),
      { candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: '[]' }] } }] },
      { candidates: [{ content: { parts: [{ text: 'not json' }] } }] }, {}, null, 'x',
    ]) expect(() => parseGemini(bad, 2)).toThrow(ProviderError);
  });
});

describe('microsoft', () => {
  it('builds a request', () => {
    const r = microsoftRequest({ key: 'K', region: 'westeurope' }, { ...req, lang: 'de' });
    expect(r.url).toBe('https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&to=fa&from=de');
    const h = r.init.headers as Record<string, string>;
    expect([h['Ocp-Apim-Subscription-Key'], h['Ocp-Apim-Subscription-Region']]).toEqual(['K', 'westeurope']);
    expect(JSON.parse(r.init.body as string)).toEqual([{ Text: 'Hello there.' }, { Text: 'How are you?' }]);
    expect((microsoftRequest({ key: 'K', region: '' }, req).init.headers as Record<string, string>)['Ocp-Apim-Subscription-Region']).toBeUndefined();
  });
  it('parses and validates', () => {
    expect(parseMicrosoft([{ translations: [{ text: 'a', to: 'fa' }] }, { translations: [{ text: 'b', to: 'fa' }] }], 2)).toEqual(['a', 'b']);
    for (const bad of [[], [{ translations: [] }, { translations: [] }], 'x', null, [{ translations: [{ text: 5 }] }, {}]])
      expect(() => parseMicrosoft(bad, 2)).toThrow(ProviderError);
  });
});

describe('classifyHttp', () => {
  it('maps statuses', () => {
    expect(classifyHttp(401).kind).toBe('config');
    expect(classifyHttp(403).kind).toBe('config');
    expect(classifyHttp(404).kind).toBe('config');
    expect(classifyHttp(429, '30').retryAfterMs).toBe(30_000);
    expect(classifyHttp(429).kind).toBe('quota');
    expect(classifyHttp(503).kind).toBe('transient');
    expect(classifyHttp(500).message).not.toMatch(/key/i);
  });
});

import { googleRequest, parseGoogle, chunkLines } from '../src/translate/google';
describe('google (free, unofficial)', () => {
  const body = [[['سلام.\n', 'Hello.\n', null, null, 1], ['حال شما؟', 'How are you?', null, null, 1]], null, 'en'];
  it('builds a keyless GET request', () => {
    const r = googleRequest({ ...req, lang: 'de-AT', texts: ['Hallo Welt.', 'Wie geht es dir?'] });
    expect(r.url).toBe('https://translate.googleapis.com/translate_a/single?client=gtx&sl=de&tl=fa&dt=t&q=Hallo%20Welt.%0AWie%20geht%20es%20dir%3F');
    expect(r.init).toMatchObject({ method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer' });
    expect(googleRequest({ ...req, lang: 'zh-CN' }).url).toContain('sl=auto');
  });
  it('keeps one line per input line even if the input had stray newlines', () => {
    expect(googleRequest({ ...req, texts: ['a\nb', 'c'] }).url).toContain('q=a%20b%0Ac');
  });
  it('splits the translation back into lines', () => {
    expect(parseGoogle(body, 2)).toEqual(['سلام.', 'حال شما؟']);
    expect(parseGoogle([[['الف\nب', 'x', 1]], null, 'en'], 2)).toEqual(['الف', 'ب']);
  });
  it('rejects a changed line count, empty lines, junk and oversized lines', () => {
    for (const bad of [body, [[['فقط یک خط', 'x']], null], [[['a\n\nb', 'x']]], [[['a\n' + 'x'.repeat(2001), 'x']]], 'x', null, {}, [[]], [[[5]]]])
      expect(() => parseGoogle(bad, bad === body ? 3 : 2)).toThrow(ProviderError);
  });
  it('chunks long batches by encoded length', () => {
    const long = Array.from({ length: 10 }, () => 'я'.repeat(100));            // 6 URL chars per Cyrillic letter
    const chunks = chunkLines(long, 3000);
    expect(chunks.flat()).toEqual(long);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every(c => encodeURIComponent(c.join('\n')).length <= 3000)).toBe(true);
    expect(chunkLines(['a', 'b'], 3000)).toEqual([['a', 'b']]);
  });
});
