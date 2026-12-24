/**
 * router.js - hash-based routing. Works on any static host, including GitHub Pages.
 */

/** "#/property/property-001?x=1" -> { path: 'property', parts: ['property','property-001'], query } */
export function parseHash(hash) {
  const [route = '', search = ''] = hash.replace(/^#\/?/, '').split('?');
  const parts = route.split('/').filter(Boolean).map((part) => {
    try { return decodeURIComponent(part); } catch { return part; }
  });
  if (!parts.length) parts.push('home');
  return { parts, query: new URLSearchParams(search) };
}

/** Matches "property/:id" style patterns. Returns params or null. */
function match(pattern, parts) {
  const wanted = pattern.split('/');
  if (wanted.length !== parts.length) return null;
  const params = {};
  for (let i = 0; i < wanted.length; i += 1) {
    if (wanted[i].startsWith(':')) params[wanted[i].slice(1)] = parts[i];
    else if (wanted[i] !== parts[i]) return null;
  }
  return params;
}

export function startRouter({ routes, notFound, onChange }) {
  let controller = null;

  const render = (isFirst) => {
    controller?.abort(); // lets the previous page clean up timers, listeners and object URLs
    controller = new AbortController();
    const { parts, query } = parseHash(location.hash);
    let route = notFound;
    let params = {};
    for (const candidate of routes) {
      const found = match(candidate.pattern, parts);
      if (found) { route = candidate; params = found; break; }
    }
    onChange({ route, params, query, signal: controller.signal, isFirst });
  };

  window.addEventListener('hashchange', () => render(false));
  render(true);
}
