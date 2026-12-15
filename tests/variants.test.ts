// The public build must not contain the unofficial Google endpoint anywhere (UI, permissions, CSP).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
// @ts-expect-error plain JS module
import { publicManifest, publicHtml } from '../scripts/variants.mjs';

const manifest = JSON.parse(readFileSync('static/manifest.json', 'utf8'));
const html = readFileSync('static/popup.html', 'utf8');

describe('public variant', () => {
  const m = publicManifest(manifest);
  it('drops the Google host from optional permissions and the CSP, and nothing else', () => {
    expect(JSON.stringify(m)).not.toMatch(/translate\.googleapis/);
    expect(m.optional_host_permissions).toEqual(manifest.optional_host_permissions.filter((h: string) => !h.includes('translate.googleapis.com')));
    expect(m.content_security_policy.extension_pages).toContain('https://generativelanguage.googleapis.com');
    expect(m.content_security_policy.extension_pages).toContain('https://api.cognitive.microsofttranslator.com');
    expect(m.permissions).toEqual(manifest.permissions);
  });
  it('does not change the original manifest', () => {
    expect(JSON.stringify(manifest)).toContain('translate.googleapis.com');
  });
  it('removes the Google switch from the popup but keeps the rest', () => {
    const h = publicHtml(html);
    expect(h).not.toMatch(/gfree|Google Translate|google-free|fstate|fhelp/);
    expect(h).toContain('id="gkey"');
    expect(h).toContain('id="mkey"');
    expect(h.split('<details').length).toBe(html.split('<details').length);   // structure intact
  });
  it('the source html marks the block so the removal is explicit', () => {
    expect(html).toMatch(/<!--google-free-->[\s\S]*<!--\/google-free-->/);
  });
});

describe('add-on identity', () => {
  it('uses a permanent GUID id, not the placeholder', () => {
    expect(manifest.browser_specific_settings.gecko.id).toMatch(/^\{[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\}$/);
  });
});
