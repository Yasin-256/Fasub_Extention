import type { TranslateRequest, TranslateResult } from '../core/types';
import { translateSafe } from './safe';
import { ProviderError } from './errors';

export interface Provider {
  name: string;
  online: boolean;
  minIntervalMs: number;
  available(): Promise<boolean>;
  supports(lang: string): boolean;
  translate(req: TranslateRequest, signal: AbortSignal): Promise<string[]>;
}
interface Health { fails: number; until: number; config: boolean }

const URGENT_MS = 3000, PROBE_MS = 6000, NORMAL_MS = 10_000, sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

async function attempt(p: Provider, req: TranslateRequest, ms: number): Promise<string[]> {
  const ac = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, rej) => { timer = setTimeout(() => { ac.abort(); rej(new ProviderError('slow', 'timeout')); }, ms); });
  try { return await Promise.race([p.translate(req, ac.signal), timeout]); } finally { clearTimeout(timer); }
}

/** Online providers in order, then the offline one. A failing provider is skipped for a growing cooldown. */
export class Router {
  private health = new Map<string, Health>();
  private nextSlot = new Map<string, number>();
  constructor(private online: Provider[], private offline: Provider) {}

  reset(): void { this.health.clear(); this.nextSlot.clear(); }

  async translate(req: TranslateRequest): Promise<TranslateResult> {
    let note: string | undefined;
    for (const p of this.online) {
      if (!p.supports(req.lang) || !(await p.available())) continue;
      const h = this.health.get(p.name) ?? { fails: 0, until: 0, config: false };
      if (h.config || Date.now() < h.until) { note ??= h.config ? 'config' : 'cooldown'; continue; }
      const wait = Math.max(0, (this.nextSlot.get(p.name) ?? 0) - Date.now());
      if (wait > 0 && req.urgent) continue;                 // never make the viewer wait for the rate limit
      this.nextSlot.set(p.name, Date.now() + wait + p.minIntervalMs);
      if (wait > 0) await sleep(wait);
      try {
        const texts = await attempt(p, req, req.urgent ? URGENT_MS : h.fails > 0 ? PROBE_MS : NORMAL_MS);
        if (texts.length !== req.texts.length) throw new ProviderError('transient', 'bad reply: count');
        this.health.set(p.name, { fails: 0, until: 0, config: false });
        return { texts, engine: p.name };
      } catch (e) {
        const err = e instanceof ProviderError ? e : new ProviderError('transient', 'network');
        const fails = h.fails + 1;
        const backoff = err.kind === 'quota' ? Math.min(600_000 * 2 ** (fails - 1), 3_600_000) : Math.min(15_000 * 2 ** (fails - 1), 300_000);
        this.health.set(p.name, { fails, config: err.kind === 'config', until: Date.now() + (err.retryAfterMs ?? backoff) });
        note = err.kind === 'slow' ? 'slow' : err.kind === 'transient' ? 'error' : err.kind;
      }
    }
    if (this.offline.supports(req.lang)) {
      const r = await translateSafe([{ name: this.offline.name, translate: texts => this.offline.translate({ ...req, texts }, new AbortController().signal) }], req.texts);
      return { ...r, note };
    }
    return { texts: req.texts, engine: 'unsupported', note };
  }
}
