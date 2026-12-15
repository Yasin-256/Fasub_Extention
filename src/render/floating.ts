import type { Renderer } from '../core/types';
import { placeOverlay } from './placement';

/** RTL subtitle box drawn over a video that sits anywhere in the page (or in an element-level fullscreen). */
export function createFloatingOverlay(video: HTMLVideoElement): Renderer {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;text-align:center;display:none';
  const root = host.attachShadow({ mode: 'closed' });
  const box = document.createElement('span');
  box.dir = 'rtl';
  box.lang = 'fa';
  box.style.cssText = 'display:inline-block;white-space:pre-line;line-height:1.6;padding:0 .35em;border-radius:2px;color:#fff;background:rgba(8,8,8,.75);font-family:FaSubVazirmatn,sans-serif';
  root.append(box);

  return {
    show(text) {
      const fs = document.fullscreenElement;
      if (fs === video) { host.style.display = 'none'; return; }   // nothing can be drawn inside a fullscreen <video>
      const parent = fs ?? document.documentElement;
      if (host.parentNode !== parent) parent.append(host);
      const r = video.getBoundingClientRect();
      const p = placeOverlay(r, { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight });
      if (!p) { host.style.display = 'none'; return; }
      host.style.cssText = `position:fixed;z-index:2147483647;pointer-events:none;text-align:center;left:${p.left}px;width:${p.width}px;bottom:${p.bottom}px`;
      box.style.fontSize = `${p.fontSize}px`;
      if (box.textContent !== text) box.textContent = text;
    },
    hide() { host.style.display = 'none'; },
    destroy() { host.remove(); },
  };
}
