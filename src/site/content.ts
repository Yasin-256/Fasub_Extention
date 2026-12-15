import { Session } from '../core/session';
import { chooseTextTrack } from '../core/texttracks';
import { parseSubtitleFile, stripMarkup } from '../core/vtt';
import { finalizeCues } from '../core/timedtext';
import { iframeOrigins } from '../core/sites';
import { engineStatus, statusLevel } from '../core/status';
import { T, type Level } from '../core/copy';
import { createFloatingOverlay } from '../render/floating';
import type { Cue, Renderer, TranslateResult } from '../core/types';

const send = <T>(msg: object) => browser.runtime.sendMessage(msg) as Promise<T>;
let enabled = true, lastStatus = '';

function setStatus(text: string, level: Level, detail = '') {
  if (text !== lastStatus) { lastStatus = text; void send({ type: 'status', text, detail, level }); }
}

function readCues(track: TextTrack): Cue[] {
  if (!track.cues) return [];
  const out: Cue[] = [];
  for (const c of Array.from(track.cues).slice(0, 20_000)) {
    const text = stripMarkup(((c as VTTCue).text ?? '').slice(0, 4000)).slice(0, 500);
    if (text && c.endTime > c.startTime) out.push({ start: c.startTime, end: c.endTime, text });
  }
  return finalizeCues(out);
}

class VideoController {
  private session = new Session(req => send<TranslateResult>({ type: 'translate', ...req }));
  private overlay: Renderer;
  private track: TextTrack | undefined;
  private savedMode: TextTrackMode = 'disabled';
  private persian = false;
  private lang = 'en';
  private loaded = false;
  private count = 0;
  private since = Date.now();
  private triedSrc = '';
  private timers: number[] = [];

  constructor(public video: HTMLVideoElement) {
    this.overlay = createFloatingOverlay(video);
    const reset = () => this.reset();
    video.addEventListener('emptied', reset);
    video.addEventListener('loadstart', reset);
    video.textTracks.addEventListener('addtrack', () => void this.scan());
    this.timers.push(window.setInterval(() => this.tick(), 100), window.setInterval(() => void this.scan(), 2000));
    void this.scan();
  }

  private restore() {
    if (this.track && this.track.mode !== this.savedMode) this.track.mode = this.savedMode;
  }

  reset() {
    this.restore();
    this.track = undefined; this.loaded = false; this.count = 0; this.since = Date.now(); this.triedSrc = '';
    this.session.load([], false);
    this.overlay.hide();
  }

  setEnabled(on: boolean) { if (!on) this.reset(); }

  async scan(): Promise<void> {
    if (!enabled) return;
    const tracks = Array.from(this.video.textTracks);
    const choice = chooseTextTrack(tracks.map(t => ({ kind: t.kind, language: t.language, label: t.label })));
    if (!choice) { if (Date.now() - this.since > 4000) setStatus(T.status.noCaptionsSite, 'idle'); return; }
    const track = tracks[choice.index]!;
    if (track !== this.track) {
      this.restore();
      this.track = track; this.savedMode = track.mode; this.persian = choice.persian;
      this.lang = track.language || 'en'; this.loaded = false; this.count = 0; this.since = Date.now(); this.triedSrc = '';
    }
    if (track.mode === 'disabled') track.mode = 'hidden';   // 'hidden' loads the cues without drawing them
    const cues = readCues(track);
    if (cues.length && cues.length !== this.count) {
      this.session.load(cues, this.persian, this.loaded, this.lang);
      this.count = cues.length; this.loaded = true;
    } else if (!cues.length && Date.now() - this.since > 5000) await this.fromFile(track);
  }

  /** Cues unreadable through the TextTrack API: fetch the <track> file ourselves (subject to the page's CORS). */
  private async fromFile(track: TextTrack): Promise<void> {
    const src = Array.from(this.video.querySelectorAll('track')).find(el => el.track === track)?.src;
    if (!src || src === this.triedSrc) return;
    this.triedSrc = src;
    try {
      const res = await fetch(src, { credentials: 'omit' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const cues = parseSubtitleFile(await res.text());
      if (!cues.length) throw new Error('no cues');
      this.session.load(cues, this.persian, false, this.lang);
      this.count = cues.length; this.loaded = true;
    } catch { setStatus(T.status.fileUnreadable, 'warn'); }
  }

  private tick() {
    const v = this.video;
    if (!enabled || !this.loaded || !v.isConnected) { this.overlay.hide(); return; }
    void this.session.pump(v.currentTime);
    if (this.session.unsupported) { this.restore(); this.overlay.hide(); }
    else {
      if (this.track?.mode === 'showing') this.track.mode = 'hidden';   // our box replaces the browser's own
      const text = this.session.textAt(v.currentTime);
      if (text) this.overlay.show(text); else this.overlay.hide();
    }
    if (document.fullscreenElement === v) setStatus(T.status.fullscreenVideo, 'warn');
    else if (this.persian) setStatus(T.status.persian, 'ok');
    else { const s = engineStatus(this.session.engine, this.session.note, this.lang); if (s) setStatus(s, statusLevel(this.session.engine, this.session.note)); }
  }

  destroy() {
    this.timers.forEach(clearInterval);
    this.restore();
    this.overlay.destroy();
  }
}

/** The font comes from the background page as bytes, so no extension URL is exposed to arbitrary sites. */
function loadFont() {
  void send<string | null>({ type: 'font' }).then(b64 => {
    if (!b64) return;
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    return new FontFace('FaSubVazirmatn', bytes.buffer).load().then(f => document.fonts.add(f));
  }).catch(e => console.warn('font', e));
}

function main() {
  const controllers = new Map<HTMLVideoElement, VideoController>();
  const attach = (v: HTMLVideoElement) => { if (!controllers.has(v)) controllers.set(v, new VideoController(v)); };
  const scanDom = (root: ParentNode) => root.querySelectorAll('video').forEach(attach);

  loadFont();
  scanDom(document);
  new MutationObserver(records => {
    for (const r of records) r.addedNodes.forEach(n => {
      if (n instanceof HTMLVideoElement) attach(n);
      else if (n instanceof Element) scanDom(n);
    });
  }).observe(document.documentElement, { childList: true, subtree: true });

  setInterval(() => controllers.forEach((c, v) => { if (!v.isConnected) { c.destroy(); controllers.delete(v); } }), 2000);

  if (window === window.top) {
    let last = '';
    const report = () => {
      const origins = iframeOrigins(Array.from(document.querySelectorAll('iframe[src]')).map(f => (f as HTMLIFrameElement).src), location.href);
      if (origins.join() !== last) { last = origins.join(); void send({ type: 'frames', origins }); }
    };
    report(); setInterval(report, 3000);
  }

  const apply = (value: unknown) => { enabled = value !== false; controllers.forEach(c => c.setEnabled(enabled)); if (!enabled) setStatus(T.status.off, 'off'); };
  void browser.storage.local.get('enabled').then(v => apply(v.enabled));
  browser.storage.onChanged.addListener((ch, area) => { if (area === 'local' && ch.enabled) apply(ch.enabled.newValue); });
}

const g = globalThis as { __fasubSite?: boolean };
if (!g.__fasubSite && location.hostname !== 'www.youtube.com') { g.__fasubSite = true; main(); }
