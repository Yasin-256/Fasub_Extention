import type { Translator } from '../core/types';

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((res, rej) => {
    const timer = setTimeout(() => rej(new Error('timeout')), ms);
    p.then(res, rej).finally(() => clearTimeout(timer));
  });
}

/** Each translator gets two attempts; if all fail the original text is returned. */
export async function translateSafe(chain: Translator[], texts: string[], timeoutMs = 20_000) {
  for (const tr of chain) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const out = await withTimeout(tr.translate(texts), timeoutMs);
        if (out.length === texts.length) return { texts: out, engine: tr.name };
      } catch (e) { console.warn(`translator ${tr.name} failed`, e); }
    }
  }
  return { texts, engine: 'original' };
}
