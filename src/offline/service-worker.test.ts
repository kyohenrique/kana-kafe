import { readFileSync } from 'node:fs'
import { beforeEach, expect, it, vi } from 'vitest'

const source = readFileSync('src/offline/service-worker.js', 'utf8')
const origin = 'https://kana.test'

let saved: Map<string, string>
let download: ReturnType<typeof vi.fn>

/** Runs the worker with a fake browser around it. */
function publish(files: Record<string, string>) {
  const listeners: Record<string, (event: unknown) => void> = {}
  const self = {
    addEventListener: (type: string, listener: (event: unknown) => void) => {
      listeners[type] = listener
    },
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn() },
  }
  const cache = {
    match: async (key: string) => saved.get(key),
    put: async (key: string, response: { body: string }) => {
      saved.set(key, response.body)
    },
    keys: async () => [...saved.keys()].map((url) => ({ url })),
    delete: async (request: { url: string }) => saved.delete(request.url),
  }
  new Function(
    'self',
    'caches',
    'fetch',
    'location',
    source.replace('__OFFLINE_FILES__', JSON.stringify(files)),
  )(self, { open: async () => cache }, download, { origin })

  return {
    self,
    run: async (type: 'install' | 'activate') => {
      let work: unknown
      listeners[type]?.({ waitUntil: (promise: unknown) => (work = promise) })
      await work
    },
    request: async (path: string, mode = 'cors') => {
      let answer: unknown
      listeners.fetch?.({
        request: { method: 'GET', url: origin + path, mode },
        respondWith: (promise: unknown) => (answer = promise),
      })
      return answer
    },
  }
}

beforeEach(() => {
  saved = new Map()
  download = vi.fn(async (path: string) => ({ ok: true, body: `new ${path}` }))
})

it('opens every app address from the saved page', async () => {
  const app = publish({ '/index.html': 'h1', '/audio/a.mp3': 'h2' })
  await app.run('install')
  await app.run('activate')
  download.mockClear()

  expect(await app.request('/', 'navigate')).toBe('new /index.html')
  expect(await app.request('/training', 'navigate')).toBe('new /index.html')
  expect(await app.request('/audio/a.mp3')).toBe('new /audio/a.mp3')
  // Files that are not kept are left to the browser.
  expect(await app.request('/og-image.png', 'navigate')).toBeUndefined()
  expect(download).not.toHaveBeenCalled()
})

it('downloads only what changed and removes the previous version', async () => {
  const first = publish({ '/index.html': 'h1', '/audio/a.mp3': 'h2' })
  await first.run('install')
  await first.run('activate')
  download.mockClear()

  const second = publish({ '/index.html': 'h3', '/audio/a.mp3': 'h2' })
  await second.run('install')
  await second.run('activate')

  expect(download).toHaveBeenCalledTimes(1)
  expect(download).toHaveBeenCalledWith('/index.html', {
    cache: 'no-cache',
    integrity: 'h3',
  })
  expect([...saved.keys()].sort()).toEqual([
    `${origin}/audio/a.mp3?v=h2`,
    `${origin}/index.html?v=h3`,
  ])
})

it('keeps the previous version when a file cannot be saved', async () => {
  const first = publish({ '/index.html': 'h1' })
  await first.run('install')
  download.mockRejectedValue(new TypeError('Failed to fetch'))

  const broken = publish({ '/index.html': 'h3' })
  await expect(broken.run('install')).rejects.toThrow()

  expect(broken.self.skipWaiting).not.toHaveBeenCalled()
  expect(await first.request('/', 'navigate')).toBe('new /index.html')
})
