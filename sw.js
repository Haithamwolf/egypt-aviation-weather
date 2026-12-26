// Offline copy. Network first always; the saved copy is used only when the network fails, and the page is told.
const BOX = 'offline-v1', MAX_AGE = 12 * 3600e3;  // saved weather older than this is never shown
const SHELL = /\.(html|js|css|svg|webmanifest|jpg)$|\/$|cdnjs\.cloudflare\.com/;
const KEEP = /open-meteo\.com|raw\.githubusercontent\.com|cdnjs\.cloudflare\.com/;

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(BOX).then(c => Promise.allSettled(['./', 'index.html', 'flight.html', 'icon.svg', 'manifest.webmanifest'].map(u => c.add(u)))));
});
self.addEventListener('activate', e => e.waitUntil(clients.claim()));

self.addEventListener('fetch', e => {
  const q = e.request, url = new URL(q.url), own = url.origin === location.origin;
  if (q.method !== 'GET' || !(own || KEEP.test(q.url))) return;
  const shell = SHELL.test(url.origin + url.pathname);
  e.respondWith(fetch(q).then(r => {
    if (r.ok || r.type === 'opaque') { const copy = r.clone(); e.waitUntil(caches.open(BOX).then(c => c.put(q, copy))); }
    return r;
  }).catch(async err => {
    const c = await caches.open(BOX), old = await c.match(q) || (own ? await c.match(q, { ignoreSearch: true }) : null);
    if (!old) throw err;
    if (!shell) {
      const at = Date.parse(old.headers.get('date'));
      if (!(Date.now() - at < MAX_AGE)) throw err;
      const client = await clients.get(e.clientId);
      if (client) client.postMessage({ savedAt: at });
    }
    return old;
  }));
});
