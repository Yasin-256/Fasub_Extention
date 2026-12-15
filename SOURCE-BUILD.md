# Building the add-on from source (for reviewers)

The package submitted to addons.mozilla.org is built from this source with the commands below.
JavaScript is bundled with Vite but **not minified** (`minify: false`) and not obfuscated.

**Environment:** Ubuntu 26.04, Node.js 22 or newer (tested with 24.22.1), npm. Network access is needed once, for `npm ci` and the model download.

```bash
npm ci                         # exact versions from package-lock.json
npm run fetch-models           # downloads the en->fa model; every file is verified against pinned SHA-256 digests
npm run build:public           # -> dist-public/   (the build submitted to AMO)
npx web-ext build --source-dir dist-public --artifacts-dir web-ext-artifacts
```

`dist-public/` is file-for-file what is inside the submitted package. (`npm run build` makes the developer build, which
additionally contains an opt-in, unofficial Google Translate provider; it is not part of the AMO submission.)

## Binary and non-source files in the package

| File | Provenance |
|---|---|
| `bergamot/bergamot-translator-worker.wasm`, `bergamot/bergamot-translator-worker.js` | Copied unmodified from the npm package `@browsermt/bergamot-translator@0.4.9` (MPL-2.0), built upstream from https://github.com/browsermt/bergamot-translator. SHA-256 in `THIRD_PARTY_NOTICES.md`. |
| `models/en-fa/model.bin`, `lex.bin`, `vocab.spm` | Mozilla's published model, https://github.com/mozilla/firefox-translations-models (`models/tiny/enfa`, pinned commit). Downloaded and digest-checked by `scripts/fetch-models.mjs`; digests are in `scripts/models.mjs` and `THIRD_PARTY_NOTICES.md`. |
| `fonts/Vazirmatn-*.woff2` | Copied from npm package `vazirmatn@33.0.3` (OFL-1.1). |
| `icons/*.png` | Rendered from `design/icon-light.svg` and `design/icon-dark.svg` by `npm run icons` (resvg). The PNGs are committed. |

No code is downloaded or evaluated at run time. The only `'wasm-unsafe-eval'` use is instantiating the Bergamot WebAssembly module from the package.

## Tests
`npm test` (unit tests, including a real WebAssembly translation test, an accessibility check, and contrast checks) and `npm run lint:ext:public`.
