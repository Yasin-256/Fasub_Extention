import { build } from 'vite';
import { cpSync, rmSync, mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { publicManifest, publicHtml } from './variants.mjs';

// `--public`: the build submitted to addons.mozilla.org (no unofficial Google endpoint).
const PUBLIC = process.argv.includes('--public');
const OUT = PUBLIC ? 'dist-public' : 'dist';

for (const f of ['model.bin', 'lex.bin', 'vocab.spm'])
  if (!existsSync(`models/en-fa/${f}`)) throw new Error('Models missing: run "npm run fetch-models" first');

rmSync(OUT, { recursive: true, force: true });
const entries = {
  background: 'src/background.ts', content: 'src/youtube/content.ts', page: 'src/youtube/page.ts',
  popup: 'src/popup/popup.ts', site: 'src/site/content.ts', 'translator.worker': 'src/translate/worker.ts',
};
for (const [name, entry] of Object.entries(entries))
  await build({
    configFile: false, logLevel: 'warn',
    define: { __GOOGLE_FREE__: JSON.stringify(!PUBLIC) },
    build: { outDir: OUT, emptyOutDir: false, minify: false, lib: { entry, formats: ['iife'], name: 'fasub', fileName: () => `${name}.js` } },
  });

cpSync('static', OUT, { recursive: true });
if (PUBLIC) {
  writeFileSync(`${OUT}/manifest.json`, JSON.stringify(publicManifest(JSON.parse(readFileSync('static/manifest.json', 'utf8'))), null, 2) + '\n');
  writeFileSync(`${OUT}/popup.html`, publicHtml(readFileSync('static/popup.html', 'utf8')));
}
for (const f of ['LICENSE', 'THIRD_PARTY_NOTICES.md', 'PRIVACY.md']) if (existsSync(f)) cpSync(f, `${OUT}/${f}`);
cpSync('models', `${OUT}/models`, { recursive: true });
mkdirSync(`${OUT}/bergamot`, { recursive: true });
for (const f of ['bergamot-translator-worker.js', 'bergamot-translator-worker.wasm'])
  cpSync(`node_modules/@browsermt/bergamot-translator/worker/${f}`, `${OUT}/bergamot/${f}`);
cpSync('node_modules/vazirmatn/fonts/webfonts/Vazirmatn-Regular.woff2', `${OUT}/fonts/Vazirmatn-Regular.woff2`);
cpSync('node_modules/vazirmatn/fonts/webfonts/Vazirmatn-SemiBold.woff2', `${OUT}/fonts/Vazirmatn-SemiBold.woff2`);
cpSync('node_modules/vazirmatn/OFL.txt', `${OUT}/fonts/OFL.txt`);
