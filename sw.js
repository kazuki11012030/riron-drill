/* 理論ドリル — オフライン用サービスワーカー（VERSION は build.py が書きかえる） */
const VERSION = '2026.12.31-8c92b9';
const CORE = ['./', 'index.html', 'app.css', 'app.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'data/index.json', 'data/terms.json'];
const CORE_CACHE = 'ronri-core-' + VERSION;
const DATA_CACHE = 'ronri-data';

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CORE_CACHE);
    await Promise.all(CORE.map(async u => {
      const r = await fetch(new Request(u, { cache: 'reload' }));
      if (!r.ok) throw new Error('取得できません: ' + u);
      await c.put(u, r);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('ronri-core-') && k !== CORE_CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith((async () => {
    const core = await caches.open(CORE_CACHE);
    if (req.mode === 'navigate') {
      return (await core.match('index.html')) || (await core.match('./')) || fetch(req);
    }
    const isChunk = /\/data\/[^/]+\.json$/.test(url.pathname) && !/\/(index|terms)\.json$/.test(url.pathname);
    if (!isChunk) {
      const hit = await core.match(req, { ignoreSearch: true });
      if (hit) return hit;
    }
    const data = await caches.open(DATA_CACHE);
    const hit = await data.match(req);
    if (hit) return hit;
    try {
      const net = await fetch(req);
      if (net.ok && isChunk) data.put(req, net.clone());
      return net;
    } catch (err) {
      const old = await data.match(req, { ignoreSearch: true });
      if (old) return old;
      throw err;
    }
  })());
});
