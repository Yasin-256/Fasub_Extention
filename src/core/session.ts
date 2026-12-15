import type { Cue, Sentence, TranslateRequest, TranslateResult } from './types';
import { toSentences, splitForDisplay, activeCue, dueSentences } from './sentences';

type Translate = (req: TranslateRequest) => Promise<TranslateResult>;

/** Subtitle state of one video. `generation` invalidates in-flight work on reload. */
export class Session {
  engine = '';
  note = '';
  unsupported = false;
  private sentences: Sentence[] = [];
  private screens = new Map<string, Cue[]>();
  private done = new Set<string>();
  private generation = 0;
  private busy = false;
  private persian = false;
  private lang = 'en';
  private cues: Cue[] = [];

  constructor(private translate: Translate) {}

  load(cues: Cue[], persian: boolean, keep = false, lang = 'en'): void {
    this.persian = persian;
    this.lang = lang;
    const byStart = new Map((keep ? [...this.cues, ...cues] : cues).map(c => [c.start, c]));
    this.cues = [...byStart.values()].sort((a, b) => a.start - b.start).slice(-20_000);
    // The id includes the end time and length, so a sentence that grows is translated again.
    this.sentences = (persian ? this.cues.map(c => ({ id: '', ...c })) : toSentences(this.cues))
      .map(s => ({ ...s, id: `${s.start}:${s.end}:${s.text.length}` }));
    if (!keep) { this.generation++; this.screens.clear(); this.done.clear(); this.busy = false; this.unsupported = false; this.engine = ''; this.note = ''; }
  }

  async pump(t: number): Promise<void> {
    if (this.persian || this.busy || this.unsupported) return;
    const due = dueSentences(this.sentences, t, this.done, 60, 24);
    if (!due.length) return;
    const urgent = due[0]!.start - t < 6;           // playback is close: keep the batch small and fast
    const batch = urgent ? due.slice(0, 4) : due;
    const at = this.sentences.indexOf(batch[0]!);
    const context = this.sentences.slice(Math.max(0, at - 3), at).map(s => s.text);
    const gen = this.generation;
    this.busy = true;
    try {
      const res = await this.translate({ texts: batch.map(s => s.text), lang: this.lang, context, urgent });
      if (gen !== this.generation) return;
      this.engine = res.engine;
      this.note = res.note ?? '';
      if (res.engine === 'unsupported') this.unsupported = true;
      batch.forEach((s, i) => {
        this.screens.set(s.id, splitForDisplay(res.texts[i] ?? s.text, s.start, s.end));
        this.done.add(s.id);
      });
    } catch (e) {
      console.warn('translate request failed; will retry', e);
    } finally {
      if (gen === this.generation) this.busy = false;
    }
  }

  textAt(t: number): string | null {
    if (this.unsupported) return null;
    const s = activeCue(this.sentences, t);
    if (!s) return null;
    const screens = this.screens.get(s.id) ?? splitForDisplay(s.text, s.start, s.end);
    return activeCue(screens, t)?.text ?? null;
  }
}
