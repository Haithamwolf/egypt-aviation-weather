// Offline copy. Network first always; the saved copy is used only when the network fails, and the page is told.
const BOX = 'offline-v2', MAX_AGE = 12 * 3600e3;  // saved weather older than this is never shown
const FORECAST = /\/(wx|vis)\//;  // model files stay useful longer than reports
const SHELL = /elevation-tiles-prod|\.(html|js|css|svg|webmanifest|jpg)$|\/$|cdnjs\.cloudflare\.com/;
const KEEP = /open-meteo\.com|raw\.githubusercontent\.com|cdnjs\.cloudflare\.com|s3\.amazonaws\.com\/elevation-tiles-prod/;

async function save(q, r) {
  if (r.type !== 'opaque') { const h = new Headers(r.headers); h.set('x-at', Date.now()); r = new Response(await r.blob(), { status: r.status, headers: h }); }
  await (await caches.open(BOX)).put(q, r);
}

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(BOX).then(c => Promise.allSettled(['./', 'index.html', 'flight.html', 'theme.css', 'sun.js', 'accuracy.js', 'place.js', 'blend.js','map3d.js', 'icon.svg', 'manifest.webmanifest'].map(u => c.add(u)))));
});
self.addEventListener('activate', e => e.waitUntil(clients.claim()));

self.addEventListener('fetch', e => {
  const q = e.request, url = new URL(q.url), own = url.origin === location.origin;
  if (q.method !== 'GET' || !(own || KEEP.test(q.url))) return;
  const shell = SHELL.test(url.origin + url.pathname);
  e.respondWith(fetch(q).then(r => {
    if (r.ok || r.type === 'opaque') e.waitUntil(save(q, r.clone()));
    return r;
  }).catch(async err => {
    const c = await caches.open(BOX), old = await c.match(q) || (own ? await c.match(q, { ignoreSearch: true }) : null);
    if (!old) throw err;
    if (!shell) {
      const at = +old.headers.get('x-at');
      if (!(Date.now() - at < (FORECAST.test(q.url) ? 3 : 1) * MAX_AGE)) throw err;
      const client = await clients.get(e.clientId);
      if (client) client.postMessage({ savedAt: at });
    }
    return old;
  }));
});

self.addEventListener('push', e => {
  let m = {}; try { m = e.data.json(); } catch (_) {}
  e.waitUntil(registration.showNotification(m.title || 'Egypt Wx', { body: m.body || '', tag: m.tag, icon: 'icon.svg' }));
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(clients.openWindow('./')); });
