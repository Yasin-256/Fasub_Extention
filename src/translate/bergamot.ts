import type { Translator } from '../core/types';

export function bergamot(timeoutMs = 15_000): Translator {
  let worker: Worker | undefined, nextId = 0;
  const pending = new Map<number, { res: (t: string[]) => void; rej: (e: Error) => void }>();
  const reset = (reason: string) => {
    worker?.terminate(); worker = undefined;
    pending.forEach(p => p.rej(new Error(reason))); pending.clear();
  };
  const start = () => {
    const w = new Worker('translator.worker.js');
    w.onmessage = (e: MessageEvent<{ id: number; texts?: string[]; error?: string }>) => {
      const p = pending.get(e.data.id);
      pending.delete(e.data.id);
      if (e.data.texts) p?.res(e.data.texts); else p?.rej(new Error(e.data.error));
    };
    w.onerror = () => reset('worker crashed');
    return w;
  };
  return {
    name: 'bergamot',
    translate: texts => new Promise((res, rej) => {
      worker ??= start();
      const id = ++nextId;
      const timer = setTimeout(() => reset('timeout'), timeoutMs);
      pending.set(id, {
        res: t => { clearTimeout(timer); res(t); },
        rej: e => { clearTimeout(timer); rej(e); },
      });
      worker.postMessage({ id, texts });
    }),
  };
}
