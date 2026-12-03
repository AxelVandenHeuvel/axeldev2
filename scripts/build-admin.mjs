/**
 * Copies the Sveltia CMS bundle from node_modules into public/admin/cms/
 * (not committed), so /admin serves the exact version in package-lock.json
 * from this site. The bundle lazy-loads optional pieces from a chunks/ folder
 * beside itself, so that is copied too (minus source maps).
 *
 * Runs as part of `prebuild`, and when `npm run dev` starts (vite.config.js).
 */

import { cp, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SOURCE = join(ROOT, 'node_modules', '@sveltia', 'cms', 'dist')
const TARGET = join(ROOT, 'public', 'admin', 'cms')

export async function buildAdmin() {
  await rm(TARGET, { recursive: true, force: true })
  await cp(SOURCE, TARGET, {
    recursive: true,
    filter: (src) => !src.endsWith('.map') && !src.endsWith('.mjs'),
  })
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await buildAdmin()
  console.log('admin: copied Sveltia CMS into public/admin/cms')
}
