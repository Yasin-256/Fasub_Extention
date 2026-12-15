import type { Provider } from './router';
import type { TranslateRequest } from '../core/types';
import { classifyHttp, ProviderError } from './errors';

const MAX_REPLY = 1_000_000;

export interface HttpProviderSpec extends Omit<Provider, 'online' | 'translate'> {
  build(req: TranslateRequest): { url: string; init: RequestInit } | Promise<{ url: string; init: RequestInit }>;
  parse(json: unknown, count: number): string[];
}

/** An online provider over fetch. Errors carry only a kind and status, never headers or reply bodies. */
export function httpProvider(spec: HttpProviderSpec): Provider {
  const { build, parse, ...base } = spec;
  return {
    ...base, online: true,
    async translate(req, signal) {
      const { url, init } = await build(req);
      let res: Response;
      try { res = await fetch(url, { ...init, signal }); } catch { throw new ProviderError('transient', 'network'); }
      if (!res.ok) throw classifyHttp(res.status, res.headers.get('retry-after'));
      let text: string;
      try { text = await res.text(); } catch { throw new ProviderError('transient', 'network'); }
      if (text.length > MAX_REPLY) throw new ProviderError('transient', 'reply too large');
      try { return parse(JSON.parse(text), req.texts.length); }
      catch (e) { throw e instanceof ProviderError ? e : new ProviderError('transient', 'bad reply: json'); }
    },
  };
}
