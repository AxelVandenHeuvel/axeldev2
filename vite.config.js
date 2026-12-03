import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

import { buildAdmin } from './scripts/build-admin.mjs'
import { buildPosts, CONTENT_DIR } from './scripts/build-posts.mjs'

/**
 * Keeps src/data/generated/ in step with content/posts while `npm run dev`
 * runs: once on start, then on every add, edit or delete. Vite picks up the
 * regenerated modules like any other source change. Also puts the editor
 * bundle in place for /admin. Production builds run the same scripts as
 * `prebuild` instead.
 */
function markdownPosts() {
  return {
    name: 'markdown-posts',
    apply: 'serve',
    async configureServer(server) {
      const rebuild = () =>
        buildPosts().catch((error) => server.config.logger.error(`posts: ${error.message}`, { timestamp: true }))
      await Promise.all([rebuild(), buildAdmin()])
      server.watcher.add(CONTENT_DIR)
      server.watcher.on('all', (_event, file) => {
        if (file.startsWith(CONTENT_DIR) && file.endsWith('.md')) rebuild()
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // Absolute, not './': routes are nested (/posts/travel/...), and relative
  // asset URLs would resolve against the route instead of the site root.
  base: '/',
  plugins: [react(), markdownPosts()],
})
