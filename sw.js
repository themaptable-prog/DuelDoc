// Change the release with every app-shell update.
const release = '2026.12.29.3';
const scope = new URL(self.registration.scope);
const prefix = 'dual-doc:' + scope.pathname + ':';
const cacheName = prefix + release;
const shell = ['index.html', 'studio.css', 'rail.js', 'studio.js', 'history.js', 'note-index.js', 'device-notes.js', 'notebook-url.json', 'floating.js', 'offline.js', 'notebook-launch.js', 'manifest.webmanifest', 'blocks.js', 'DualDoc.png', 'favicon.ico', 'apple-touch-icon.png', 'maskable-192.png', 'maskable-512.png', 'icon-16.png', 'icon-32.png', 'icon-48.png', 'icon-192.png', 'icon-512.png'];
// Cloudflare redirects .html to a clean path. Store the canonical response,
// since a cached redirect can fail when Chrome replays a navigation.
const hosted = shell.includes('account.html');
const appId = new URL(hosted ? '/' : '/DuelDoc/',scope).href;
const canonical = file => hosted ? ({'index.html':'','account.html':'account','approve.html':'approve'}[file] ?? file) : file;
const urls = shell.map(file => new URL(canonical(file), scope).href);
async function refreshShell() {
  if (scope.href !== appId) throw Error('Unexpected Dual Doc scope.');
  const cache = await caches.open(cacheName);
  // addAll commits only when every public file succeeds. Never cache /api/.
  await cache.addAll(urls.map(url => new Request(url, { cache:'reload', credentials:'omit', redirect:'error' })));
}
self.addEventListener('install', event => event.waitUntil(refreshShell()));
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if (hosted && event.data?.type === 'REFRESH_SHELL' && event.data.release === release &&
      event.source?.url === new URL('repair',scope).href && event.ports[0]) {
    event.waitUntil(refreshShell().then(()=>event.ports[0].postMessage(true),()=>event.ports[0].postMessage(false)));
  }
  // Sibling apps on Pages share an origin. Accept editor commands only
  // from this deployment's exact launch page, including the .10 updater.
  if (!event.source?.url) return;
  const source = new URL(event.source.url);
  source.search = source.hash = '';
  const editor = source.href === appId || source.href === new URL('index.html',appId).href;
  const repair = hosted && source.href === new URL('repair',appId).href;
  if (!editor && !repair) return;
  if (event.data === 'DUELDOC_IDENTITY') {
    event.ports[0]?.postMessage({app:'dueldoc',appId,scope:scope.href,release});
  }
  if (event.data === 'APPLY_UPDATE' ||
      (event.data?.type === 'DUELDOC_APPLY' && event.data.appId === appId && event.data.release === release)) {
    event.waitUntil(self.skipWaiting());
  }
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== scope.origin) return;
  url.search = url.hash = '';
  let key = url.href;
  if (event.request.mode === 'navigate') {
    if (key === scope.href) key = urls[0];
    else if (hosted && ['index.html','account.html','approve.html'].includes(url.pathname.slice(1))) {
      key = new URL(canonical(url.pathname.slice(1)),scope).href;
    }
  }
  if (!urls.includes(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return await cache.match(key) || fetch(event.request);
  })());
});
