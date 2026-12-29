// Dual Doc Pages retirement v2026.12.29.4. Keep this at the old URL so
// installed copies discover it through their normal browser update checks.
const ownScope = new URL('/DuelDoc/', self.location.origin).href;
if (self.registration.scope === ownScope && self.location.pathname === '/DuelDoc/sw.js') {
  self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
  self.addEventListener('activate', event => event.waitUntil((async () => {
    try {
      const names = await caches.keys();
      await Promise.all(names.filter(name => name.startsWith('dual-doc:/DuelDoc/:'))
        .map(name => caches.delete(name)));
    } finally {
      await self.registration.unregister();
    }
  })()));
}
// No fetch handler, client navigation or storage clearing. Open editors can
// finish writing. Their next online navigation uses the public redirect.
