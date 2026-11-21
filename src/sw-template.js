/*
 * Offline support. Built into dist/sw.js by vite.config.ts, which fills in
 * the file list and version. Cache-first for everything the app ships.
 *
 * A new version waits until every tab of the old one is closed before it
 * takes over (no skipWaiting), so a page never loses the files it was built
 * with mid-session. The update applies the next time the app is opened.
 */
const VERSION = '__VERSION__';
const CACHE = `sa-mission-generator-${VERSION}`;
const PRECACHE = __PRECACHE__;

self.addEventListener('install', (event) => {
  event.waitUntil(
    // bypass the HTTP cache, or a stale index.html could be stored next to
    // assets from the new build that it does not reference
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' })))),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('sa-mission-generator-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      // navigations always get the app shell
      const key = request.mode === 'navigate' ? './' : request;
      // any version's cache will do for an asset (hashed names never change)
      const cached = (await cache.match(key, { ignoreSearch: request.mode === 'navigate' })) ?? (await caches.match(request));
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok && response.type === 'basic') cache.put(request, response.clone());
      return response;
    }),
  );
});
