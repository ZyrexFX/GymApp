/*
 * Physiq service worker template.
 * `npm run build:web` replaces the version and precache placeholders after
 * `expo export`, so every release gets a new cache key and the browser can
 * offer the "new version available" banner.
 *
 * Only the static app shell is cached. Data requests (Supabase and anything
 * else not part of the shell) are never intercepted or stored.
 */
const SW_VERSION = '__SW_VERSION__';
const PRECACHE_URLS = __SW_PRECACHE__;

const CACHE_PREFIX = 'physiq-shell-';
const CACHE_NAME = `${CACHE_PREFIX}${SW_VERSION}`;
const PRECACHE = new Set(PRECACHE_URLS);

function absoluteUrl(pathname) {
  return new URL(pathname, self.location.origin).href;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll(
          PRECACHE_URLS.map((pathname) => new Request(absoluteUrl(pathname), { cache: 'reload' })),
        ),
      ),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function isShellAsset(url) {
  if (PRECACHE.has(url.pathname)) return true;
  return (
    url.pathname.startsWith('/_expo/') ||
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/icons/')
  );
}

async function serveCachedShell() {
  const cache = await caches.open(CACHE_NAME);
  return (await cache.match(absoluteUrl('/index.html'))) || cache.match(absoluteUrl('/'));
}

async function handleNavigation(request) {
  const cached = await serveCachedShell();
  if (cached) return cached;
  return fetch(request);
}

async function handleShellAsset(request, url) {
  const cache = await caches.open(CACHE_NAME);
  const key = `${url.origin}${url.pathname}`;
  const cached = await cache.match(key);
  if (cached) return cached;

  const response = await fetch(request);
  if (response && response.ok) {
    await cache.put(key, response.clone());
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js') return;

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request));
    return;
  }

  if (isShellAsset(url)) {
    event.respondWith(handleShellAsset(request, url));
  }
});
