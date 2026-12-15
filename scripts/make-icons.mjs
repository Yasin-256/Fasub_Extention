// Renders design/icon-*.svg to static/icons/icon-<variant>-<size>.png. The 16 px artwork sits on whole pixels,
// so every size is a clean scale of the same drawing. Run: npm run icons
import { Resvg } from '@resvg/resvg-js';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';

mkdirSync('static/icons', { recursive: true });
for (const variant of ['light', 'dark']) {
  const svg = readFileSync(`design/icon-${variant}.svg`, 'utf8');
  for (const size of [16, 32, 48, 128])
    writeFileSync(`static/icons/icon-${variant}-${size}.png`, new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng());
}
copyFileSync('design/icon-light.svg', 'static/logo.svg');
copyFileSync('design/icon-dark.svg', 'static/logo-dark.svg');
console.log('icons written');
