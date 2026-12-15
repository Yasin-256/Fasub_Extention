export interface Box { left: number; top: number; width: number; height: number }

/** Where to draw the subtitle box over a video; null when the video is tiny or not visible. */
export function placeOverlay(rect: Box, vp: { width: number; height: number }) {
  const left = Math.max(rect.left, 0), top = Math.max(rect.top, 0);
  const width = Math.min(rect.left + rect.width, vp.width) - left;
  const height = Math.min(rect.top + rect.height, vp.height) - top;
  if (width < 160 || height < 90) return null;
  return {
    left: left + width * 0.05,
    width: width * 0.9,
    bottom: vp.height - (top + height) + height * 0.09,
    fontSize: Math.min(40, Math.max(14, height * 0.045)),
  };
}
