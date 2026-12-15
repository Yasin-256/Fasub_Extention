// Usage: npm run fetch-models              (download: Mozilla's bucket first, then GitHub)
//        npm run fetch-models -- <folder>  (use .gz files you downloaded yourself)
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { install, download, collect, FILES, BUCKET, GITHUB } from './models.mjs';

async function bucket() {   // every .gz the official registry lists for en-fa; digests decide which ones we keep
  try {
    const registry = await (await fetch(BUCKET + 'db/models.json')).json();
    const base = String(registry.baseUrl ?? BUCKET).replace(/\/?$/, '/');
    if (!base.startsWith(BUCKET.slice(0, 55))) return new Map();
    const urls = new Set();
    const walk = v => {
      if (typeof v === 'string') { if (/^[\w./-]+\.gz$/.test(v)) urls.add(base + v); }
      else if (v && typeof v === 'object') Object.values(v).forEach(walk);
    };
    walk(registry.models?.['en-fa']);
    return await collect(FILES, [...urls]);
  } catch (e) { console.warn('registry unavailable:', e.message ?? e); return new Map(); }
}

const folder = process.argv[2];
const have = folder ? new Map() : await bucket();
const read = async f => folder ? readFileSync(join(folder, f.source)) : have.get(f.name) ?? download(f, [GITHUB + f.source]);
try {
  await install(FILES, read, 'models/en-fa');
} catch (e) {
  console.error(String(e.message ?? e));
  console.error('\nNothing was saved. Manual way: download the three .gz files in your browser from');
  console.error('  ' + GITHUB + '   (file names: ' + FILES.map(f => f.source).join(', ') + ')');
  console.error('then run: npm run fetch-models -- ~/Downloads');
  process.exit(1);
}
