// The popup's accessibility and visual-token rules, enforced.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// @ts-expect-error jsdom ships no type declarations
import { JSDOM } from 'jsdom';
import axe from 'axe-core';

const css = readFileSync('static/popup.css', 'utf8');
const html = readFileSync('static/popup.html', 'utf8');

const lin = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const lum = (h: string) => { const n = parseInt(h.slice(1), 16); return 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255); };
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };

function tokens(scheme: 'light' | 'dark'): Record<string, string> {
  const dark = /@media \(prefers-color-scheme: dark\)\s*\{\s*:root\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  const light = /:root\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  const pick = (block: string) => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map(m => [m[1]!, m[2]!]));
  return scheme === 'light' ? pick(light) : { ...pick(light), ...pick(dark) };
}

const PAIRS: [string, string, number][] = [
  ['text', 'bg', 4.5], ['text', 'surface', 4.5], ['muted', 'surface', 4.5], ['muted', 'bg', 4.5],
  ['on-brand', 'brand', 4.5], ['accent', 'surface', 4.5], ['ok', 'surface', 4.5], ['warn', 'surface', 4.5], ['bad', 'surface', 4.5],
  ['cap-text', 'cap', 4.5], ['cap-ok', 'cap', 3], ['cap-warn', 'cap', 3], ['cap-idle', 'cap', 3],
  ['focus', 'surface', 3], ['focus', 'bg', 3], ['border', 'surface', 3], ['border', 'bg', 3], ['accent', 'surface', 3],
];

describe.each(['light', 'dark'] as const)('contrast (%s)', scheme => {
  const t = tokens(scheme);
  it.each(PAIRS)('%s on %s is at least %s:1', (fg, bg, min) => {
    expect(t[fg], `--${fg}`).toBeDefined(); expect(t[bg], `--${bg}`).toBeDefined();
    expect(ratio(t[fg]!, t[bg]!)).toBeGreaterThanOrEqual(min);
  });
});

describe('css rules', () => {
  it('uses Vazirmatn from the extension, right-to-left, with 44px targets', () => {
    expect(css).toMatch(/font-family:\s*"?Vazirmatn/);
    expect((css.match(/@font-face/g) ?? []).length).toBe(2);
    expect(css).toMatch(/url\("?fonts\/Vazirmatn-Regular\.woff2/);
    expect(css).toMatch(/--hit:\s*44px/);
    expect(css).toMatch(/min-height:\s*var\(--hit\)/);
  });
  it('shows keyboard focus, respects reduced motion and forced colors', () => {
    expect(css).toMatch(/:focus-visible/);
    expect(css).toMatch(/prefers-reduced-motion:\s*reduce/);
    expect(css).toMatch(/forced-colors:\s*active/);
  });
  it('does not rely on external resources or inline styles', () => {
    expect(css).not.toMatch(/https?:\/\//);
    expect(html).not.toMatch(/\sstyle=|<style|\son\w+=|<script(?![^>]*\ssrc=)/i);
  });
});

describe('popup.html structure and accessibility', () => {
  const dom = new JSDOM(html);
  const doc: Document = dom.window.document;
  it('is Persian and right-to-left with one h1 and a main landmark', () => {
    expect(doc.documentElement.lang).toBe('fa');
    expect(doc.documentElement.dir).toBe('rtl');
    expect(doc.querySelectorAll('h1')).toHaveLength(1);
    expect(doc.querySelector('main')).not.toBeNull();
  });
  it('shows every section when it opens: nothing hidden, every disclosure open', () => {
    for (const id of ['more', 'siteBox', 'online']) {
      const el = doc.getElementById(id)!;
      expect(el, id).not.toBeNull();
      expect(el.hasAttribute('hidden'), `${id} hidden`).toBe(false);
    }
    for (const d of Array.from(doc.querySelectorAll('details'))) expect(d.hasAttribute('open'), d.id || d.className).toBe(true);
  });
  it('uses a logo that follows the colour scheme', () => {
    const src = doc.querySelector('picture source') as HTMLSourceElement | null;
    expect(src?.getAttribute('media')).toBe('(prefers-color-scheme: dark)');
    expect(src?.getAttribute('srcset')).toBe('logo-dark.svg');
    expect(doc.querySelector('picture img')?.getAttribute('src')).toBe('logo.svg');
  });
  it('has a labelled switch and a polite live status region', () => {
    const sw = doc.querySelector('input[role="switch"]')!;
    expect(sw).not.toBeNull();
    expect(doc.querySelector(`label[for="${sw.id}"]`)).not.toBeNull();
    const live = doc.querySelector('#status')!;
    expect(live.getAttribute('role')).toBe('status');
  });
  it('labels every input and keeps Latin-content fields left-to-right', () => {
    for (const input of Array.from(doc.querySelectorAll<HTMLInputElement>('input:not([type=checkbox])'))) {
      expect(doc.querySelector(`label[for="${input.id}"]`), input.id).not.toBeNull();
      expect(input.getAttribute('dir')).toBe('ltr');
      expect(input.getAttribute('autocomplete')).toBe('off');
    }
  });
  it('has no axe violations (structure, names, roles, ARIA)', async () => {
    const results = await axe.run(doc.documentElement, { rules: { 'color-contrast': { enabled: false }, 'region': { enabled: false } } });
    expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(',')}`)).toEqual([]);
  });
});
