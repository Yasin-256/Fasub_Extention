import type { Cue, Sentence } from './types';
const MAX_SECONDS = 7, MAX_CHARS = 160, PAUSE = 1.2, LINE = 42;

export function toSentences(cues: Cue[]): Sentence[] {
  const out: Sentence[] = [];
  let cur: Sentence | undefined;
  for (const c of cues) {
    if (cur && (c.start - cur.end > PAUSE || c.end - cur.start > MAX_SECONDS || cur.text.length + c.text.length > MAX_CHARS)) {
      out.push(cur); cur = undefined;
    }
    cur = cur ? { ...cur, end: c.end, text: `${cur.text} ${c.text}` } : { id: String(Math.round(c.start * 1000)), ...c };
    if (/[.!?…؟。]["')\]]?$/.test(cur.text)) { out.push(cur); cur = undefined; }
  }
  if (cur) out.push(cur);
  return out;
}

/** Screens of at most two lines; time is shared in proportion to text length. */
export function splitForDisplay(text: string, start: number, end: number): Cue[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + word.length + 1 <= LINE) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  const screens: string[] = [];
  for (let i = 0; i < lines.length; i += 2) screens.push(lines.slice(i, i + 2).join('\n'));
  const total = screens.reduce((n, s) => n + s.length, 0);
  let t = start;
  return screens.map((s, i) => {
    const next = i === screens.length - 1 ? end : t + ((end - start) * s.length) / total;
    const cue = { start: t, end: next, text: s };
    t = next;
    return cue;
  });
}

export const activeCue = <T extends Cue>(cues: T[], t: number): T | undefined => cues.find(c => t >= c.start && t < c.end);

export const dueSentences = (s: Sentence[], t: number, done: ReadonlySet<string>, ahead = 60, max = 8): Sentence[] =>
  s.filter(x => x.end > t && x.start < t + ahead && !done.has(x.id)).slice(0, max);
