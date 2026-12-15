import { describe, it, expect } from 'vitest';
import { parseSettings, DEFAULT_SETTINGS } from '../src/core/settings';
import { parseRequest } from '../src/core/messages';
import { Session } from '../src/core/session';

describe('settings', () => {
  it('falls back to defaults for junk', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('x')).toEqual(DEFAULT_SETTINGS);
  });
  it('keeps valid values and drops invalid ones', () => {
    const s = parseSettings({ gemini: { key: 'AIzaSy_abc-123456789', model: 'gemini-3.5-flash-lite' }, microsoft: { key: 'a b', region: 'West Europe!' } });
    expect(s.gemini).toEqual({ key: 'AIzaSy_abc-123456789', model: 'gemini-3.5-flash-lite' });
    expect(s.microsoft).toEqual({ key: '', region: '' });
    expect(parseSettings({ gemini: { key: 'k'.repeat(5000), model: '../../x' } }).gemini).toEqual({ key: '', model: DEFAULT_SETTINGS.gemini.model });
  });
});

describe('translate request validation', () => {
  const base = { type: 'translate', texts: ['a'], lang: 'de', context: ['c'], urgent: true };
  it('accepts the new fields', () => expect(parseRequest(base)).toEqual(base));
  it('defaults and bounds', () => {
    expect(parseRequest({ type: 'translate', texts: ['a'] })).toEqual({ type: 'translate', texts: ['a'], lang: 'en', context: [], urgent: false });
    expect(parseRequest({ ...base, lang: 'de"><' })).toMatchObject({ lang: 'en' });
    expect(parseRequest({ ...base, context: Array(6).fill('c') })).toBeNull();
    expect(parseRequest({ ...base, texts: Array(41).fill('a') })).toBeNull();
    expect(parseRequest({ ...base, texts: Array(40).fill('a') })).not.toBeNull();
  });
});

describe('Session batching', () => {
  const cues = Array.from({ length: 30 }, (_, i) => ({ start: i * 2, end: i * 2 + 1.5, text: `Line ${i}.` }));
  const rec = () => { const calls: { texts: string[]; context: string[]; urgent: boolean; lang: string }[] = [];
    return { calls, fn: async (r: { texts: string[]; context: string[]; urgent: boolean; lang: string }) => { calls.push(r); return { texts: r.texts.map(t => 'fa:' + t), engine: 'gemini' }; } }; };
  it('sends a small urgent batch when playback is close, a large one when ahead', async () => {
    const r = rec(); const s = new Session(r.fn); s.load(cues, false, false, 'en');
    await s.pump(0);
    expect(r.calls[0]).toMatchObject({ urgent: true, lang: 'en' }); expect(r.calls[0]!.texts).toHaveLength(4);
    await s.pump(0);
    expect(r.calls[1]!.urgent).toBe(false); expect(r.calls[1]!.texts.length).toBeGreaterThan(4); expect(r.calls[1]!.texts.length).toBeLessThanOrEqual(24);
  });
  it('passes up to three earlier sentences as context', async () => {
    const r = rec(); const s = new Session(r.fn); s.load(cues, false, false, 'en');
    await s.pump(0); await s.pump(0);
    expect(r.calls[1]!.context).toEqual(['Line 1.', 'Line 2.', 'Line 3.']);
  });
  it('hides the overlay text for unsupported sources', async () => {
    const s = new Session(async r => ({ texts: r.texts, engine: 'unsupported' })); s.load(cues, false, false, 'de');
    await s.pump(0);
    expect([s.textAt(0.5), s.engine]).toEqual([null, 'unsupported']);
  });
  it('remembers the note from the router', async () => {
    const s = new Session(async r => ({ texts: r.texts, engine: 'bergamot', note: 'quota' })); s.load(cues, false, false, 'en');
    await s.pump(0); expect(s.note).toBe('quota');
  });
});

describe('settings: google free switch', () => {
  it('is off by default and only an explicit true turns it on', () => {
    expect(DEFAULT_SETTINGS.google.enabled).toBe(false);
    expect(parseSettings({ google: { enabled: true } }).google.enabled).toBe(true);
    for (const v of ['true', 1, null, {}]) expect(parseSettings({ google: { enabled: v } }).google.enabled).toBe(false);
  });
});
