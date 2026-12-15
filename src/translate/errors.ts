export type ErrorKind = 'config' | 'quota' | 'transient' | 'slow';

/** Messages never contain request headers or keys. */
export class ProviderError extends Error {
  constructor(public kind: ErrorKind, message: string, public retryAfterMs?: number) { super(message); }
}

export function classifyHttp(status: number, retryAfter?: string | null): ProviderError {
  if ([400, 401, 403, 404].includes(status)) return new ProviderError('config', `HTTP ${status}`);
  if (status === 429) {
    const s = Number(retryAfter);
    return new ProviderError('quota', 'HTTP 429', Number.isFinite(s) && s > 0 ? Math.min(s, 86_400) * 1000 : undefined);
  }
  return new ProviderError('transient', `HTTP ${status}`);
}
