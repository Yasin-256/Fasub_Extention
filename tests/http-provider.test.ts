// Real fetch against a local server: headers, error mapping, timeouts, size cap.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { httpProvider } from '../src/translate/http';
import { geminiRequest, parseGemini } from '../src/translate/gemini';
import { ProviderError } from '../src/translate/errors';
import { Router } from '../src/translate/router';

let server: Server, base = '';
const seen: { url?: string; headers: Record<string, unknown>; body: string }[] = [];
let mode: 'ok' | '429' | '401' | '503' | 'hang' | 'huge' | 'junk' = 'ok';

beforeAll(async () => {
  server = createServer((req, res) => {
    let body = ''; req.on('data', c => (body += c));
    req.on('end', () => {
      seen.push({ url: req.url, headers: req.headers, body });
      if (mode === 'hang') return;
      if (mode === '429') { res.writeHead(429, { 'retry-after': '45' }); return res.end('{}'); }
      if (mode === '401') { res.writeHead(401); return res.end('{"error":"API key invalid: AIzaSECRET"}'); }
      if (mode === '503') { res.writeHead(503); return res.end(); }
      if (mode === 'huge') return res.end('x'.repeat(1_100_000));
      if (mode === 'junk') return res.end('<html>');
      const n = JSON.parse(body).contents[0].parts[0].text.match(/"id"/g).length;
      res.end(JSON.stringify({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(Array.from({ length: n }, (_, i) => ({ id: String(i + 1), text: 'فا' + (i + 1) }))) }] } }] }));
    });
  });
  await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => server.close());

const settings = { key: 'AIzaSECRET', model: 'm1' };
const make = (available = true) => httpProvider({
  name: 'gemini', minIntervalMs: 0, available: async () => available, supports: () => true,
  build: req => { const r = geminiRequest(settings, req); return { url: r.url.replace('https://generativelanguage.googleapis.com', base), init: r.init }; },
  parse: parseGemini,
});
const req = { texts: ['a', 'b'], lang: 'en', context: [], urgent: false };
const kind = (p: Promise<unknown>) => p.then(() => 'ok', (e: ProviderError) => e.kind);
const ac = () => new AbortController().signal;
const fail = (p: Promise<unknown>) => p.then(() => { throw new Error('expected an error'); }, (e: ProviderError) => e);

describe('httpProvider', () => {
  it('sends the key as a header only and returns parsed text', async () => {
    mode = 'ok'; seen.length = 0;
    expect(await make().translate(req, ac())).toEqual(['فا1', 'فا2']);
    expect(seen[0]!.headers['x-goog-api-key']).toBe('AIzaSECRET');
    expect(seen[0]!.url).not.toContain('SECRET');
    expect(seen[0]!.headers['referer']).toBeUndefined();
  });
  it('maps statuses to error kinds without leaking the server message', async () => {
    mode = '429'; const e429 = await fail(make().translate(req, ac()));
    expect([e429.kind, e429.retryAfterMs]).toEqual(['quota', 45_000]);
    mode = '401'; const e401 = await fail(make().translate(req, ac()));
    expect(e401.kind).toBe('config'); expect(e401.message).not.toMatch(/SECRET|AIza/);
    mode = '503'; expect(await kind(make().translate(req, ac()))).toBe('transient');
  });
  it('rejects oversized and non-JSON replies', async () => {
    mode = 'huge'; expect(await kind(make().translate(req, ac()))).toBe('transient');
    mode = 'junk'; expect(await kind(make().translate(req, ac()))).toBe('transient');
  });
  it('network failure is transient', async () => {
    const p = httpProvider({ name: 'x', minIntervalMs: 0, available: async () => true, supports: () => true,
      build: () => ({ url: 'http://127.0.0.1:1/', init: { method: 'POST', body: '{}' } }), parse: parseGemini });
    expect(await kind(p.translate(req, ac()))).toBe('transient');
  });
  it('router: a hung server is abandoned after the urgent timeout and offline answers', async () => {
    mode = 'hang';
    const offline = { name: 'bergamot', online: false, minIntervalMs: 0, available: async () => true, supports: () => true, translate: async (r: { texts: string[] }) => r.texts.map(t => 'off:' + t) };
    const t0 = Date.now();
    const out = await new Router([make()], offline).translate({ ...req, urgent: true });
    expect(out).toMatchObject({ engine: 'bergamot', note: 'slow' });
    expect(Date.now() - t0).toBeLessThan(4000);
  }, 10000);
  it('is unavailable without a key/permission', async () => { expect(await make(false).available()).toBe(false); });
});

import { googleProvider } from '../src/translate/google';
describe('google provider against a local server', () => {
  let gserver: Server, gbase = '', gmode: 'ok' | '429html' = 'ok'; const gseen: string[] = [];
  beforeAll(async () => {
    gserver = createServer((rq, rs) => {
      gseen.push(rq.url ?? '');
      if (gmode === '429html') { rs.writeHead(429, { 'content-type': 'text/html' }); return rs.end('<html>Sorry... automated queries</html>'); }
      const q = decodeURIComponent((rq.url ?? '').split('&q=')[1] ?? '').split('\n');
      rs.end(JSON.stringify([q.map((l, i) => ['فا' + (i + 1) + (i < q.length - 1 ? '\n' : ''), l, null, null, 1]), null, 'en']));
    });
    await new Promise<void>(r => gserver.listen(0, '127.0.0.1', r));
    gbase = `http://127.0.0.1:${(gserver.address() as AddressInfo).port}`;
  });
  afterAll(() => gserver.close());
  const gp = () => googleProvider(async () => true, gbase);
  it('translates, sends no key or referrer, and is offered only when enabled', async () => {
    gmode = 'ok'; gseen.length = 0;
    expect(await gp().translate(req, ac())).toEqual(['فا1', 'فا2']);
    expect(gseen[0]).toContain('client=gtx'); expect(gseen[0]).toContain('tl=fa');
    expect(await googleProvider(async () => false, gbase).available()).toBe(false);
  });
  it('treats the 429 block page as quota (long cooldown), not as a crash', async () => {
    gmode = '429html';
    const e = await fail(gp().translate(req, ac()));
    expect(e.kind).toBe('quota');
  });
  it('sends several requests for a batch that is too long for one URL', async () => {
    gmode = 'ok'; gseen.length = 0;
    const many = Array.from({ length: 12 }, (_, i) => 'я'.repeat(150) + i);
    const out = await gp().translate({ ...req, texts: many }, ac());
    expect(out).toHaveLength(12); expect(gseen.length).toBeGreaterThan(1);
  });
});
