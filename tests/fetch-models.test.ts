// A file is installed only if it matches a pinned digest, and only if all files do.
import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import { mkdtempSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// @ts-expect-error plain JS module
import { install, download, FILES } from '../scripts/models.mjs';

const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
const raw = ['a', 'b'].map(x => Buffer.from(x.repeat(100)));
const gz = raw.map(r => gzipSync(r));
const files = raw.map((r, i) => ({ name: `f${i}`, source: `s${i}.gz`, gz: sha(gz[i]!), raw: sha(r) }));
const out = () => join(mkdtempSync(join(tmpdir(), 'm-')), 'en-fa');
type F = { name: string };

describe('model install', () => {
  it('accepts a file that matches the gz digest', async () => {
    const dir = out();
    await install(files, async (f: F) => gz[Number(f.name[1])], dir);
    expect(readFileSync(join(dir, 'f1'), 'utf8')).toBe('b'.repeat(100));
  });
  it('accepts differently compressed bytes whose content matches the raw digest', async () => {
    const dir = out();
    const other = gzipSync(raw[0]!, { level: 1, memLevel: 1 });
    await install([{ ...files[0]!, gz: 'x' }], async () => other, dir);
    expect(existsSync(join(dir, 'f0'))).toBe(true);
  });
  it('writes nothing if one file is tampered with or cannot be read', async () => {
    for (const second of [async () => gzipSync(Buffer.from('evil')), async () => { throw new Error('403'); }]) {
      const dir = out();
      await expect(install(files, (f: F) => (f.name === 'f0' ? Promise.resolve(gz[0]) : second()), dir)).rejects.toThrow(/s1\.gz|403/);
      expect(existsSync(join(dir, 'f0'))).toBe(false);
    }
  });
  it('pins the three model files with both digests', () => {
    expect(FILES.map((f: F) => f.name)).toEqual(['model.bin', 'lex.bin', 'vocab.spm']);
    for (const f of FILES) expect([f.gz.length, f.raw.length]).toEqual([64, 64]);
  });
  it('CLI rejects a wrong file from a local folder', () => {
    const dir = mkdtempSync(join(tmpdir(), 'dl-'));
    for (const f of FILES) writeFileSync(join(dir, f.source), gz[0]!);
    expect(() => execFileSync('node', [join(process.cwd(), 'scripts/fetch-models.mjs'), dir], { cwd: dir, stdio: 'pipe' })).toThrow(/SHA-256/);
    expect(existsSync(join(dir, 'models'))).toBe(false);
  });
});

describe('download fallback', () => {
  const res = (status: number, body?: Buffer) => new Response(body ? new Uint8Array(body) : null, { status });
  it('skips 403/404 and tampered sources and uses the first verified one', async () => {
    const urls: Record<string, () => Response> = {
      'https://a/1': () => res(403), 'https://a/2': () => res(404),
      'https://a/3': () => res(200, gzipSync(Buffer.from('evil'))), 'https://a/4': () => res(200, gz[0]),
    };
    const data = await download(files[0], Object.keys(urls), async (u: string) => urls[u]!());
    expect(sha(data)).toBe(files[0]!.gz);
  });
  it('reports every attempt when all sources fail', async () => {
    await expect(download(files[0], ['https://a/1', 'https://a/2'], async () => res(404))).rejects.toThrow(/a\/1.*a\/2/s);
  });
});

// @ts-expect-error plain JS module
import { collect } from '../scripts/models.mjs';
describe('collect (registry walk)', () => {
  const res = (status: number, body?: Buffer) => new Response(body ? new Uint8Array(body) : null, { status });
  it('tries every listed file regardless of name, skips failures, and matches by digest', async () => {
    const table: Record<string, () => Response> = {
      'https://b/zzz/other.gz': () => res(200, gzipSync(Buffer.from('unrelated'))),
      'https://b/x/forbidden.gz': () => res(403),
      'https://b/x/weird-name-1.gz': () => res(200, gz[1]),
      'https://b/x/weird-name-0.gz': () => res(200, gzipSync(raw[0]!, { level: 1 })),
    };
    const got = await collect(files, Object.keys(table), async (u: string) => table[u]!());
    expect([...got.keys()].sort()).toEqual(['f0', 'f1']);
    expect(gunzipSync(got.get('f0')).toString()).toBe('a'.repeat(100));
  });
  it('stops requesting once every file is found', async () => {
    let calls = 0;
    const urls = ['https://b/0', 'https://b/1', 'https://b/2'];
    const body = [gz[0], gz[1], gz[0]];
    await collect(files, urls, async (u: string) => { calls++; return res(200, body[urls.indexOf(u)]); });
    expect(calls).toBe(2);
  });
});
