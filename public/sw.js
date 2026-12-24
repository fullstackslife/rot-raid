/* Rot Raid offline cache. Plain file in public/, copied as-is to dist/sw.js.
 * The page loads from the network first, then falls back to the cache when offline.
 * Local assets and sounds load from the cache first. No external requests are made. */

const CACHE_NAME = 'rot-raid-v1';

const CORE_FILES = [
  './',
  './favicon.svg',
  './manifest.webmanifest',
  './sounds/raid/grab.mp3',
  './sounds/raid/steal.mp3',
  './sounds/raid/trap.mp3',
  './sounds/raid/hurt.mp3',
  './sounds/raid/escape.mp3',
  './sounds/raid/win.mp3',
  './sounds/raid/lose.mp3',
  './sounds/ui/click.mp3',
  './sounds/ui/confirm.mp3',
];

function scopeUrl(path) {
  return new URL(path, self.registration.scope).href;
}

async function precache() {
  const cache = await caches.open(CACHE_NAME);
  const pageUrl = scopeUrl('./');

  // Cache the page and every local asset it names (hashed JS and CSS).
  try {
    const response = await fetch(pageUrl, { cache: 'reload' });
    if (response.ok) {
      const html = await response.clone().text();
      await cache.put(pageUrl, response);
      const assetUrls = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
        .map((match) => match[1])
        .filter((href) => href && !href.startsWith('http') && !href.startsWith('data:'))
        .map((href) => new URL(href, pageUrl).href);
      await Promise.allSettled(assetUrls.map((url) => cache.add(url)));
    }
  } catch {
    // Precache is optional. The game still loads from the network.
  }

  await Promise.allSettled(CORE_FILES.map((path) => cache.add(scopeUrl(path))));
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('rot-raid-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') {
    return;
  }
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        try {
          const fresh = await fetch(request);
          if (fresh.ok) {
            await cache.put(scopeUrl('./'), fresh.clone());
          }
          return fresh;
        } catch {
          const cached =
            (await cache.match(scopeUrl('./'))) || (await cache.match(scopeUrl('./index.html')));
          return cached || Response.error();
        }
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) {
        return cached;
      }
      try {
        const fresh = await fetch(request);
        if (fresh.ok) {
          await cache.put(request, fresh.clone());
        }
        return fresh;
      } catch {
        return Response.error();
      }
    })(),
  );
});
