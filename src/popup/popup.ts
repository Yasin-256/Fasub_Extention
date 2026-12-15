import { parseSettings, DEFAULT_SETTINGS, type Settings } from '../core/settings';
import { GEMINI_HOST } from '../translate/gemini';
import { MICROSOFT_HOST } from '../translate/microsoft';
import { GOOGLE_HOST } from '../translate/google';
import { parseOrigin } from '../core/sites';
import { listSites, enableSite, disableSite } from '../core/siteaccess';
import { T, type Level } from '../core/copy';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const on = $<HTMLInputElement>('on');
let current: Settings = DEFAULT_SETTINGS;
let tabId: number | undefined, pageOrigin: string | null = null;

function say(el: HTMLElement, text: string, kind: 'ok' | 'bad' | '' = '') { el.textContent = text; el.dataset.kind = kind; }

function showStatus(text: string, level: Level, detail = '') {
  $('statusText').textContent = text;
  $('status').dataset.level = level;
  $('detail').textContent = detail || T.detailsEmpty;
}

// ---- on/off -------------------------------------------------------------------------------------
void browser.storage.local.get('enabled').then(v => { on.checked = v.enabled !== false; if (!on.checked) showStatus(T.status.off, 'off'); });
on.addEventListener('change', () => {
  void browser.storage.local.set({ enabled: on.checked });
  if (!on.checked) showStatus(T.status.off, 'off');
  else showStatus(T.status.idle, 'idle');
});

// ---- settings -----------------------------------------------------------------------------------
function render() {
  say($('gstate'), current.gemini.key ? T.online.keySaved : T.online.keyMissing);
  say($('mstate'), current.microsoft.key ? T.online.keySaved : T.online.keyMissing);
  $<HTMLInputElement>('gmodel').value = current.gemini.model;
  $<HTMLInputElement>('mregion').value = current.microsoft.region;
  if (__GOOGLE_FREE__) $<HTMLInputElement>('gfree').checked = current.google.enabled;
}
void browser.storage.local.get('settings').then(v => { current = parseSettings(v.settings); render(); });

async function store(next: Settings) {
  await browser.storage.local.set({ settings: next });
  current = next;
  render();
}

// Click handlers call permissions.request as their first await: Firefox needs a user action for the prompt.
function save(which: 'gemini' | 'microsoft') {
  const g = which === 'gemini';
  const keyEl = $<HTMLInputElement>(g ? 'gkey' : 'mkey'), state = $(g ? 'gstate' : 'mstate');
  const typed = keyEl.value.trim();
  const draft = {
    ...current,
    gemini: { key: g && typed ? typed : current.gemini.key, model: $<HTMLInputElement>('gmodel').value.trim() },
    microsoft: { key: !g && typed ? typed : current.microsoft.key, region: $<HTMLInputElement>('mregion').value.trim() },
  };
  const next = parseSettings(draft);
  if (typed && next[which].key !== typed) return say(state, T.online.invalidKey, 'bad');
  if (next.gemini.model !== draft.gemini.model) return say(state, T.online.invalidModel, 'bad');
  if (next.microsoft.region !== draft.microsoft.region) return say(state, T.online.invalidRegion, 'bad');
  const finish = async () => { await store(next); keyEl.value = ''; say(state, T.online.saved, 'ok'); };
  if (!typed) { void finish(); return; }
  browser.permissions.request({ origins: [`${g ? GEMINI_HOST : MICROSOFT_HOST}/*`], data_collection: ['websiteContent'] }).then(
    granted => (granted ? finish() : say(state, T.online.denied, 'bad')),
    e => say(state, T.online.failed(String((e as Error)?.message ?? e).slice(0, 120)), 'bad'));
}

function remove(which: 'gemini' | 'microsoft') {
  const g = which === 'gemini';
  const next: Settings = g ? { ...current, gemini: { ...current.gemini, key: '' } } : { ...current, microsoft: { ...current.microsoft, key: '' } };
  void browser.permissions.remove({ origins: [`${g ? GEMINI_HOST : MICROSOFT_HOST}/*`] }).catch(() => false);
  void store(next).then(() => say($(g ? 'gstate' : 'mstate'), T.online.removed, 'ok'));
}

$('gsave').addEventListener('click', () => save('gemini'));
$('msave').addEventListener('click', () => save('microsoft'));
$('grem').addEventListener('click', () => remove('gemini'));
$('mrem').addEventListener('click', () => remove('microsoft'));
$('gmodel').addEventListener('change', () => save('gemini'));
$('mregion').addEventListener('change', () => save('microsoft'));

if (__GOOGLE_FREE__) {
  $('gfree').addEventListener('click', () => {
    const box = $<HTMLInputElement>('gfree'), state = $('fstate');
    if (!box.checked) {
      void browser.permissions.remove({ origins: [`${GOOGLE_HOST}/*`] }).catch(() => false);
      void store({ ...current, google: { enabled: false } });
      return;
    }
    browser.permissions.request({ origins: [`${GOOGLE_HOST}/*`], data_collection: ['websiteContent'] }).then(
      granted => { if (granted) return store({ ...current, google: { enabled: true } }); box.checked = false; say(state, T.online.denied, 'bad'); },
      e => { box.checked = false; say(state, T.online.failed(String((e as Error)?.message ?? e).slice(0, 120)), 'bad'); });
  });
}

// ---- this site ----------------------------------------------------------------------------------
function grant(origin: string, note: HTMLElement) {
  browser.permissions.request({ origins: [`${origin}/*`] }).then(
    granted => (granted
      ? enableSite(origin, tabId).then(() => { say(note, T.site.done, 'ok'); void renderSites([]); })
      : say(note, T.site.denied, 'bad')),
    e => say(note, T.online.failed(String((e as Error)?.message ?? e).slice(0, 120)), 'bad'));
}

async function renderSites(frames: string[]) {
  const enabled = await listSites();
  const state = $('siteState'), onBtn = $<HTMLButtonElement>('siteOn'), offBtn = $<HTMLButtonElement>('siteOff'), box = $('frames');
  const isYouTube = pageOrigin === 'https://www.youtube.com';
  onBtn.hidden = offBtn.hidden = true;
  const others = frames.filter(f => !enabled.includes(f));
  if (!pageOrigin) say(state, T.site.unavailable);
  else if (isYouTube) say(state, T.site.always);
  else if (enabled.includes(pageOrigin)) { say(state, T.site.on(pageOrigin)); offBtn.hidden = false; }
  else { say(state, T.site.off(pageOrigin)); onBtn.hidden = false; }
  box.replaceChildren();
  for (const o of others) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = T.action.enableFrame(o);
    b.addEventListener('click', () => grant(o, state));
    box.append(b);
  }
}
$('siteOn').addEventListener('click', () => { if (pageOrigin) grant(pageOrigin, $('siteState')); });
$('siteOff').addEventListener('click', () => { if (pageOrigin) void disableSite(pageOrigin).then(() => renderSites([])); });

// ---- live status --------------------------------------------------------------------------------
void (async () => {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  tabId = tab?.id; pageOrigin = parseOrigin(tab?.url);
  const s = tabId === undefined ? undefined : await browser.runtime.sendMessage({ type: 'get-status', tabId }) as { text: string; detail: string; level: Level; frames: string[] } | undefined;
  const enabledNow = (await browser.storage.local.get('enabled')).enabled !== false;
  if (enabledNow) showStatus(s?.text || T.status.idle, s?.text ? s.level : 'idle', s?.detail ?? '');
  await renderSites(Array.isArray(s?.frames) ? s.frames : []);
})();
