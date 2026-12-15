import { describe, it, expect } from 'vitest';
import { T, statusLevel } from '../src/core/copy';
import { engineStatus } from '../src/core/status';
import { parsePageState, parseRequest } from '../src/core/messages';

const flat = (o: unknown): string[] => (typeof o === 'string' ? [o] : typeof o === 'function' ? [String((o as (x: string) => string)('de'))] : Object.values(o as object).flatMap(flat));

describe('copy', () => {
  it('has no leftover references to dropped features and no double spaces', () => {
    for (const s of flat(T)) {
      expect(s).not.toMatch(/مرحله|stage|TODO/i);
      expect(s).not.toMatch(/ {2}/);
      expect(s.length).toBeLessThanOrEqual(170);
    }
  });
  it('status sentences end with a full stop; button labels do not', () => {
    for (const s of Object.values(T.status).flatMap(flat)) expect(s).toMatch(/[.؟]$/);
    for (const s of flat(T.action)) expect(s).not.toMatch(/[.:]$/);
  });
  it('explains failures as what happened and what to do', () => {
    expect(T.status.fallback.config).toMatch(/کلید/);
    expect(T.status.fallback.config).toMatch(/دوباره|بررسی/);
    expect(T.status.unsupported('de')).toContain('«de»');
    expect(T.status.noCaptionsLive).toMatch(/زنده/);
  });
});

describe('engine status', () => {
  it('maps engines and fallbacks to copy and a level', () => {
    expect(engineStatus('gemini', '', 'en')).toBe(T.status.gemini);
    expect(engineStatus('bergamot', '', 'en')).toBe(T.status.offline);
    expect(engineStatus('bergamot', 'quota', 'en')).toBe(T.status.fallback.quota);
    expect(engineStatus('unsupported', '', 'de')).toBe(T.status.unsupported('de'));
    expect(engineStatus('', '', 'en')).toBe('');
    expect(statusLevel('gemini', '')).toBe('ok');
    expect(statusLevel('google', '')).toBe('ok');
    expect(statusLevel('bergamot', '')).toBe('ok');
    expect(statusLevel('bergamot', 'slow')).toBe('warn');
    expect(statusLevel('unsupported', '')).toBe('warn');
    expect(statusLevel('original', '')).toBe('warn');
    expect(statusLevel('', '')).toBe('idle');
  });
});

describe('messages for the new UI', () => {
  it('status carries a validated level', () => {
    expect(parseRequest({ type: 'status', text: 'x', level: 'warn' })).toMatchObject({ level: 'warn' });
    expect(parseRequest({ type: 'status', text: 'x', level: 'evil' })).toMatchObject({ level: 'idle' });
    expect(parseRequest({ type: 'status', text: 'x' })).toMatchObject({ level: 'idle' });
  });
  it('page state knows about live streams', () => {
    const s = { source: 'fasub-page', videoId: 'dQw4w9WgXcQ', ad: false, live: true, tracks: [] };
    expect(parsePageState(s)?.live).toBe(true);
    expect(parsePageState({ ...s, live: 'yes' })?.live).toBe(false);
    expect(parsePageState({ ...s, live: undefined })?.live).toBe(false);
  });
});
