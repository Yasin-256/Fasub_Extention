// en->fa model (Mozilla). Two pinned digests per file:
//  gz  = SHA-256 recorded in Mozilla's Git LFS pointer for the .gz file
//  raw = SHA-256 of the unpacked file (the model's raw hash equals Mozilla's metadata.json "hash")
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const COMMIT = '4886b27f3c9756fff56005e7abe3fbfa34461209';
export const GITHUB = `https://github.com/mozilla/firefox-translations-models/raw/${COMMIT}/models/tiny/enfa/`;
export const BUCKET = 'https://storage.googleapis.com/moz-fx-translations-data--303e-prod-translations-data/';
export const FILES = [
  { name: 'model.bin', source: 'model.enfa.intgemm.alphas.bin.gz',
    gz: '9200d122bb62c7935f9c31a2d84c5503d22c0905d4f9e965743099b7c3748c8b', raw: '456ad3952bcc59d208c76baba4dcef340ee4239416bd760d6fec27f9a16228f8' },
  { name: 'lex.bin', source: 'lex.50.50.enfa.s2t.bin.gz',
    gz: 'a5fc8b6d661f493767954c138c40b336e10aa8d2a1957ecb330face9e2fd36d2', raw: '8542e7fb2bfa3a11b89f8392b8adb0dbbf863cd34569488b7c4535a91c3ae6b4' },
  { name: 'vocab.spm', source: 'vocab.enfa.spm.gz',
    gz: '9a9961f08f3c015e8b0963d6537d931e0d3829736b9ab9766fcfaabf4f32cab4', raw: '6435d3d9d766159fe192ab90892540b438ad7adb7ab4ea4049f68d0b4cdea3bd' },
];

const sha = b => createHash('sha256').update(b).digest('hex');

/** Returns the unpacked bytes if `data` matches a pinned digest, otherwise null. */
export function verify(f, data) {
  try {
    const unpacked = gunzipSync(data, { maxOutputLength: 100_000_000 });
    return sha(data) === f.gz || sha(unpacked) === f.raw ? unpacked : null;
  } catch { return null; }
}

export async function download(f, urls, get = fetch) {
  const notes = [];
  for (const url of urls) {
    try {
      const r = await get(url);
      if (!r.ok) { notes.push(`HTTP ${r.status} ${url}`); continue; }
      const data = Buffer.from(await r.arrayBuffer());
      if (verify(f, data)) return data;
      notes.push(`SHA-256 mismatch ${url}`);
    } catch (e) { notes.push(`${e.message ?? e} ${url}`); }
  }
  throw new Error(`Could not get ${f.source}:\n  ` + notes.join('\n  '));
}

/** Tries every url (failures are skipped) and keeps each file whose digest matches a pinned one. */
export async function collect(files, urls, get = fetch) {
  const found = new Map();
  for (const url of urls) {
    if (found.size === files.length) break;
    try {
      const r = await get(url);
      if (!r.ok) { console.warn(`skip HTTP ${r.status} ${url}`); continue; }
      const data = Buffer.from(await r.arrayBuffer());
      for (const f of files)
        if (!found.has(f.name)) { const u = verify(f, data); if (u) { found.set(f.name, data); console.log('found', f.name); break; } }
    } catch (e) { console.warn(`skip ${e.message ?? e} ${url}`); }
  }
  return found;
}

export async function install(files, read, outDir) {
  const verified = [];
  for (const f of files) {
    const unpacked = verify(f, await read(f));
    if (!unpacked) throw new Error(`SHA-256 mismatch for ${f.source}`);
    verified.push([f.name, unpacked]);
    console.log('verified', f.source);
  }
  mkdirSync(outDir, { recursive: true });
  for (const [name, data] of verified) writeFileSync(join(outDir, name), data);
}
