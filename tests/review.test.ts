import { describe, it, expect, vi, afterEach } from 'vitest';
import { bergamot } from '../src/translate/bergamot';
import { Session } from '../src/core/session';

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('review findings', () => {
  it('terminates a hung worker and starts a fresh one', async () => {
    vi.useFakeTimers();
    const made: { terminated: boolean }[] = [];
    vi.stubGlobal('Worker', class { terminated = false; constructor() { made.push(this); }
      postMessage() {} terminate() { this.terminated = true; } });
    const tr = bergamot();
    const first = expect(tr.translate(['a'])).rejects.toThrow('timeout');
    await vi.advanceTimersByTimeAsync(15_000);
    await first;
    expect(made[0]!.terminated).toBe(true);
    void tr.translate(['b']).catch(() => {});
    expect(made).toHaveLength(2);
  });
  it('merges incremental caption bodies and retranslates a grown sentence', async () => {
    const s = new Session(async r => ({ texts: r.texts.map(x => 'fa:' + x), engine: 'b' }));
    s.load([{ start: 0, end: 1, text: 'one' }], false); await s.pump(0);
    s.load([{ start: 1, end: 2, text: 'two.' }], false, true);
    expect(s.textAt(0.5)).toBe('one two.');
    await s.pump(0);
    expect(s.textAt(0.5)).toContain('fa:one');
    expect(s.textAt(1.5)).toContain('two.');
  });
});
