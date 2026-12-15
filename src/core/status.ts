import { T } from './copy';

export { statusLevel } from './copy';

export function engineStatus(engine: string, note: string, lang: string): string {
  switch (engine) {
    case 'gemini': return T.status.gemini;
    case 'microsoft': return T.status.microsoft;
    case 'google': return T.status.google;
    case 'bergamot': return (note && T.status.fallback[note]) || T.status.offline;
    case 'unsupported': return T.status.unsupported(lang);
    case 'original': return T.status.original;
    default: return '';
  }
}
