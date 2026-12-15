/* Runs in the page's own JS world: reads player state and selects a caption track. No privileges. */
interface Player extends HTMLElement {
  getPlayerResponse?(): { videoDetails?: { videoId?: string; isLive?: boolean }; captions?: { playerCaptionsTracklistRenderer?: { captionTracks?: { languageCode: string; kind?: string; vssId: string }[] } } };
  loadModule?(name: string): void;
  setOption?(module: string, option: string, value: unknown): void;
}
const player = () => document.querySelector<Player>(location.pathname.startsWith('/shorts/') ? '#shorts-player' : '#movie_player');

setInterval(() => {
  const p = player(), r = p?.getPlayerResponse?.();
  const videoId = r?.videoDetails?.videoId;
  if (!p || !videoId) return;
  const tracks = (r.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [])
    .map(t => ({ languageCode: t.languageCode, kind: t.kind ?? '', vssId: t.vssId }));
  window.postMessage({ source: 'fasub-page', videoId, ad: p.classList.contains('ad-showing'), live: r.videoDetails?.isLive === true, tracks }, location.origin);
}, 500);

window.addEventListener('message', e => {
  const m = e.data as { source?: string; track?: { languageCode?: unknown; kind?: unknown; vssId?: unknown } } | null;
  if (e.source !== window || m?.source !== 'fasub-select' || typeof m.track?.languageCode !== 'string') return;
  const p = player();
  p?.loadModule?.('captions');
  p?.setOption?.('captions', 'track', {});   // force a fresh request even if captions were already on
  setTimeout(() => p?.setOption?.('captions', 'track', { languageCode: m.track!.languageCode, kind: m.track!.kind, vss_id: m.track!.vssId }), 100);
});
