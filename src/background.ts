import { parseRequest, isVideoId, type Captions } from './core/messages';
import { parseJson3, MAX_BODY } from './core/timedtext';
import { bergamot } from './translate/bergamot';
import { Router, type Provider } from './translate/router';
import { httpProvider } from './translate/http';
import { googleProvider, GOOGLE_HOST } from './translate/google';
import { geminiRequest, parseGemini, GEMINI_HOST } from './translate/gemini';
import { microsoftRequest, parseMicrosoft, MICROSOFT_HOST } from './translate/microsoft';
import { parseSettings, type Settings } from './core/settings';
import { parseOrigin } from './core/sites';
import { reconcile } from './core/siteaccess';
import type { TranslateRequest } from './core/types';

// Keys live only here (storage.local) and are read only by this page.
let cached: Promise<Settings> | undefined;
const settings = () => (cached ??= browser.storage.local.get('settings').then(v => parseSettings(v.settings)));

function online(name: string, host: string, minIntervalMs: number, key: (s: Settings) => string,
  build: (s: Settings, r: TranslateRequest) => { url: string; init: RequestInit }, parse: (json: unknown, n: number) => string[]): Provider {
  return httpProvider({
    name, minIntervalMs, supports: () => true, parse,
    available: async () => !!key(await settings()) && browser.permissions.contains({ origins: [`${host}/*`] }),
    build: async req => build(await settings(), req),
  });
}

const offlineEngine = bergamot();
const offline: Provider = { name: 'bergamot', online: false, minIntervalMs: 0, available: async () => true,
  supports: lang => lang.split('-')[0] === 'en', translate: req => offlineEngine.translate(req.texts) };
const router = new Router([
  // 12 s between calls keeps Gemini's free tier (reported 5 requests/minute) from being hit by us.
  online('gemini', GEMINI_HOST, 12_000, s => s.gemini.key, (s, r) => geminiRequest(s.gemini, r), parseGemini),
  online('microsoft', MICROSOFT_HOST, 1_000, s => s.microsoft.key, (s, r) => microsoftRequest(s.microsoft, r), parseMicrosoft),
  // Keyless and unofficial, so it exists only in the full build: only when the viewer switched it on and granted the host.
  ...(__GOOGLE_FREE__ ? [googleProvider(async () => (await settings()).google.enabled && browser.permissions.contains({ origins: [`${GOOGLE_HOST}/*`] }))] : []),
], offline);

browser.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.settings) { cached = undefined; router.reset(); }
});
const captions = new Map<number, Captions>();   // last captured per tab
const status = new Map<number, { text: string; detail: string; level: string }>();

// Read a copy of the player's own caption response. Bytes are forwarded untouched first.
browser.webRequest.onBeforeRequest.addListener(details => {
  const url = new URL(details.url);
  const videoId = url.searchParams.get('v');
  const lang = url.searchParams.get('lang') ?? '';
  if (details.tabId < 0 || details.frameId !== 0 || !isVideoId(videoId) || url.searchParams.has('tlang')) return {};
  const filter = browser.webRequest.filterResponseData(details.requestId);
  const decoder = new TextDecoder();
  let body = '';
  filter.ondata = e => {
    filter.write(e.data);
    if (body.length <= MAX_BODY) body += decoder.decode(e.data, { stream: true });
  };
  filter.onstop = () => {
    filter.close();
    const cues = parseJson3(body + decoder.decode());
    if (!cues.length) return;
    const msg: Captions = { type: 'captions-data', videoId, lang: lang.slice(0, 40), cues };
    captions.set(details.tabId, msg);
    browser.tabs.sendMessage(details.tabId, msg).catch(() => { /* content script asks later */ });
  };
  return {};
}, { urls: ['https://www.youtube.com/api/timedtext*'] }, ['blocking']);

const frames = new Map<number, string[]>();
let fontData: Promise<string> | undefined;
const font = () => (fontData ??= fetch(browser.runtime.getURL('fonts/Vazirmatn-Regular.woff2'))
  .then(r => r.arrayBuffer())
  .then(buf => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); }));

/** Only YouTube and origins the viewer enabled may use the page-facing channels. */
async function allowedTab(sender: browser.runtime.MessageSender): Promise<number | undefined> {
  const tabId = sender.tab?.id;
  if (tabId === undefined || !sender.url) return undefined;
  let origin: string | null;
  try { origin = parseOrigin(new URL(sender.url).origin); } catch { return undefined; }
  if (!origin) return undefined;
  if (origin === 'https://www.youtube.com') return tabId;
  return (await browser.permissions.contains({ origins: [`${origin}/*`] })) ? tabId : undefined;
}

browser.runtime.onMessage.addListener((raw: unknown, sender: browser.runtime.MessageSender) => {
  const req = parseRequest(raw);
  if (!req || sender.id !== browser.runtime.id) return undefined;
  if (req.type === 'get-status') {
    if (!sender.url?.startsWith(browser.runtime.getURL(''))) return undefined;
    return Promise.resolve({ ...(status.get(req.tabId) ?? { text: '', detail: '', level: 'idle' }), frames: frames.get(req.tabId) ?? [] });
  }
  return (async () => {
    const tabId = await allowedTab(sender);
    if (tabId === undefined) return undefined;
    switch (req.type) {
      case 'translate': return router.translate(req);
      case 'status': status.set(tabId, { text: req.text, detail: req.detail, level: req.level }); return true;
      case 'frames': if (sender.frameId === 0) frames.set(tabId, req.origins); return true;
      case 'font': return font();
      case 'captions': { const last = captions.get(tabId); return last?.videoId === req.videoId ? last : null; }
      default: return undefined;
    }
  })();
});

browser.tabs.onRemoved.addListener(id => { captions.delete(id); status.delete(id); frames.delete(id); });
browser.runtime.onInstalled.addListener(() => void reconcile().catch(e => console.warn('reconcile', e)));
browser.runtime.onStartup.addListener(() => void reconcile().catch(e => console.warn('reconcile', e)));
browser.permissions.onRemoved.addListener(() => void reconcile().catch(e => console.warn('reconcile', e)));
