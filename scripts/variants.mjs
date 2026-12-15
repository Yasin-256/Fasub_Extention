// Build variants. "public" is the build submitted to addons.mozilla.org: no unofficial Google endpoint.
const GOOGLE_HOST = 'https://translate.googleapis.com';

export function publicManifest(manifest) {
  const m = structuredClone(manifest);
  m.optional_host_permissions = m.optional_host_permissions.filter(h => !h.startsWith(GOOGLE_HOST));
  const csp = m.content_security_policy.extension_pages;
  m.content_security_policy.extension_pages = csp.replace(` ${GOOGLE_HOST}`, '');
  return m;
}

export function publicHtml(html) {
  return html.replace(/\s*<!--google-free-->[\s\S]*?<!--\/google-free-->/, '');
}
