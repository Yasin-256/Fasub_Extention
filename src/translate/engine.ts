/* Minimal wrapper around the bergamot-translator WASM bindings (@browsermt 0.4.9). */
/* eslint-disable @typescript-eslint/no-explicit-any */
type Mod = any;

const FALLBACKS: Record<string, string> = {
  int8_prepare_a: 'int8PrepareAFallback', int8_prepare_b: 'int8PrepareBFallback',
  int8_prepare_b_from_transposed: 'int8PrepareBFromTransposedFallback',
  int8_prepare_b_from_quantized_transposed: 'int8PrepareBFromQuantizedTransposedFallback',
  int8_prepare_bias: 'int8PrepareBiasFallback', int8_multiply_and_add_bias: 'int8MultiplyAndAddBiasFallback',
  int8_select_columns_of_b: 'int8SelectColumnsOfBFallback',
};

export function loadModule(wasm: ArrayBuffer, runGlue: (module: Mod) => void): Promise<Mod> {
  return new Promise((resolve, reject) => {
    const Module: Mod = {
      instantiateWasm(info: Mod, accept: (i: WebAssembly.Instance) => void) {
        const gemm = Object.fromEntries(Object.entries(FALLBACKS).map(([k, n]) => [k, (...a: unknown[]) => Module.asm[n](...a)]));
        WebAssembly.instantiate(wasm, { ...info, wasm_gemm: gemm }).then(r => accept(r.instance), reject);
        return {};
      },
      onRuntimeInitialized: () => resolve(Module),
    };
    runGlue(Module);
  });
}

export function createEngine(M: Mod, files: { model: ArrayBuffer; lex: ArrayBuffer; vocab: ArrayBuffer }) {
  const aligned = (buf: ArrayBuffer, alignment: number) => {
    const mem = new M.AlignedMemory(buf.byteLength, alignment);
    mem.getByteArrayView().set(new Int8Array(buf));
    return mem;
  };
  const vocabs = new M.AlignedMemoryList();
  vocabs.push_back(aligned(files.vocab, 64));
  const config = ['beam-size: 1', 'normalize: 1.0', 'word-penalty: 0', 'cpu-threads: 0', 'gemm-precision: int8shiftAlphaAll',
    'skip-cost: true', 'alignment: soft', 'quiet: true', 'quiet-translation: true', 'max-length-break: 128',
    'mini-batch-words: 1024', 'workspace: 128', 'max-length-factor: 2.0'].join('\n') + '\n';
  const model = new M.TranslationModel(config, aligned(files.model, 256), aligned(files.lex, 64), vocabs, null);
  const service = new M.BlockingService({ cacheSize: 0 });

  return {
    translate(texts: string[]): string[] {
      const input = new M.VectorString();
      const options = new M.VectorResponseOptions();
      for (const t of texts) { input.push_back(t); options.push_back({ alignment: false, html: false, qualityScores: false }); }
      try {
        const res = service.translate(model, input, options);
        const out = texts.map((_, i) => res.get(i).getTranslatedText() as string);
        res.delete();
        return out;
      } finally { input.delete(); options.delete(); }
    },
  };
}
