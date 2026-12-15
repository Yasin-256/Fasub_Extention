export interface Cue { start: number; end: number; text: string }
export interface Sentence extends Cue { id: string }
export interface Track { languageCode: string; kind: string; vssId: string }
export interface Translator { name: string; translate(texts: string[]): Promise<string[]> }
export interface SubtitleSource { onCues(cb: (videoId: string, cues: Cue[], lang: string) => void): void }
export interface Renderer { show(text: string): void; hide(): void; destroy(): void }

export interface TranslateRequest { texts: string[]; lang: string; context: string[]; urgent: boolean }
export interface TranslateResult { texts: string[]; engine: string; note?: string }
