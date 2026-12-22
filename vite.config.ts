import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/** Writes sw.js with the list of built files to keep on the device. */
function offline(): Plugin {
  // The link preview is only for other sites; .woff is a fallback for old browsers.
  const skip = /^(sw\.js|og-image\.png)$|\.woff$/
  return {
    name: 'offline',
    apply: 'build',
    writeBundle({ dir = 'dist' }) {
      const files = readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => join(entry.parentPath, entry.name))
        .map((file) => file.slice(join(dir, '/').length).replaceAll('\\', '/'))
        .filter((file) => !skip.test(file))
        .sort()
      const hashes = files.map((file) => {
        const hash = createHash('sha256').update(readFileSync(join(dir, file)))
        return [`/${file}`, `sha256-${hash.digest('base64')}`]
      })
      const worker = readFileSync('src/offline/service-worker.js', 'utf8')
      const list = JSON.stringify(Object.fromEntries(hashes))
      writeFileSync(
        join(dir, 'sw.js'),
        worker.replace('__OFFLINE_FILES__', () => list),
      )
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), offline()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    restoreMocks: true,
    clearMocks: true,
  },
})
