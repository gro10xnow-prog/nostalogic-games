const CACHE_NAME = 'nostalogic-shell-v3'
const GOLI_CACHE_NAME = 'nostalogic-goli-v34'
const SUPERLEAGUE_CACHE_NAME = 'nostalogic-superleague-v3'
const CRICKET_CACHE_NAME = 'nostalogic-cricket-v3'
const MAYOR_CACHE_NAME = 'nostalogic-mayor-v4'
const INTERN_CACHE_NAME = 'nostalogic-intern-v1'
const GRID_CACHE_NAME = 'nostalogic-grid-v1'
const BAARI_CACHE_NAME = 'nostalogic-baari-v1'
const SHELL_ASSETS = ['/', '/manifest.webmanifest', '/favicon.svg']
const ACTIVE_CACHES = new Set([CACHE_NAME, GOLI_CACHE_NAME, SUPERLEAGUE_CACHE_NAME, CRICKET_CACHE_NAME, MAYOR_CACHE_NAME, INTERN_CACHE_NAME, GRID_CACHE_NAME, BAARI_CACHE_NAME])

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).catch(() => {}),
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => !ACTIVE_CACHES.has(k)).map((k) => caches.delete(k))),
      ),
  )
  self.clients.claim()
})

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(request)
  if (cached) return cached
  const response = await fetch(request)
  if (response && response.ok) {
    cache.put(request, response.clone()).catch(() => {})
  }
  return response
}

async function staleWhileRevalidate(event, request, cacheName) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(request)
  const networkPromise = fetch(request)
    .then((response) => {
      if (response && response.ok) {
        cache.put(request, response.clone()).catch(() => {})
      }
      return response
    })
    .catch(() => null)

  if (cached) {
    event.waitUntil(networkPromise)
    return cached
  }
  const networkResponse = await networkPromise
  return networkResponse || new Response('Offline', { status: 503, statusText: 'Offline' })
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  if (url.origin !== self.location.origin) return

  const path = url.pathname
  if (path === '/goli-fighter/portraits/manifest.json') {
    event.respondWith(staleWhileRevalidate(event, event.request, GOLI_CACHE_NAME))
    return
  }

  if (
    path.startsWith('/goli-fighter/sprites/') ||
    path.startsWith('/goli-fighter/assets/') ||
    path.startsWith('/goli-fighter/music/') ||
    path.startsWith('/goli-fighter/audio/') ||
    path.startsWith('/goli-fighter/portraits/')
  ) {
    event.respondWith(cacheFirst(event.request, GOLI_CACHE_NAME))
    return
  }

  if (
    path === '/goli-fighter/' ||
    path === '/goli-fighter/index.html' ||
    path.startsWith('/goli-fighter/controller/') ||
    path.startsWith('/goli-fighter/js/') ||
    path.startsWith('/goli-fighter/styles/')
  ) {
    event.respondWith(staleWhileRevalidate(event, event.request, GOLI_CACHE_NAME))
    return
  }

  if (path.startsWith('/superleague/images/')) {
    event.respondWith(cacheFirst(event.request, SUPERLEAGUE_CACHE_NAME))
    return
  }

  if (
    path === '/superleague/' ||
    path === '/superleague/index.html' ||
    path === '/superleague/styles.css' ||
    path.startsWith('/superleague/js/') ||
    path.startsWith('/superleague/data/')
  ) {
    event.respondWith(staleWhileRevalidate(event, event.request, SUPERLEAGUE_CACHE_NAME))
    return
  }

  if (
    path.startsWith('/cricket-auction/images/crests/') ||
    path.startsWith('/cricket-auction/images/stadiums/') ||
    path.startsWith('/cricket-auction/images/coaches/')
  ) {
    event.respondWith(cacheFirst(event.request, CRICKET_CACHE_NAME))
    return
  }

  if (
    path === '/cricket-auction/' ||
    path === '/cricket-auction/index.html' ||
    path === '/cricket-auction/styles.css' ||
    path.startsWith('/cricket-auction/js/') ||
    path.startsWith('/cricket-auction/data/') ||
    path.startsWith('/cricket-auction/images/players/')
  ) {
    event.respondWith(staleWhileRevalidate(event, event.request, CRICKET_CACHE_NAME))
    return
  }

  if (path.startsWith('/mayor-of-dhaka/images/')) {
    event.respondWith(cacheFirst(event.request, MAYOR_CACHE_NAME))
    return
  }

  if (
    path === '/mayor-of-dhaka/' ||
    path === '/mayor-of-dhaka/index.html' ||
    path.startsWith('/mayor-of-dhaka/')
  ) {
    event.respondWith(staleWhileRevalidate(event, event.request, MAYOR_CACHE_NAME))
    return
  }

  if (path.startsWith('/intern-to-ceo/assets/')) {
    event.respondWith(cacheFirst(event.request, INTERN_CACHE_NAME))
    return
  }

  if (
    path === '/intern-to-ceo/' ||
    path === '/intern-to-ceo/index.html' ||
    path.startsWith('/intern-to-ceo/')
  ) {
    event.respondWith(staleWhileRevalidate(event, event.request, INTERN_CACHE_NAME))
    return
  }

  if (path.startsWith('/grid-racing/images/') || path.startsWith('/grid-racing/assets/')) {
    event.respondWith(cacheFirst(event.request, GRID_CACHE_NAME))
    return
  }

  if (
    path === '/grid-racing/' ||
    path === '/grid-racing/index.html' ||
    path.startsWith('/grid-racing/')
  ) {
    event.respondWith(staleWhileRevalidate(event, event.request, GRID_CACHE_NAME))
    return
  }

  if (path === '/baari-jai/hero.webp') {
    event.respondWith(cacheFirst(event.request, BAARI_CACHE_NAME))
    return
  }

  if (
    path === '/baari-jai/' ||
    path === '/baari-jai/index.html' ||
    path.startsWith('/baari-jai/')
  ) {
    event.respondWith(staleWhileRevalidate(event, event.request, BAARI_CACHE_NAME))
    return
  }

  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request)),
  )
})
