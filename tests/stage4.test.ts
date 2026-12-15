import { describe, it, expect } from 'vitest';
import { parseSubtitleFile, stripMarkup, MAX_FILE } from '../src/core/vtt';
import { parseOrigin, siteScriptId, iframeOrigins } from '../src/core/sites';
import { chooseTextTrack } from '../src/core/texttracks';
import { placeOverlay } from '../src/render/placement';
import { parseRequest } from '../src/core/messages';

describe('subtitle files', () => {
  it('parses WebVTT: ids, settings, hours optional, tags, entities, notes', () => {
    const vtt = `\uFEFFWEBVTT - demo\r\n\r\nNOTE a comment --> not a cue\r\n\r\nintro\r\n00:01.000 --> 00:03.500 align:start position:10%\r\n<v Bob>Hello &amp; <i>welcome</i></v>\r\nsecond line\r\n\r\n01:00:00.250 --> 01:00:02.000\r\nLate &lt;b&gt;\r\n`;
    expect(parseSubtitleFile(vtt)).toEqual([
      { start: 1, end: 3.5, text: 'Hello & welcome second line' },
      { start: 3600.25, end: 3602, text: 'Late <b>' },
    ]);
  });
  it('parses SRT: numbers, commas, style tags, multi-line', () => {
    const srt = '1\n00:00:01,000 --> 00:00:03,000\n{\\an8}Hi there\n\n2\n00:00:03,500 --> 00:00:05,000\nLine one\nLine two\n';
    expect(parseSubtitleFile(srt)).toEqual([{ start: 1, end: 3, text: 'Hi there' }, { start: 3.5, end: 5, text: 'Line one Line two' }]);
  });
  it('clamps overlaps and sorts', () => {
    const out = parseSubtitleFile('WEBVTT\n\n00:05.000 --> 00:09.000\nb\n\n00:01.000 --> 00:06.000\na\n');
    expect(out.map(c => [c.start, c.end, c.text])).toEqual([[1, 5, 'a'], [5, 9, 'b']]);
  });
  it('returns [] for junk, empty cues and oversize input; never throws', () => {
    for (const s of ['', 'hello', '<html></html>', 'WEBVTT\n\n00:00.000 --> 00:01.000\n   \n', '00:00:01,000 --> garbage\nx'])
      expect(parseSubtitleFile(s)).toEqual([]);
    expect(parseSubtitleFile('x'.repeat(MAX_FILE + 1))).toEqual([]);
  });
  it('survives pathological input quickly', () => {
    const t0 = Date.now();
    parseSubtitleFile('00:00:01,000 --> 00:00:02,000\n' + '<'.repeat(200_000) + '\n\n' + '0'.repeat(100_000));
    parseSubtitleFile('WEBVTT\n\n' + '-->'.repeat(100_000));
    expect(Date.now() - t0).toBeLessThan(2000);
  });
  it('strips markup without interpreting it', () => {
    expect(stripMarkup('<c.yellow>a</c> <00:01.000>b &nbsp;c &#65;&#x42; &bogus;')).toBe('a b c AB &bogus;');
    expect(stripMarkup('x <script>alert(1)</script> y')).toBe('x alert(1) y');
    expect(stripMarkup('&#99999999999;')).toBe('&#99999999999;');
  });
  it('caps cue text length and count', () => {
    const big = Array.from({ length: 25_000 }, (_, i) => `00:00:${String(i % 60).padStart(2, '0')},000 --> 00:00:59,000\n${'a'.repeat(900)}`).join('\n\n');
    const out = parseSubtitleFile(big.slice(0, MAX_FILE));
    expect(out.length).toBeLessThanOrEqual(20_000);
    expect(out.every(c => c.text.length <= 500)).toBe(true);
  });
});

describe('sites', () => {
  it('keeps only http(s) origins', () => {
    expect(parseOrigin('https://example.com/a/b?q=1#x')).toBe('https://example.com');
    expect(parseOrigin('http://x.org:8080/')).toBe('http://x.org:8080');
    for (const bad of ['about:blank', 'file:///etc/passwd', 'javascript:alert(1)', 'moz-extension://a/b', 'chrome://x', 'https://', 'nonsense', '', '<all_urls>', 'https://*/*', null, 5])
      expect(parseOrigin(bad as never)).toBeNull();
  });
  it('script ids are stable, valid and distinct per origin', () => {
    const a = siteScriptId('https://example.com'), b = siteScriptId('http://example.com');
    expect(a).toMatch(/^fasub-[A-Za-z0-9_-]+$/);
    expect(a).not.toBe(b);
    expect(siteScriptId('https://example.com')).toBe(a);
  });
  it('lists other-origin iframes only, unique, capped', () => {
    const srcs = ['/local', 'https://player.vimeo.com/video/1', 'https://player.vimeo.com/video/2', 'https://cdn.other.net/x', 'about:blank', 'javascript:1', ''];
    expect(iframeOrigins(srcs, 'https://site.com/page')).toEqual(['https://player.vimeo.com', 'https://cdn.other.net']);
    expect(iframeOrigins(Array.from({ length: 50 }, (_, i) => `https://h${i}.com/`), 'https://a.com/')).toHaveLength(10);
  });
});

describe('chooseTextTrack', () => {
  const t = (language: string, label = '', kind = 'subtitles') => ({ kind, language, label });
  it('prefers a real Persian track', () => expect(chooseTextTrack([t('en', 'English'), t('fa', 'فارسی')])).toEqual({ index: 1, persian: true }));
  it('prefers manual over auto-generated', () =>
    expect(chooseTextTrack([t('en', 'English (auto-generated)'), t('en', 'English')])).toEqual({ index: 1, persian: false }));
  it('prefers English (translatable offline) over other languages, then anything', () => {
    expect(chooseTextTrack([t('de', 'Deutsch'), t('en', 'English')])).toEqual({ index: 1, persian: false });
    expect(chooseTextTrack([t('de', 'Deutsch')])).toEqual({ index: 0, persian: false });
  });
  it('ignores non-subtitle tracks and returns null for none', () => {
    expect(chooseTextTrack([t('en', 'x', 'metadata'), t('en', 'y', 'chapters'), t('en', 'z', 'descriptions')])).toBeNull();
    expect(chooseTextTrack([])).toBeNull();
  });
  it('treats captions like subtitles; unlabeled language tracks still count', () =>
    expect(chooseTextTrack([t('', '', 'captions')])).toEqual({ index: 0, persian: false }));
});

describe('placeOverlay', () => {
  const vp = { width: 1280, height: 720 };
  it('places the box near the bottom of the visible video', () => {
    const p = placeOverlay({ left: 100, top: 50, width: 800, height: 450 }, vp)!;
    expect(p.width).toBeCloseTo(720); expect(p.left).toBeCloseTo(140);
    expect(p.fontSize).toBeGreaterThanOrEqual(14); expect(p.fontSize).toBeLessThanOrEqual(40);
    expect(p.bottom).toBeGreaterThan(720 - 500);
  });
  it('hides for tiny or off-screen videos and clips to the viewport', () => {
    expect(placeOverlay({ left: 0, top: 0, width: 120, height: 70 }, vp)).toBeNull();
    expect(placeOverlay({ left: 2000, top: 0, width: 800, height: 450 }, vp)).toBeNull();
    expect(placeOverlay({ left: -400, top: 0, width: 800, height: 450 }, vp)!.width).toBeCloseTo(360);
  });
});

describe('new messages', () => {
  it('validates frames', () => {
    expect(parseRequest({ type: 'frames', origins: ['https://a.com', 'javascript:1', 'https://b.com/x'] })).toEqual({ type: 'frames', origins: ['https://a.com', 'https://b.com'] });
    expect(parseRequest({ type: 'frames', origins: 'x' })).toBeNull();
    expect(parseRequest({ type: 'frames', origins: Array(11).fill('https://a.com') })).toBeNull();
  });
  it('accepts font requests and rejects extra types', () => {
    expect(parseRequest({ type: 'font' })).toEqual({ type: 'font' });
    expect(parseRequest({ type: 'run', code: 'x' })).toBeNull();
  });
});

import { engineStatus } from '../src/core/status';
describe('engineStatus', () => {
  it('describes the active engine and why it fell back', () => {
    expect(engineStatus('gemini', '', 'en')).toContain('Gemini');
    expect(engineStatus('bergamot', 'quota', 'en')).toMatch(/سهمیه.*آفلاین/);
    expect(engineStatus('bergamot', '', 'en')).toBe('ترجمه‌ی آفلاین فعال است.');
    expect(engineStatus('unsupported', '', 'de')).toContain('«de»');
    expect(engineStatus('', '', 'en')).toBe('');
  });
});
