/**
 * Markdown posts: content/posts/<slug>.md, written by the editor at /admin
 * (Sveltia CMS, configured in public/admin/config.yml) or by hand.
 *
 *   ---
 *   title: How I built SpeakEZ
 *   date: 2026-12-03
 *   draft: false
 *   ---
 *   Body in Markdown. Fenced code blocks are highlighted at build time.
 *
 * Build-time only (Node): scripts/build-posts.mjs and the dev-server plugin
 * in vite.config.js use it, so marked and Shiki never reach the browser.
 */

import { readdir, readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'

import { Marked } from 'marked'
import { createHighlighter } from 'shiki'
import { parse as parseYaml } from 'yaml'

export const CODE_THEME = 'github-dark-default'

const FRONT_MATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export class PostError extends Error {
  constructor(file, message) {
    super(`${file}: ${message}`)
    this.name = 'PostError'
  }
}

/** Splits a post file into its YAML header fields and Markdown body. */
export function parseFrontMatter(source, file = 'post') {
  const match = FRONT_MATTER.exec(source.replace(/^﻿/, ''))
  if (!match) throw new PostError(file, 'missing the --- front matter header')
  const data = parseYaml(match[1]) ?? {}
  if (typeof data !== 'object' || Array.isArray(data)) {
    throw new PostError(file, 'front matter must be a set of fields')
  }
  return { data, body: match[2] }
}

/**
 * "2026-12-03", "2026-12-03T10:00:00Z" or a Date -> "12/03/26", the format the
 * post lists use (see src/lib/dates.js). The calendar day is taken as written,
 * so a post never shifts a day because of time zones.
 */
export function listDate(value, file = 'post') {
  const iso = value instanceof Date ? value.toISOString() : String(value ?? '')
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!match) throw new PostError(file, `date must look like 2026-12-03, got "${value ?? ''}"`)
  const [, y, m, d] = match
  return `${m}/${d}/${y.slice(2)}`
}

/** Validated post metadata from a file name and its front matter. */
export function postMeta(file, data) {
  const slug = basename(file).replace(/\.md$/, '')
  if (!SLUG.test(slug)) {
    throw new PostError(file, 'file name must be lowercase words joined by hyphens, like my-first-post.md')
  }
  const title = typeof data.title === 'string' ? data.title.trim() : ''
  if (!title) throw new PostError(file, 'title is required')
  return {
    slug,
    title,
    date: listDate(data.date, file),
    draft: data.draft === true,
  }
}

const escapeHtml = (text) =>
  String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const isExternal = (href) => /^https?:\/\//i.test(href)

/**
 * A link typed as a bare address ("github.com/me/repo" or "www.x.com") has no
 * scheme, so a browser would treat it as a path on this site. Give it https.
 */
export function normalizeHref(href) {
  const bareDomain = /^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?::\d+)?(?:[/?#]|$)/i
  return bareDomain.test(href) ? `https://${href}` : href
}

/**
 * Renders Markdown bodies to HTML. Create one per build: it owns a Shiki
 * highlighter that loads each code language the first time a post uses it.
 */
export async function createRenderer() {
  const highlighter = await createHighlighter({ themes: [CODE_THEME], langs: [] })
  const loaded = new Set(['text', 'plaintext', 'txt'])
  const unknown = new Set()

  async function ensureLanguage(lang) {
    if (!lang || loaded.has(lang) || unknown.has(lang)) return
    try {
      await highlighter.loadLanguage(lang)
      loaded.add(lang)
    } catch {
      unknown.add(lang)
    }
  }

  const marked = new Marked({ gfm: true })
  marked.use({
    renderer: {
      code({ text, lang }) {
        const language = (lang ?? '').trim().split(/\s+/)[0].toLowerCase()
        const known = loaded.has(language) ? language : 'text'
        const html = highlighter.codeToHtml(text, { lang: known, theme: CODE_THEME })
        const label = language && language !== 'text' ? `<span class="code-lang">${escapeHtml(language)}</span>` : ''
        return `<div class="code-block">${label}${html}</div>\n`
      },
      link({ href, title, tokens }) {
        const text = this.parser.parseInline(tokens)
        href = normalizeHref(href)
        const attrs = [`href="${escapeHtml(href)}"`]
        if (title) attrs.push(`title="${escapeHtml(title)}"`)
        if (isExternal(href)) attrs.push('target="_blank"', 'rel="noopener noreferrer"')
        return `<a ${attrs.join(' ')}>${text}</a>`
      },
      image({ href, title, text }) {
        const attrs = [`src="${escapeHtml(href)}"`, `alt="${escapeHtml(text)}"`, 'loading="lazy"', 'decoding="async"']
        if (title) attrs.push(`title="${escapeHtml(title)}"`)
        return `<img ${attrs.join(' ')}>`
      },
    },
  })

  return async function render(markdown) {
    const tokens = marked.lexer(markdown)
    const languages = new Set()
    marked.walkTokens(tokens, (token) => {
      if (token.type === 'code' && token.lang) languages.add(token.lang.trim().split(/\s+/)[0].toLowerCase())
    })
    for (const lang of languages) await ensureLanguage(lang)
    return marked.parser(tokens)
  }
}

/**
 * Every published post in `dir`, newest first, with its body rendered.
 * Drafts are skipped. Throws PostError on the first invalid file, so a
 * broken post fails the build instead of quietly disappearing.
 */
export async function loadPosts(dir) {
  let files
  try {
    files = (await readdir(dir)).filter((f) => f.endsWith('.md')).sort()
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }

  const render = await createRenderer()
  const posts = []
  for (const file of files) {
    const source = await readFile(join(dir, file), 'utf8')
    const { data, body } = parseFrontMatter(source, file)
    const meta = postMeta(file, data)
    if (meta.draft) continue
    posts.push({ ...meta, html: await render(body) })
  }
  return posts
}
