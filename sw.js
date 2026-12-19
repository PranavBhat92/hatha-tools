// Service worker for the hatha-tools site (makes it an installable app that
// also opens offline). Pages are fetched from the network first, so a new
// publish shows up on the next online visit; the cached copy is used only
// when the network fails or is slower than a few seconds.
// Only same-site GET requests are handled: Google sign-in, Drive, Forms and Sheets
// calls (Form Maker, HY Tracker) and WhatsApp links always go straight to the network.
const CACHE = 'hatha-tools-v2';
const BASE = '/hatha-tools/';
const PRECACHE = [
  '', 'poster-maker/', 'message-maker/', 'invoice-pdf-maker/', 'form-maker/', 'hy-tracker/',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
].map(p => BASE + p);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('hatha-tools-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(BASE)) return;
  e.respondWith(networkFirst(req));
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  const fromNet = fetch(req).then(res => {
    if (res.ok) cache.put(req, res.clone());
    return res;
  });
  const cached = await cache.match(req, { ignoreSearch: true });
  if (!cached) return fromNet;
  // Online: wait up to 4 s for a fresh copy. Offline or slow: use the cached one.
  const timeout = new Promise(resolve => setTimeout(() => resolve(cached), 4000));
  return Promise.race([fromNet.catch(() => cached), timeout]);
}
