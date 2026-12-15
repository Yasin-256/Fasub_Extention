import { parsePageState, isVideoId, type Captions, type PageState } from '../core/messages';
import { chooseTrack, classifyCaptured } from '../core/tracks';
import { Session } from '../core/session';
import { createOverlay } from '../render/overlay';
import { engineStatus, statusLevel } from '../core/status';
import { T, type Level } from '../core/copy';
import type { Renderer, Track, TranslateResult } from '../core/types';

const send = <T>(msg: object) => browser.runtime.sendMessage(msg) as Promise<T>;
const session = new Session(req => send<TranslateResult>({ type: 'translate', ...req }));

let enabled = true, videoId = '', chosen: { track: Track; persian: boolean } | null = null, sourceLang = 'en';
let loaded = false, ad = false, tries = 0, askedAt = 0, lastStatus = '', detail = '';
let overlay: Renderer | undefined, overlayParent: HTMLElement | undefined;

const hideNative = document.createElement('style');
hideNative.textContent = '.ytp-caption-window-container{visibility:hidden!important}';

const font = new FontFace('FaSubVazirmatn', `url(${browser.runtime.getURL('fonts/Vazirmatn-Regular.woff2')})`);
font.load().then(f => document.fonts.add(f), e => console.warn('font', e));

function setStatus(text: string, level: Level) {
  if (text !== lastStatus) { lastStatus = text; void send({ type: 'status', text, detail, level }); }
}

function reset(id: string) {
  videoId = id; chosen = null; loaded = false; tries = 0; askedAt = 0;
  session.load([], false);
  overlay?.hide();
  hideNative.remove();
}

function accept(c: Captions) {
  if (!enabled || c.videoId !== videoId) return;
  const verdict = classifyCaptured(c.lang, chosen, loaded && !session.unsupported);
  if (verdict === null) return;
  const same = loaded && chosen?.track.languageCode === c.lang;
  if (!same) chosen = { track: { languageCode: c.lang, kind: '', vssId: '' }, persian: verdict.persian };
  sourceLang = c.lang;
  session.load(c.cues, verdict.persian, same, c.lang);   // later bodies (live) keep earlier translations
  loaded = true;
  lastStatus = '';
}

async function onState(s: PageState) {
  ad = s.ad;
  if (!enabled || ad) return;
  if (s.videoId !== videoId) reset(s.videoId);
  detail = 'ترک‌ها: ' + (s.tracks.map(t => t.languageCode + (t.kind === 'asr' ? ' (خودکار)' : '')).join('، ') || 'هیچ');
  chosen ??= chooseTrack(s.tracks);
  if (chosen) detail += ` | انتخاب: ${chosen.track.languageCode}`;
  if (!chosen) { setStatus(s.live ? T.status.noCaptionsLive : T.status.noCaptions, 'idle'); return; }
  if (loaded || Date.now() - askedAt < 4000) return;
  if (tries >= 3) { setStatus(T.status.fetchFailed, 'warn'); return; }
  askedAt = Date.now(); tries++;
  const cached = await send<Captions | null>({ type: 'captions', videoId });
  if (cached && cached.lang === chosen.track.languageCode) accept(cached);
  else window.postMessage({ source: 'fasub-select', track: chosen.track }, location.origin);
}

window.addEventListener('message', e => {
  if (e.source !== window || e.origin !== location.origin) return;
  const s = parsePageState(e.data);
  if (s) void onState(s);
});

browser.runtime.onMessage.addListener((m: unknown, sender: browser.runtime.MessageSender) => {
  const c = m as Captions;
  if (sender.id === browser.runtime.id && c?.type === 'captions-data' && isVideoId(c.videoId)) accept(c);
  return undefined;
});

setInterval(() => {
  const player = document.querySelector<HTMLElement>(location.pathname.startsWith('/shorts/') ? '#shorts-player' : '#movie_player');
  const video = player?.querySelector('video');
  if (!enabled || !loaded || ad || !player || !video) { overlay?.hide(); hideNative.remove(); return; }
  if (overlayParent !== player) { overlay?.destroy(); overlay = createOverlay(player); overlayParent = player; }
  void session.pump(video.currentTime);
  const text = session.textAt(video.currentTime);
  if (session.unsupported) { hideNative.remove(); overlay!.hide(); }       // leave YouTube's own captions visible
  else {
    if (!player.contains(hideNative)) player.append(hideNative);
    if (text) overlay!.show(text); else overlay!.hide();
  }
  if (chosen?.persian) setStatus(T.status.persian, 'ok');
  else { const s = engineStatus(session.engine, session.note, sourceLang); if (s) setStatus(s, statusLevel(session.engine, session.note)); }
}, 100);

function apply(value: unknown) {
  enabled = value !== false;
  if (!enabled) { reset(''); setStatus(T.status.off, 'off'); }
}
void browser.storage.local.get('enabled').then(v => apply(v.enabled));
browser.storage.onChanged.addListener((ch, area) => { if (area === 'local' && ch.enabled) apply(ch.enabled.newValue); });
