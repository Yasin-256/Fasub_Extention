import type { TranslateRequest } from '../core/types';
import { ProviderError } from './errors';

export const MICROSOFT_HOST = 'https://api.cognitive.microsofttranslator.com';

export function microsoftRequest(cfg: { key: string; region: string }, req: TranslateRequest) {
  const from = req.lang.split('-')[0]!;
  const headers: Record<string, string> = { 'content-type': 'application/json', 'Ocp-Apim-Subscription-Key': cfg.key };
  if (cfg.region) headers['Ocp-Apim-Subscription-Region'] = cfg.region;
  return {
    url: `${MICROSOFT_HOST}/translate?api-version=3.0&to=fa${from && from !== 'zh' ? `&from=${from}` : ''}`,
    init: { method: 'POST', headers, body: JSON.stringify(req.texts.map(Text => ({ Text }))), credentials: 'omit', referrerPolicy: 'no-referrer' } as RequestInit,
  };
}

export function parseMicrosoft(json: unknown, n: number): string[] {
  if (!Array.isArray(json) || json.length !== n) throw new ProviderError('transient', 'bad reply: count');
  return (json as { translations?: { text?: unknown }[] }[]).map(item => {
    const t = item?.translations?.[0]?.text;
    if (typeof t !== 'string' || !t.trim() || t.length > 2000) throw new ProviderError('transient', 'bad reply: text');
    return t.trim();
  });
}
