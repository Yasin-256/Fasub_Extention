import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Router, type Provider } from '../src/translate/router';
import { ProviderError } from '../src/translate/errors';

const req = (o: Partial<{ lang: string; urgent: boolean }> = {}) => ({ texts: ['hi'], lang: 'en', context: [], urgent: false, ...o });
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function provider(name: string, impl: Provider['translate'], extra: Partial<Provider> = {}): Provider & { calls: number } {
  const p = { name, online: true, minIntervalMs: 0, available: async () => true, supports: () => true, calls: 0,
    translate: async (r: never, s: AbortSignal) => { p.calls++; return impl(r, s); }, ...extra };
  return p as Provider & { calls: number };
}
const offline = provider('bergamot', async r => r.texts.map(t => 'off:' + t), { online: false, supports: l => l === 'en' });
const good = (n = 'gemini') => provider(n, async r => r.texts.map(t => n + ':' + t));
const slow = () => provider('gemini', () => new Promise<string[]>(() => {}));
const run = async (router: Router, r = req(), advance = 0) => { const p = router.translate(r); await vi.advanceTimersByTimeAsync(advance); return p; };

describe('Router', () => {
  it('uses the first available online provider', async () => {
    expect((await run(new Router([good()], offline))).engine).toBe('gemini');
  });
  it('skips providers without a key/permission and uses the offline translator', async () => {
    const none = provider('gemini', async () => ['x'], { available: async () => false });
    expect(await run(new Router([none], offline))).toMatchObject({ engine: 'bergamot', texts: ['off:hi'] });
    expect(none.calls).toBe(0);
  });
  it('falls back to the next provider on failure', async () => {
    const bad = provider('gemini', async () => { throw new ProviderError('transient', 'x'); });
    expect((await run(new Router([bad, good('microsoft')], offline))).engine).toBe('microsoft');
  });
  it('urgent request: slow provider is abandoned after 3s and offline answers', async () => {
    const r = await run(new Router([slow()], offline), req({ urgent: true }), 3100);
    expect(r).toMatchObject({ engine: 'bergamot', note: 'slow' });
  });
  it('non-urgent request waits up to 10s', async () => {
    const p = new Router([slow()], offline).translate(req());
    await vi.advanceTimersByTimeAsync(5000);
    let done = false; void p.then(() => (done = true));
    await vi.advanceTimersByTimeAsync(0); expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(5100); expect((await p).engine).toBe('bergamot');
  });
  it('after a failure skips online during cooldown, then probes again and recovers', async () => {
    let fail = true;
    const g = provider('gemini', async r => { if (fail) throw new ProviderError('transient', 'x'); return r.texts.map(t => 'g:' + t); });
    const router = new Router([g], offline);
    expect((await run(router)).engine).toBe('bergamot');
    expect((await run(router)).engine).toBe('bergamot');
    expect(g.calls).toBe(1);
    fail = false;
    await vi.advanceTimersByTimeAsync(16_000);
    expect((await run(router)).engine).toBe('gemini');
    expect((await run(router)).engine).toBe('gemini');
  });
  it('quota error honours Retry-After', async () => {
    let fail = true;
    const g = provider('gemini', async r => { if (fail) throw new ProviderError('quota', 'q', 120_000); return r.texts; });
    const router = new Router([g], offline);
    expect((await run(router)).note).toBe('quota');
    fail = false; await vi.advanceTimersByTimeAsync(60_000);
    expect((await run(router)).engine).toBe('bergamot');
    await vi.advanceTimersByTimeAsync(61_000);
    expect((await run(router)).engine).toBe('gemini');
  });
  it('config errors (bad key) disable the provider until reset()', async () => {
    let bad = true;
    const g = provider('gemini', async r => { if (bad) throw new ProviderError('config', 'bad key'); return r.texts; });
    const router = new Router([g], offline);
    expect((await run(router)).note).toBe('config');
    bad = false; await vi.advanceTimersByTimeAsync(3_600_000);
    expect((await run(router)).engine).toBe('bergamot');
    router.reset();
    expect((await run(router)).engine).toBe('gemini');
  });
  it('rejects wrong-length answers as failures', async () => {
    expect((await run(new Router([provider('gemini', async () => [])], offline))).engine).toBe('bergamot');
  });
  it('rate slot: urgent requests do not wait for the minimum interval', async () => {
    const g = provider('gemini', async r => r.texts, { minIntervalMs: 12_000 });
    const router = new Router([g], offline);
    await run(router);
    expect((await run(router, req({ urgent: true }))).engine).toBe('bergamot');
    const p = router.translate(req()); await vi.advanceTimersByTimeAsync(12_100);
    expect((await p).engine).toBe('gemini');
  });
  it('non-English without an online provider is reported as unsupported with the original text', async () => {
    expect(await run(new Router([], offline), req({ lang: 'de' }))).toMatchObject({ engine: 'unsupported', texts: ['hi'] });
  });
  it('non-English uses an online provider when present', async () => {
    expect((await run(new Router([good()], offline), req({ lang: 'de' }))).engine).toBe('gemini');
  });
  it('shows the original text when even the offline translator fails', async () => {
    const dead = provider('bergamot', async () => { throw new Error('x'); }, { online: false });
    expect(await run(new Router([], dead), req(), 100)).toMatchObject({ engine: 'original', texts: ['hi'] });
  });
});

describe('Router recovery with a slow but working provider', () => {
  it('a probe after a failure allows 6s, so a 5s reply brings the provider back', async () => {
    let mode: 'fail' | 'slow5' = 'fail';
    const g = provider('gemini', r => mode === 'fail' ? Promise.reject(new ProviderError('transient', 'x'))
      : new Promise<string[]>(res => setTimeout(() => res(r.texts.map(t => 'g:' + t)), 5000)));
    const router = new Router([g], offline);
    await run(router);
    mode = 'slow5'; await vi.advanceTimersByTimeAsync(16_000);
    const p = router.translate(req()); await vi.advanceTimersByTimeAsync(5100);
    expect((await p).engine).toBe('gemini');
  });
  it('but an urgent request still gives up after 3s', async () => {
    const g = provider('gemini', () => new Promise<string[]>(() => {}));
    const router = new Router([g], offline);
    expect((await run(router, req({ urgent: true }), 3100)).note).toBe('slow');
  });
});
