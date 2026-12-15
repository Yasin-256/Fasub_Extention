import { parseOrigin, siteScriptId } from './sites';

const KEY = 'sites';

export async function listSites(): Promise<string[]> {
  const v = await browser.storage.local.get(KEY);
  const raw: unknown = v[KEY];
  return Array.isArray(raw) ? [...new Set(raw.map(parseOrigin).filter((o): o is string => o !== null))] : [];
}

async function register(origin: string): Promise<void> {
  const id = siteScriptId(origin);
  if ((await browser.scripting.getRegisteredContentScripts({ ids: [id] })).length) return;
  await browser.scripting.registerContentScripts([{
    id, matches: [`${origin}/*`], js: ['site.js'], allFrames: true, runAt: 'document_idle', persistAcrossSessions: true,
  }]);
}

/** Call after the viewer granted the origin: remember it, register the script, and start it in the open tab. */
export async function enableSite(origin: string, tabId?: number): Promise<void> {
  await browser.storage.local.set({ [KEY]: [...new Set([...(await listSites()), origin])] });
  await register(origin);
  if (tabId !== undefined) {
    try { await browser.scripting.executeScript({ target: { tabId, allFrames: true }, files: ['site.js'] }); }
    catch (e) { console.warn('inject failed; reload the page', e); }
  }
}

export async function disableSite(origin: string): Promise<void> {
  await browser.storage.local.set({ [KEY]: (await listSites()).filter(o => o !== origin) });
  await browser.scripting.unregisterContentScripts({ ids: [siteScriptId(origin)] }).catch(() => undefined);
  await browser.permissions.remove({ origins: [`${origin}/*`] }).catch(() => false);
}

/** Makes the registered scripts match the origins that are both remembered and still permitted. */
export async function reconcile(): Promise<void> {
  const wanted: string[] = [];
  for (const o of await listSites()) if (await browser.permissions.contains({ origins: [`${o}/*`] })) wanted.push(o);
  const ids = new Set(wanted.map(siteScriptId));
  const registered = await browser.scripting.getRegisteredContentScripts();
  const stale = registered.map(s => s.id).filter(id => id.startsWith('fasub-') && !ids.has(id));
  if (stale.length) await browser.scripting.unregisterContentScripts({ ids: stale });
  for (const o of wanted) await register(o);
}
