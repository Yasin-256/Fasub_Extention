import type { Track, Cue } from './types';
import { parseOrigin } from './sites';
export interface PageState { videoId: string; ad: boolean; live: boolean; tracks: Track[] }
export type Request =
  | { type: 'translate'; texts: string[]; lang: string; context: string[]; urgent: boolean }
  | { type: 'captions'; videoId: string }
  | { type: 'status'; text: string; detail: string; level: 'ok' | 'warn' | 'idle' | 'off' }
  | { type: 'get-status'; tabId: number }
  | { type: 'frames'; origins: string[] }
  | { type: 'font' };
export interface Captions { type: 'captions-data'; videoId: string; lang: string; cues: Cue[] }

export const isVideoId = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{11}$/.test(v);
const code = (v: unknown, empty = false): v is string => typeof v === 'string' && (empty && v === '' || /^[\w.-]{1,40}$/.test(v));
const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' ? (v as Record<string, unknown>) : null);

export function parsePageState(v: unknown): PageState | null {
  const m = obj(v);
  if (!m || m.source !== 'fasub-page' || !isVideoId(m.videoId) || !Array.isArray(m.tracks) || m.tracks.length > 300) return null;
  const tracks: Track[] = [];
  for (const raw of m.tracks) {
    const t = obj(raw);
    if (!t || !code(t.languageCode) || !code(t.kind, true) || !code(t.vssId)) return null;
    tracks.push({ languageCode: t.languageCode, kind: t.kind, vssId: t.vssId });
  }
  return { videoId: m.videoId, ad: m.ad === true, live: m.live === true, tracks };
}

export function parseRequest(v: unknown): Request | null {
  const m = obj(v);
  if (!m) return null;
  if (m.type === 'translate' && Array.isArray(m.texts) && m.texts.length >= 1 && m.texts.length <= 40
    && m.texts.every(t => typeof t === 'string' && t.length <= 1000)) {
    const ctx = m.context ?? [];
    if (!Array.isArray(ctx) || ctx.length > 5 || !ctx.every(t => typeof t === 'string' && t.length <= 1000)) return null;
    const lang = typeof m.lang === 'string' && /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/.test(m.lang) ? m.lang : 'en';
    return { type: 'translate', texts: m.texts as string[], lang, context: ctx as string[], urgent: m.urgent === true };
  }
  if (m.type === 'captions' && isVideoId(m.videoId)) return { type: 'captions', videoId: m.videoId };
  if (m.type === 'status' && typeof m.text === 'string') return { type: 'status', text: m.text.slice(0, 200), detail: typeof m.detail === 'string' ? m.detail.slice(0, 300) : '', level: ['ok', 'warn', 'idle', 'off'].includes(m.level as string) ? (m.level as 'ok') : 'idle' };
  if (m.type === 'font') return { type: 'font' };
  if (m.type === 'frames' && Array.isArray(m.origins) && m.origins.length <= 10)
    return { type: 'frames', origins: m.origins.map(parseOrigin).filter((o): o is string => o !== null) };
  if (m.type === 'get-status' && Number.isInteger(m.tabId)) return { type: 'get-status', tabId: m.tabId as number };
  return null;
}
