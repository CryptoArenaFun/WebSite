// The allowlist only contains this app's public shell. Never intercept RPC,
// pairing links, market data, other previews or URLs with wallet parameters.
const prefix = new URL(self.registration.scope).pathname === '/' ? 'ca-home-shell-' : 'ca-test6-shell-';
const cacheName = prefix + 'CACHE_VERSION';
const home = self.registration.scope;
const assets = SHELL_FILES.map(path => new URL(path, home).href);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll([home,...assets])));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(k => k.startsWith(prefix) && k !== cacheName).map(k => caches.delete(k)))));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  if (request.mode === 'navigate' && request.url === home) {
    // A cold visit should see the latest build. The last installed shell works offline.
    event.respondWith(fetch(request).catch(async () => (await caches.open(cacheName)).match(home)));
  } else if (assets.includes(request.url)) {
    event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(request)) || fetch(request)));
  }
});
