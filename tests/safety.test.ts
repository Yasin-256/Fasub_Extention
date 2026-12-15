import { describe, it, expect, vi } from 'vitest';
import { parsePageState, parseRequest } from '../src/core/messages';
import { translateSafe } from '../src/translate/safe';

const state = { source: 'fasub-page', videoId: 'dQw4w9WgXcQ', ad: false, tracks: [{ languageCode: 'en', kind: '', vssId: '.en' }] };

describe('messages', () => {
  it('accepts a well formed page state', () => expect(parsePageState(state)?.videoId).toBe('dQw4w9WgXcQ'));
  it('rejects forged or malformed page states', () => {
    for (const bad of [null, 'x', { ...state, source: 'other' }, { ...state, videoId: '<img>' },
      { ...state, tracks: 'no' }, { ...state, tracks: [{ languageCode: '"><', kind: '', vssId: '.en' }] }])
      expect(parsePageState(bad)).toBeNull();
  });
  it('bounds translate requests', () => {
    expect(parseRequest({ type: 'translate', texts: ['a'] })).toMatchObject({ type: 'translate', texts: ['a'], lang: 'en' });
    expect(parseRequest({ type: 'translate', texts: Array(41).fill('a') })).toBeNull();
    expect(parseRequest({ type: 'translate', texts: ['a'.repeat(1001)] })).toBeNull();
    expect(parseRequest({ type: 'eval' })).toBeNull();
  });
});

describe('translateSafe', () => {
  it('retries once', async () => {
    const t = vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValue(['سلام']);
    expect(await translateSafe([{ name: 'a', translate: t }], ['hi'])).toEqual({ texts: ['سلام'], engine: 'a' });
  });
  it('uses the next translator, then the original text', async () => {
    const bad = { name: 'bad', translate: async () => { throw new Error(); } };
    expect((await translateSafe([bad, { name: 'b', translate: async () => ['x'] }], ['hi'])).engine).toBe('b');
    expect(await translateSafe([bad], ['hi'])).toEqual({ texts: ['hi'], engine: 'original' });
  });
  it('treats a wrong count as failure and times out a hung translator', async () => {
    expect((await translateSafe([{ name: 'n', translate: async () => [] }], ['hi'])).engine).toBe('original');
    expect((await translateSafe([{ name: 'h', translate: () => new Promise<string[]>(() => {}) }], ['hi'], 10)).engine).toBe('original');
  });
});

describe('status detail', () => {
  it('accepts a bounded detail string', () => {
    expect(parseRequest({ type: 'status', text: 'x', detail: 'de, en*' })).toEqual({ type: 'status', text: 'x', detail: 'de, en*', level: 'idle' });
    expect(parseRequest({ type: 'status', text: 'x', detail: 5 })).toEqual({ type: 'status', text: 'x', detail: '', level: 'idle' });
  });
});
