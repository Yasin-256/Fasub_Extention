# Third-party components / اجزای ثالث

FaSub's own code is licensed under the Mozilla Public License 2.0 (see `LICENSE`). The files below are distributed
**unmodified** inside the add-on package. Where a component is under the MPL-2.0, its source is available at the
upstream address given here.

| Component | Where in the package | License | Source / provenance |
|---|---|---|---|
| Bergamot translator (WebAssembly engine and its JavaScript glue) | `bergamot/bergamot-translator-worker.js`, `bergamot/bergamot-translator-worker.wasm` | MPL-2.0 (declared in the npm package `@browsermt/bergamot-translator@0.4.9`) | https://github.com/browsermt/bergamot-translator. Taken verbatim from the npm package. SHA-256 of the `.js`: `748b2418418a2ffc6e70721aeb10098d8e6fb589ea156b91f4ae8bc3490d8f7a`; of the `.wasm`: `95a2b58dd6773bf1b3f345d71f9149928b9f75f4ec9c9064c0b3e42c298671b2`. The engine contains its own third-party components; see the upstream repository for their notices. |
| English→Persian translation model | `models/en-fa/model.bin`, `lex.bin`, `vocab.spm` | The repository the model comes from carries the MPL-2.0 (`LICENSE` of https://github.com/mozilla/firefox-translations-models). A per-model license field was not checked individually. | https://github.com/mozilla/firefox-translations-models, commit `4886b27f3c9756fff56005e7abe3fbfa34461209`, path `models/tiny/enfa/`. SHA-256 of the unpacked files: `model.bin` `456ad3952bcc59d208c76baba4dcef340ee4239416bd760d6fec27f9a16228f8`, `lex.bin` `8542e7fb2bfa3a11b89f8392b8adb0dbbf863cd34569488b7c4535a91c3ae6b4`, `vocab.spm` `6435d3d9d766159fe192ab90892540b438ad7adb7ab4ea4049f68d0b4cdea3bd`. |
| Vazirmatn font (Regular, SemiBold) | `fonts/Vazirmatn-Regular.woff2`, `fonts/Vazirmatn-SemiBold.woff2` | SIL Open Font License 1.1, Copyright 2015 The Vazirmatn Project Authors (full text: `fonts/OFL.txt`) | https://github.com/rastikerdar/vazirmatn, npm package `vazirmatn@33.0.3`. SHA-256: Regular `e382101336c6eb32cfb31381c027d02d2e0354bad08f6a395d4088beb3db3d91`, SemiBold `6a39a3c25eb18503cad590527b95bb5d4062b889a7ebbd3f01b0488d239e0499`. |

Build tools (TypeScript, Vite, Vitest, web-ext, jsdom, axe-core, resvg, pngjs) are used to build and test the add-on
and are not part of the package.

اجزای بالا بدون تغییر در بسته‌ی افزونه آمده‌اند. کد خود FaSub با مجوز MPL-2.0 منتشر می‌شود (فایل `LICENSE`).
