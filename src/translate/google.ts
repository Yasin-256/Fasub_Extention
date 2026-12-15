import type { TranslateRequest } from '../core/types';
import type { Provider } from './router';
import { httpProvider } from './http';
import { ProviderError } from './errors';

/**
 * Google Translate's keyless web endpoint. It is undocumented and not covered by Google's API terms:
 * it can change or be blocked at any time, so it is opt-in and every failure falls back to offline.
 * A single fixed client id is used; nothing here tries to get around a block.
 */
export const GOOGLE_HOST = 'https://translate.googleapis.com';
const MAX_URL_PART = 6000;

export function googleRequest(req: TranslateRequest, host = GOOGLE_HOST) {
  const base = req.lang.split('-')[0]!;
  const sl = /^[a-z]{2,3}$/.test(base) && base !== 'zh' ? base : 'auto';
  const q = encodeURIComponent(req.texts.map(t => t.replace(/\s+/g, ' ').trim()).join('\n'));
  return {
    url: `${host}/translate_a/single?client=gtx&sl=${sl}&tl=fa&dt=t&q=${q}`,
    init: { method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer' } as RequestInit,
  };
}

const bad = (why: string) => new ProviderError('transient', `bad reply: ${why}`);

export function parseGoogle(json: unknown, n: number): string[] {
  const segs = Array.isArray(json) && Array.isArray(json[0]) ? (json[0] as unknown[]) : null;
  if (!segs?.length) throw bad('no segments');
  let joined = '';
  for (const s of segs) {
    if (!Array.isArray(s) || typeof s[0] !== 'string') throw bad('segment');
    joined += s[0];
  }
  const lines = joined.split('\n').map(l => l.trim());
  if (lines.length === n + 1 && lines[n] === '') lines.pop();
  if (lines.length !== n || lines.some(l => !l || l.length > 2000)) throw bad('line count');
  return lines;
}

export function chunkLines(texts: string[], max = MAX_URL_PART): string[][] {
  const chunks: string[][] = [];
  let cur: string[] = [], size = 0;
  for (const t of texts) {
    const len = encodeURIComponent(t).length + 3;
    if (cur.length && size + len > max) { chunks.push(cur); cur = []; size = 0; }
    cur.push(t); size += len;
  }
  if (cur.length) chunks.push(cur);
  return chunks;
}

export function googleProvider(available: () => Promise<boolean>, host = GOOGLE_HOST): Provider {
  const inner = httpProvider({
    name: 'google', minIntervalMs: 1500, supports: () => true, available, parse: parseGoogle,
    build: req => googleRequest(req, host),
  });
  return {
    ...inner,
    async translate(req, signal) {
      const out: string[] = [];
      try {
        for (const texts of chunkLines(req.texts)) out.push(...await inner.translate({ ...req, texts }, signal));
      } catch (e) {
        // A 4xx from this endpoint means "blocked", not "bad settings": back off for long instead of disabling.
        if (e instanceof ProviderError && e.kind === 'config') throw new ProviderError('quota', e.message);
        throw e;
      }
      return out;
    },
  };
}
