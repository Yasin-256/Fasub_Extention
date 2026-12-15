import type { Track } from './types';
const base = (c: string) => c.split('-')[0]!.toLowerCase();

type Chosen = { track: Track; persian: boolean };

/** Decides what to do with a caption body the player fetched (never a YouTube auto-translation). */
export function classifyCaptured(lang: string, chosen: Chosen | null, loaded: boolean): { persian: boolean } | null {
  const b = base(lang);
  const own = chosen && base(chosen.track.languageCode) === b;
  const chosenUsable = chosen && (chosen.persian || base(chosen.track.languageCode) === 'en');
  if (!own && (loaded || chosenUsable)) return null;
  if (b === 'fa') return { persian: true };
  if (b === 'en') return { persian: false };
  return own ? { persian: false } : null;
}

export function chooseTrack(tracks: Track[]): { track: Track; persian: boolean } | null {
  const manual = tracks.filter(t => t.kind !== 'asr');
  const fa = manual.find(t => base(t.languageCode) === 'fa');
  if (fa) return { track: fa, persian: true };
  const asr = tracks.find(t => t.kind === 'asr');
  const spoken = asr ? base(asr.languageCode) : undefined;
  const en = manual.find(t => base(t.languageCode) === 'en');
  const original = manual.find(t => base(t.languageCode) === spoken);
  // Stage 1 ships only an English model: an English track beats an untranslatable original.
  const pick = (spoken === 'en' || !spoken ? en : undefined) ?? (spoken === 'en' ? asr : undefined)
    ?? en ?? original ?? asr ?? manual[0];
  return pick ? { track: pick, persian: false } : null;
}
