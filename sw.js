const CACHE = 'kylogram-20261222175950';
const FILES = ['./', 'manifest.json', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-store' })))));
});

// Samo vlastiti cachevi: na GitHub Pages istu domenu dijele i drugi repozitoriji.
self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('kylogram-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  const net = fetch(e.request, { cache: 'no-store' }).then(async res => {
    if (res.ok && !res.redirected) await (await caches.open(CACHE)).put(key, res.clone());
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  e.respondWith((async () => {
    const saved = await caches.match(key, { ignoreSearch: true });
    if (!saved) return net;
    // Kod vrlo spore mreže ne čekaj dulje od 3 s.
    const slow = new Promise(ok => setTimeout(ok, 3000, saved));
    return Promise.race([net.then(r => r.ok ? r : saved, () => saved), slow]);
  })());
});
