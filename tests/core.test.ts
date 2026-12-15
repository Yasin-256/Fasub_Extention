import { describe, it, expect } from 'vitest';
import { parseJson3, MAX_BODY } from '../src/core/timedtext';
import { toSentences, splitForDisplay, activeCue, dueSentences } from '../src/core/sentences';
import { chooseTrack } from '../src/core/tracks';

const ev = (t: number, d: number, s: string) => ({ tStartMs: t, dDurationMs: d, segs: [{ utf8: s }] });

describe('parseJson3', () => {
  it('reads events, skips newline-only ones, clamps overlap to next start', () => {
    const body = JSON.stringify({ events: [ev(0, 5000, 'hello'), ev(1000, 0, '\n'), ev(2000, 1000, 'world')] });
    expect(parseJson3(body)).toEqual([{ start: 0, end: 2, text: 'hello' }, { start: 2, end: 3, text: 'world' }]);
  });
  it('returns [] for junk and oversize bodies', () => {
    expect(parseJson3('<html>')).toEqual([]);
    expect(parseJson3('null')).toEqual([]);
    expect(parseJson3('{"events":[{"segs":5}]}')).toEqual([]);
    expect(parseJson3(' '.repeat(MAX_BODY + 1))).toEqual([]);
  });
});

describe('sentences', () => {
  it('joins fragments until punctuation, keeps timing and stable ids', () => {
    const s = toSentences([{ start: 0, end: 1, text: 'This is' }, { start: 1, end: 2, text: 'a test.' }, { start: 2, end: 3, text: 'Next' }]);
    expect(s.map(x => [x.id, x.start, x.end, x.text])).toEqual([['0', 0, 2, 'This is a test.'], ['2000', 2, 3, 'Next']]);
  });
  it('breaks unpunctuated speech on pauses, duration and length', () => {
    expect(toSentences([{ start: 0, end: 1, text: 'a' }, { start: 3, end: 4, text: 'b' }])).toHaveLength(2);
    const long = Array.from({ length: 20 }, (_, i) => ({ start: i, end: i + 1, text: 'word' }));
    expect(toSentences(long).every(x => x.end - x.start <= 7)).toBe(true);
  });
  it('splits a long translation into at most two lines per screen, covering the whole range', () => {
    const cues = splitForDisplay('کلمه '.repeat(60).trim(), 10, 20);
    expect(cues.length).toBeGreaterThan(1);
    expect(cues.every(c => c.text.split('\n').length <= 2)).toBe(true);
    expect(cues[0]!.start).toBe(10);
    expect(cues.at(-1)!.end).toBe(20);
    cues.slice(1).forEach((c, i) => expect(c.start).toBeCloseTo(cues[i]!.end));
  });
  it('finds the active cue and the sentences due for translation', () => {
    const s = [0, 30, 100].map(t => ({ id: String(t), start: t, end: t + 5, text: 'x' }));
    expect(activeCue(s, 31)?.start).toBe(30);
    expect(activeCue(s, 50)).toBeUndefined();
    expect(dueSentences(s, 0, new Set(['0'])).map(x => x.id)).toEqual(['30']);
    expect(dueSentences(s, 101, new Set()).map(x => x.id)).toEqual(['100']);
  });
});

describe('chooseTrack', () => {
  const t = (languageCode: string, kind = '') => ({ languageCode, kind, vssId: kind ? 'a.' + languageCode : '.' + languageCode });
  it('prefers a real Persian track', () => expect(chooseTrack([t('en'), t('fa')])).toMatchObject({ persian: true }));
  it('prefers manual in the spoken language over auto', () =>
    expect(chooseTrack([t('de'), t('en', 'asr'), t('en')])!.track).toEqual(t('en')));
  it('falls back to the auto track', () => expect(chooseTrack([t('en', 'asr')])!.track.kind).toBe('asr'));
  it('uses an English track when the spoken language has no model', () =>
    expect(chooseTrack([t('ja', 'asr'), t('en')])!.track).toEqual(t('en')));
  it('returns null without tracks', () => expect(chooseTrack([])).toBeNull());
});

import { classifyCaptured } from '../src/core/tracks';
describe('classifyCaptured', () => {
  const pick = (code: string) => ({ track: { languageCode: code, kind: '', vssId: '.' + code }, persian: code === 'fa' });
  it('follows the chosen track', () => {
    expect(classifyCaptured('en', pick('en'), false)).toEqual({ persian: false });
    expect(classifyCaptured('de', pick('de'), false)).toEqual({ persian: false });
  });
  it('ignores the player\'s own selection while a supported track is chosen', () => {
    expect(classifyCaptured('de', pick('en'), false)).toBeNull();
  });
  it('follows the viewer to English or Persian when the chosen track is unsupported', () => {
    expect(classifyCaptured('en-US', pick('de'), false)).toEqual({ persian: false });
    expect(classifyCaptured('fa', pick('de'), false)).toEqual({ persian: true });
    expect(classifyCaptured('fr', pick('de'), false)).toBeNull();
  });
  it('does not switch away once something is showing', () => {
    expect(classifyCaptured('fa', pick('en'), true)).toBeNull();
  });
});
