import type { Cue } from './types';
export const MAX_BODY = 5_000_000;

export function parseJson3(body: string): Cue[] {
  if (body.length > MAX_BODY) return [];
  let events: unknown;
  try { events = (JSON.parse(body) as { events?: unknown } | null)?.events; } catch { return []; }
  if (!Array.isArray(events)) return [];
  const cues: Cue[] = [];
  for (const e of events as { tStartMs?: unknown; dDurationMs?: unknown; segs?: unknown }[]) {
    if (!e || typeof e.tStartMs !== 'number' || !Array.isArray(e.segs)) continue;
    const text = (e.segs as { utf8?: unknown }[])
      .map(s => (typeof s?.utf8 === 'string' ? s.utf8 : '')).join('').replace(/\s+/g, ' ').trim().slice(0, 500);
    if (!text) continue;
    const dur = typeof e.dDurationMs === 'number' && e.dDurationMs > 0 ? e.dDurationMs : 3000;
    cues.push({ start: e.tStartMs / 1000, end: (e.tStartMs + dur) / 1000, text });
  }
  return finalizeCues(cues);
}

/** Sorts cues and trims each one so it ends where the next begins. */
export function finalizeCues(cues: Cue[]): Cue[] {
  cues.sort((a, b) => a.start - b.start);
  cues.forEach((c, i) => { const next = cues[i + 1]; if (next && next.start > c.start) c.end = Math.min(c.end, next.start); });
  return cues;
}
