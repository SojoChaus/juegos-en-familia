// Primero la red y, si falla o tarda, la copia guardada. Así las correcciones llegan siempre.
const CACHE = 'juegos-en-familia';
const TIMEOUT_MS = 4000;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

// La página avisa de los archivos que ya ha cargado, para guardarlos también.
self.addEventListener('message', (e) => {
  if (e.data?.type !== 'cache') return;
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(e.data.urls.map((u) => c.add(u)))));
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  const network = fetch(request, { cache: 'no-cache' }).then(async (res) => {
    if (res.ok) await (await caches.open(CACHE)).put(request, res.clone());
    return res;
  });
  network.catch(() => {}); // si la red falla tras el tiempo límite, no es un error sin tratar
  e.waitUntil(network.catch(() => {}));
  e.respondWith((async () => {
    const slow = new Promise((resolve) => { setTimeout(resolve, TIMEOUT_MS, null); });
    const first = await Promise.race([network.catch(() => null), slow]);
    return first ?? await caches.match(request, { ignoreSearch: request.mode === 'navigate' }) ?? network;
  })());
});
