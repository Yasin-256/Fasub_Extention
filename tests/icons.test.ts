// The toolbar and add-on-manager icons: files, sizes, the light/dark mapping and their contrast.
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { PNG } from 'pngjs';

const manifest = JSON.parse(readFileSync('static/manifest.json', 'utf8'));
const png = (path: string) => PNG.sync.read(readFileSync(`static/${path}`));
const px = (img: PNG, x: number, y: number) => { const i = (y * img.width + x) * 4; return [img.data[i]!, img.data[i + 1]!, img.data[i + 2]!, img.data[i + 3]!]; };
const lum = ([r, g, b]: number[]) => { const f = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!); };
const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
/** Badge colour: a pixel left of the glyph. Glyph colour: a pixel on the ring of the letter. */
const badge = (img: PNG) => px(img, Math.round(img.width * 0.08), Math.round(img.width * 0.5));
const glyph = (img: PNG) => px(img, Math.round(img.width * 0.625), Math.round(img.width * 0.40));

const DARK_TOOLBARS = [[0x1c, 0x1b, 0x22], [0x2b, 0x1a, 0x20], [0x0c, 0x0c, 0x0d]];
const LIGHT_TOOLBARS = [[255, 255, 255], [0xf9, 0xf9, 0xfb], [0xea, 0xea, 0xf0]];

describe('icon files', () => {
  it('provides 16, 32, 48 and 128 px for both variants, with the right dimensions', () => {
    for (const v of ['light', 'dark']) for (const s of [16, 32, 48, 128]) {
      const p = `icons/icon-${v}-${s}.png`;
      expect(existsSync(`static/${p}`), p).toBe(true);
      const img = png(p);
      expect([img.width, img.height]).toEqual([s, s]);
    }
  });
  it('are referenced by the manifest with sizes that match', () => {
    expect(Object.keys(manifest.icons).sort()).toEqual(['128', '16', '32', '48']);
    for (const [size, path] of Object.entries<string>(manifest.icons)) expect(png(path).width).toBe(Number(size));
    for (const [size, path] of Object.entries<string>(manifest.action.default_icon)) expect(png(path).width).toBe(Number(size));
    expect(manifest.action.theme_icons.map((t: { size: number }) => t.size).sort()).toEqual([16, 32]);
  });
});

describe('theme_icons mapping (Firefox: "light" is for themes with light text, i.e. dark toolbars)', () => {
  for (const t of manifest.action.theme_icons as { light: string; dark: string; size: number }[]) {
    it(`size ${t.size}: the "light" key shows the icon made for dark toolbars and vice versa`, () => {
      expect(t.light).toContain('icon-dark-');
      expect(t.dark).toContain('icon-light-');
      expect(png(t.light).width).toBe(t.size);
      expect(png(t.dark).width).toBe(t.size);
    });
    it(`size ${t.size}: each stands out from the toolbars it is shown on (3:1)`, () => {
      for (const bg of DARK_TOOLBARS) expect(ratio(badge(png(t.light)), bg)).toBeGreaterThanOrEqual(3);
      for (const bg of LIGHT_TOOLBARS) expect(ratio(badge(png(t.dark)), bg)).toBeGreaterThanOrEqual(3);
    });
  }
});

describe('icon artwork', () => {
  for (const v of ['light', 'dark']) for (const s of [16, 32, 48, 128]) {
    it(`${v} ${s}px: letter on badge has at least 4.5:1 contrast and the corners are transparent`, () => {
      const img = png(`icons/icon-${v}-${s}.png`);
      expect(ratio(glyph(img), badge(img))).toBeGreaterThanOrEqual(4.5);
      expect(px(img, 0, 0)[3]).toBe(0);
      expect(badge(img)[3]).toBe(255);
    });
  }
  it('light and dark variants really differ', () => {
    expect(badge(png('icons/icon-light-16.png'))).not.toEqual(badge(png('icons/icon-dark-16.png')));
  });
  it('the popup logos are the same artwork as the icon sources', () => {
    expect(readFileSync('static/logo.svg', 'utf8')).toBe(readFileSync('design/icon-light.svg', 'utf8'));
    expect(readFileSync('static/logo-dark.svg', 'utf8')).toBe(readFileSync('design/icon-dark.svg', 'utf8'));
  });
});
