import { describe, it, expect } from 'vitest';
import { Session } from '../src/core/session';

const cues = [{ start: 0, end: 2, text: 'Hello.' }, { start: 3, end: 5, text: 'Bye.' }];
const ok = async (r: { texts: string[] }) => ({ texts: r.texts.map(x => 'fa:' + x), engine: 'bergamot' });

describe('Session', () => {
  it('shows original text until the translation arrives', async () => {
    const s = new Session(ok);
    s.load(cues, false);
    expect(s.textAt(1)).toBe('Hello.');
    await s.pump(0);
    expect(s.textAt(1)).toBe('fa:Hello.');
    expect(s.textAt(2.5)).toBeNull();
    expect(s.textAt(4)).toBe('fa:Bye.');
  });
  it('drops a late response after the video changed', async () => {
    let release!: () => void;
    const s = new Session(t => new Promise(r => { release = () => r({ texts: ['STALE'], engine: 'x' }); void t; }));
    s.load([cues[0]!], false);
    const p = s.pump(0);
    s.load([{ start: 0, end: 2, text: 'New.' }], false);
    release(); await p;
    expect(s.textAt(1)).toBe('New.');
  });
  it('shows a Persian track as is, without translating', async () => {
    let calls = 0;
    const s = new Session(async r => { calls++; return ok(r); });
    s.load([{ start: 0, end: 2, text: 'سلام' }], true);
    await s.pump(0);
    expect([s.textAt(1), calls]).toEqual(['سلام', 0]);
  });
  it('retries later when the translate call itself rejects', async () => {
    let n = 0;
    const s = new Session(async r => { if (!n++) throw new Error(); return ok(r); });
    s.load(cues, false);
    await s.pump(0); await s.pump(0);
    expect(s.textAt(1)).toBe('fa:Hello.');
  });
  it('keeps translations when live captions add more cues', async () => {
    const s = new Session(ok);
    s.load([cues[0]!], false); await s.pump(0);
    s.load(cues, false, true);
    expect(s.textAt(1)).toBe('fa:Hello.');
  });
});
