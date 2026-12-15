import { loadModule, createEngine } from './engine';
declare function importScripts(url: string): void;

const file = async (p: string) => {
  const r = await fetch(new URL(p, self.location.href));
  if (!r.ok) throw new Error(`missing ${p}`);
  return r.arrayBuffer();
};

let engine: Promise<ReturnType<typeof createEngine>> | undefined;
const load = () => engine ??= (async () => {
  const mod = await loadModule(await file('bergamot/bergamot-translator-worker.wasm'), Module => {
    (self as unknown as { Module: unknown }).Module = Module;
    importScripts('bergamot/bergamot-translator-worker.js');
  });
  return createEngine(mod, { model: await file('models/en-fa/model.bin'), lex: await file('models/en-fa/lex.bin'), vocab: await file('models/en-fa/vocab.spm') });
})();

self.onmessage = async (e: MessageEvent<{ id: number; texts: string[] }>) => {
  const { id, texts } = e.data;
  try { self.postMessage({ id, texts: (await load()).translate(texts) }); }
  catch (err) { engine = undefined; self.postMessage({ id, error: String(err) }); }
};
