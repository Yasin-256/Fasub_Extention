export interface Settings { gemini: { key: string; model: string }; microsoft: { key: string; region: string }; google: { enabled: boolean } }
export const DEFAULT_SETTINGS: Settings = { gemini: { key: '', model: 'gemini-3.5-flash-lite' }, microsoft: { key: '', region: '' }, google: { enabled: false } };

const KEY = /^[A-Za-z0-9_.-]{8,300}$/, MODEL = /^[a-z0-9][a-z0-9._-]{2,63}$/, REGION = /^[a-z0-9-]{1,40}$/i;
const str = (v: unknown, re: RegExp, fallback: string) => (typeof v === 'string' && re.test(v) ? v : fallback);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});

export function parseSettings(raw: unknown): Settings {
  const r = obj(raw), g = obj(r.gemini), m = obj(r.microsoft), f = obj(r.google);
  return {
    gemini: { key: str(g.key, KEY, ''), model: str(g.model, MODEL, DEFAULT_SETTINGS.gemini.model) },
    microsoft: { key: str(m.key, KEY, ''), region: str(m.region, REGION, '') },
    google: { enabled: f.enabled === true },
  };
}
