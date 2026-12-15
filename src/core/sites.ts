/** Only plain http(s) origins can be enabled; never wildcards, special pages or other schemes. */
export function parseOrigin(url: unknown): string | null {
  if (typeof url !== 'string' || url.length > 2048) return null;
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (!/^([a-z0-9-]+\.)*[a-z0-9-]+$|^\[[0-9a-f:.]+\]$/i.test(u.hostname)) return null;
    return u.origin;
  } catch { return null; }
}

/** Reversible, so two different origins never share a script id. */
export const siteScriptId = (origin: string): string =>
  'fasub-' + origin.replace(/[^A-Za-z0-9]/g, c => `_${c.charCodeAt(0)}`);

export function iframeOrigins(srcs: string[], base: string): string[] {
  const own = parseOrigin(base);
  const out = new Set<string>();
  for (const src of srcs) {
    try {
      const o = parseOrigin(new URL(src, base).href);
      if (o && o !== own) out.add(o);
    } catch { /* ignore */ }
    if (out.size >= 10) break;
  }
  return [...out];
}
