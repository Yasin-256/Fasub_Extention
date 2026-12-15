import type { Renderer } from '../core/types';

/** RTL overlay inside the player element (so it follows fullscreen). Text only via textContent. */
export function createOverlay(player: HTMLElement): Renderer {
  const host = document.createElement('div');
  host.style.cssText = 'position:absolute;left:0;right:0;bottom:9%;z-index:60;pointer-events:none;text-align:center';
  const root = host.attachShadow({ mode: 'closed' });
  const box = document.createElement('span');
  box.dir = 'rtl';
  box.lang = 'fa';
  box.style.cssText = 'display:none;white-space:pre-line;line-height:1.6;padding:0 .35em;border-radius:2px;font-family:FaSubVazirmatn,sans-serif';
  root.append(box);
  player.append(host);

  const copyStyle = () => {
    const native = player.querySelector('.ytp-caption-segment');
    const s = native ? getComputedStyle(native) : null;
    box.style.fontSize = s?.fontSize ?? `${Math.max(14, player.clientHeight * 0.045)}px`;
    box.style.color = s?.color ?? '#fff';
    box.style.backgroundColor = s?.backgroundColor ?? 'rgba(8,8,8,.75)';
    box.style.textShadow = s?.textShadow ?? 'none';
  };
  return {
    show(text) {
      copyStyle();
      if (box.textContent !== text) box.textContent = text;
      box.style.display = 'inline-block';
    },
    hide() { box.style.display = 'none'; },
    destroy() { host.remove(); },
  };
}
