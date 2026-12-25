// Caches only the app's own files. Supabase data, photos and tokens are never cached.
const CACHE = 'androva-v1';
const FILES = ['./', 'index.html', 'style.css', 'config.js', 'core.js', 'app.js', 'properties.js', 'social.js', 'account.js', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png', 'offline.html'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return res;
  }).catch(async () => (await caches.match(e.request)) || (e.request.mode === 'navigate' ? caches.match('offline.html') : Response.error())));
});
