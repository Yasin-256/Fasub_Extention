// Real WASM engine + real en->fa model. Skips (visibly) when the model is not present.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { loadModule, createEngine } from '../src/translate/engine';

const dir = 'node_modules/@browsermt/bergamot-translator/worker/';
const m = 'models/en-fa/';
const buf = (p: string) => new Uint8Array(readFileSync(p)).buffer as ArrayBuffer;

describe.skipIf(!existsSync(m + 'model.bin'))('bergamot en->fa', () => {
  it('translates English to Persian, preserving order and count', async () => {
    const run = (code: string, Module: object) => new Function('Module', 'require', '__dirname', code)(Module, undefined, '');
    const mod = await loadModule(buf(dir + 'bergamot-translator-worker.wasm'),
      Module => run(readFileSync(dir + 'bergamot-translator-worker.js', 'utf8'), Module));
    const engine = createEngine(mod, { model: buf(m + 'model.bin'), lex: buf(m + 'lex.bin'), vocab: buf(m + 'vocab.spm') });
    const out = engine.translate(['Hello, how are you?', 'The weather is nice today.', '<b>x</b> costs 5 dollars']);
    console.log(out);
    expect(out).toHaveLength(3);
    expect(out[0]).toMatch(/[\u0600-\u06FF]/);
    expect(out[1]).toMatch(/هوا/);
  }, 60000);
});
