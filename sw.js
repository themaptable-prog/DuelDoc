// Change the release with every app-shell update.
const release = '2026.12.27.8';
const scope = new URL(self.registration.scope);
const prefix = 'dual-doc:' + scope.pathname + ':';
const cacheName = prefix + release;
const shell = ['index.html', 'history.js', 'note-index.js', 'device-notes.js', 'notebook-url.json', 'floating.js', 'offline.js', 'notebook-launch.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const urls = shell.map(file => new URL(file, scope).href);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(urls.map(url => new Request(url, { cache: 'reload' })))));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if (event.data === 'APPLY_UPDATE') event.waitUntil(self.skipWaiting());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== scope.origin) return;
  url.search = '';
  let key = url.href;
  if (event.request.mode === 'navigate' && key === scope.href) key = urls[0];
  if (!urls.includes(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return await cache.match(key) || fetch(event.request);
  })());
});
