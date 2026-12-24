/* Tomo a Tomo v3.0 — caché primero con actualización en segundo plano.
 *
 * - Cáscara (HTML/CSS/JS con ?v=3.0): se sirve de caché al instante y se
 *   refresca por detrás. Como los assets llevan la versión en la URL,
 *   un HTML nuevo nunca se mezcla con JS viejo: pide app.js?v=<nueva>,
 *   que no está en la caché antigua y baja de red.
 * - Fragmentos data/*.json: caché primero (apertura repetida instantánea
 *   y búsqueda local sin red) con refresco en segundo plano, para que un
 *   volcado nuevo sustituya al viejo sin atrapar a nadie.
 * - Portadas ya vistas (imágenes de otros dominios): caché primero en una
 *   caché propia que sobrevive a los cambios de versión de la cáscara.
 * - APIs (AniList, Jikan…): red, sin cachear respuestas.
 * El SW nuevo se activa en cuanto se instala (skipWaiting + claim) y la
 * app recarga una sola vez al cambiar de controlador si ya había uno.
 */
const CACHE = 'tomo-a-tomo-v3-0';
const DATA_CACHE = 'tomo-a-tomo-data-v1';
const COVER_CACHE = 'tomo-a-tomo-covers-v1';
const KEEP = [CACHE, DATA_CACHE, COVER_CACHE];
const SHELL = ['./', 'index.html',
  'styles.css?v=3.0', 'core.js?v=3.0', 'cloud.js?v=3.0', 'app.js?v=3.0',
  'manifest.json', 'icon.svg', 'data/meta.json', 'data/isbn-covers.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.allSettled(SHELL.map(u =>
      fetch(u, { cache: 'reload' }).then(r => { if (r.ok) return c.put(u, r); }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => !KEEP.includes(k)).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Caché primero + refresco en segundo plano (stale-while-revalidate).
function cacheFirst(e, cacheName) {
  return caches.open(cacheName).then(async cache => {
    const hit = await cache.match(e.request, { ignoreSearch: false });
    const refresh = fetch(e.request.url, { cache: 'no-cache' }).then(r => {
      if (r && (r.ok || r.type === 'opaque')) cache.put(e.request, r.clone());
      return r;
    }).catch(() => null);
    if (hit) { e.waitUntil(refresh); return hit; }
    const fresh = await refresh;
    if (fresh) return fresh;
    // Sin red y sin esa URL exacta: para la cáscara vale la copia sin query.
    const fallback = await cache.match(e.request, { ignoreSearch: true });
    if (fallback) return fallback;
    throw new Error('sin-red-ni-cache');
  });
}

let coverPuts = 0;
async function trimCovers(cache) {
  const keys = await cache.keys();
  if (keys.length > 500) await Promise.all(keys.slice(0, keys.length - 400).map(k => cache.delete(k)));
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin === location.origin) {
    if (url.pathname.includes('/data/')) { e.respondWith(cacheFirst(e, DATA_CACHE)); return; }
    e.respondWith(cacheFirst(e, CACHE));
    return;
  }
  // Portadas de catálogos: solo imágenes, caché primero.
  if (e.request.destination === 'image' ||
      /imagessl\.casadellibro\.com|covers\.openlibrary\.org|uploads\.mangadex\.org|s4\.anilist\.co|cdn\.myanimelist\.net|media\.kitsu\.app/.test(url.hostname)) {
    e.respondWith(caches.open(COVER_CACHE).then(async cache => {
      const hit = await cache.match(e.request);
      if (hit) return hit;
      const r = await fetch(e.request);
      if (r && (r.ok || r.type === 'opaque')) {
        cache.put(e.request, r.clone());
        if (++coverPuts % 50 === 0) trimCovers(cache);
      }
      return r;
    }));
  }
  // Resto (APIs): red directa, sin pasar por caché.
});
