// Keeps the whole app on the device so it opens and trains without a connection.
// The build (vite.config.ts) fills in the file list and writes this as /sw.js.
//
// To turn offline mode off, publish an sw.js that deletes the cache and calls
// registration.unregister(). Only deleting the file would not reach devices
// that already have it.

const CACHE = 'kana-kafe-offline'

// Path -> SHA-256 of its content. Any change here is what makes a new version.
const FILES = new Map(Object.entries(__OFFLINE_FILES__))

const keyFor = (path) =>
  new URL(`${path}?v=${encodeURIComponent(FILES.get(path))}`, location.origin)
    .href

async function saveFiles() {
  const cache = await caches.open(CACHE)
  await Promise.all(
    [...FILES].map(async ([path, integrity]) => {
      const key = keyFor(path)
      // Unchanged files, and those saved by an interrupted attempt, are kept.
      if (await cache.match(key)) return
      // The browser rejects content that does not match the hash, so files from
      // two versions can never be mixed.
      const response = await fetch(path, { cache: 'no-cache', integrity })
      if (!response.ok) throw new Error(`Could not save ${path}`)
      await cache.put(key, response)
    }),
  )
}

async function removeOldFiles() {
  const cache = await caches.open(CACHE)
  const current = new Set([...FILES.keys()].map(keyFor))
  await Promise.all(
    (await cache.keys())
      .filter((request) => !current.has(request.url))
      .map((request) => cache.delete(request)),
  )
}

// If any file fails, the previous version stays in place and the browser tries
// again on a later visit.
self.addEventListener('install', (event) => {
  // An open page keeps running the code it already loaded; the new version shows
  // up the next time the app is opened, so training is never interrupted.
  event.waitUntil(saveFiles().then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(removeOldFiles().then(() => self.clients.claim()))
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin) return

  // App addresses such as /training have no file extension and share one page.
  const isPage = request.mode === 'navigate' && !/\.[^/]+$/.test(url.pathname)
  const path = isPage ? '/index.html' : url.pathname
  if (!FILES.has(path)) return

  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(keyFor(path)))
      .catch(() => undefined)
      .then((saved) => saved ?? fetch(request)),
  )
})
