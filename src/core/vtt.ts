import type { Cue } from './types';
import { finalizeCues } from './timedtext';

export const MAX_FILE = 5_000_000;
const MAX_CUES = 20_000, MAX_TEXT = 500, MAX_RAW = 4000;
const TIME = /^(?:(\d{1,3}):)?(\d{1,2}):(\d{2})[.,](\d{3})$/;
const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', lrm: '', rlm: '' };

/** Removes markup and decodes entities. The result is plain text: it is only ever shown via textContent. */
export function stripMarkup(s: string): string {
  return s
    .replace(/<[^>]{0,200}>/g, '')
    .replace(/\{\\[^}\n]{0,50}\}/g, '')
    .replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,6});/gi, (all, body: string) => {
      if (body[0] === '#') {
        const code = body[1]!.toLowerCase() === 'x' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
        return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : all;
      }
      return NAMED[body.toLowerCase()] ?? all;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function parseTime(s: string): number | null {
  if (s.length > 15) return null;
  const m = TIME.exec(s);
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000 : null;
}

/** Parses WebVTT or SRT (they share the cue layout). Never throws; bad input gives []. */
export function parseSubtitleFile(input: string): Cue[] {
  if (typeof input !== 'string' || input.length > MAX_FILE) return [];
  const lines = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
  const cues: Cue[] = [];
  let block: string[] = [];
  const flush = () => {
    const b = block; block = [];
    const first = b[0]?.trimStart() ?? '';
    if (!b.length || /^(WEBVTT|NOTE|STYLE|REGION)/.test(first)) return;
    const at = b[0]!.includes('-->') ? 0 : b[1]?.includes('-->') ? 1 : -1;
    if (at < 0) return;
    const line = b[at]!, arrow = line.indexOf('-->');
    const start = parseTime(line.slice(0, arrow).trim());
    const end = parseTime(line.slice(arrow + 3).trim().split(/\s/, 1)[0] ?? '');
    if (start === null || end === null || end <= start) return;
    const text = stripMarkup(b.slice(at + 1).join(' ').slice(0, MAX_RAW)).slice(0, MAX_TEXT);
    if (text && cues.length < MAX_CUES) cues.push({ start, end, text });
  };
  for (const l of lines) { if (l.trim() === '') flush(); else block.push(l); }
  flush();
  return finalizeCues(cues);
}
