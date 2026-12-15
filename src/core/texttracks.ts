export interface TrackInfo { kind: string; language: string; label: string }

const AUTO = /auto|generated|automatic|asr|خودکار/i;

/** Persian first, then manual before auto, English before other languages (English translates offline). */
export function chooseTextTrack(tracks: TrackInfo[]): { index: number; persian: boolean } | null {
  let best: { index: number; rank: number; persian: boolean } | null = null;
  tracks.forEach((t, index) => {
    if (t.kind !== 'subtitles' && t.kind !== 'captions') return;
    const lang = t.language.split('-')[0]!.toLowerCase(), auto = AUTO.test(t.label);
    const rank = lang === 'fa' ? (auto ? 1 : 0) : auto ? (lang === 'en' ? 4 : 5) : lang === 'en' ? 2 : 3;
    if (!best || rank < best.rank) best = { index, rank, persian: lang === 'fa' };
  });
  return best ? { index: (best as { index: number }).index, persian: (best as { persian: boolean }).persian } : null;
}
