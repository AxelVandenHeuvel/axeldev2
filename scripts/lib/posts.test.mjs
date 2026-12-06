import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { createRenderer, listDate, loadPosts, normalizeHref, parseFrontMatter, PostError, postMeta } from './posts.mjs'

test('parseFrontMatter splits header fields from the body', () => {
  const { data, body } = parseFrontMatter('---\ntitle: Hello\ndate: 2026-12-03\n---\n\n# Body\n')
  assert.equal(data.title, 'Hello')
  assert.equal(body.trim(), '# Body')
})

test('parseFrontMatter rejects files without a header', () => {
  assert.throws(() => parseFrontMatter('# just markdown', 'a.md'), PostError)
  assert.throws(() => parseFrontMatter('---\n- a\n- b\n---\nbody', 'a.md'), /set of fields/)
})

test('listDate keeps the written calendar day in MM/DD/YY', () => {
  assert.equal(listDate('2026-12-03'), '12/03/26')
  assert.equal(listDate('2026-12-03T23:30:00-07:00'), '12/03/26')
  assert.equal(listDate(new Date('2026-01-05T00:00:00Z')), '01/05/26')
  assert.throws(() => listDate('12/03/26', 'a.md'), /2026-12-03/)
  assert.throws(() => listDate(undefined, 'a.md'), PostError)
})

test('postMeta validates the slug and title and reads draft', () => {
  assert.deepEqual(postMeta('my-post.md', { title: ' Hi ', date: '2026-12-03' }), {
    slug: 'my-post',
    title: 'Hi',
    date: '12/03/26',
    draft: false,
  })
  assert.equal(postMeta('a.md', { title: 'x', date: '2026-12-03', draft: true }).draft, true)
  assert.throws(() => postMeta('My Post.md', { title: 'x', date: '2026-12-03' }), /lowercase/)
  assert.throws(() => postMeta('a.md', { date: '2026-12-03' }), /title is required/)
})

test('rendering highlights known languages and falls back for unknown ones', async () => {
  const render = await createRenderer()
  const html = await render('```python\nprint("hi")\n```\n\n```notalang\nx\n```\n')
  assert.match(html, /<div class="code-block"><span class="code-lang">python<\/span><pre class="shiki/)
  assert.match(html, /style="color:/, 'python tokens are colored')
  assert.match(html, /<span class="code-lang">notalang<\/span><pre class="shiki/)
})

test('rendering opens external links in a new tab and lazy-loads images', async () => {
  const render = await createRenderer()
  const html = await render('[ext](https://example.com) [int](/posts/travel)\n\n![A "cat"](/images/posts/cat.webp)')
  assert.match(html, /<a href="https:\/\/example.com" target="_blank" rel="noopener noreferrer">ext<\/a>/)
  assert.match(html, /<a href="\/posts\/travel">int<\/a>/)
  assert.match(html, /<img src="\/images\/posts\/cat.webp" alt="A &quot;cat&quot;" loading="lazy" decoding="async">/)
})

test('normalizeHref gives bare web addresses https and leaves the rest alone', () => {
  assert.equal(normalizeHref('github.com/AxelVandenHeuvel/alter'), 'https://github.com/AxelVandenHeuvel/alter')
  assert.equal(normalizeHref('www.example.com'), 'https://www.example.com')
  assert.equal(normalizeHref('example.co.uk/a?b#c'), 'https://example.co.uk/a?b#c')
  for (const href of ['https://a.com', 'http://a.com', '/posts/travel', '#notes', 'mailto:me@a.com']) {
    assert.equal(normalizeHref(href), href)
  }
})

test('rendering turns a bare address into an external link', async () => {
  const render = await createRenderer()
  const html = await render('check it out: [Alter](github.com/AxelVandenHeuvel/alter)')
  assert.match(html, /check it out: <a href="https:\/\/github.com\/AxelVandenHeuvel\/alter" target="_blank" rel="noopener noreferrer">Alter<\/a>/)
})

test('loadPosts skips drafts and reports the offending file', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'posts-'))
  try {
    await writeFile(join(dir, 'live.md'), '---\ntitle: Live\ndate: 2026-12-03\n---\nHello')
    await writeFile(join(dir, 'wip.md'), '---\ntitle: WIP\ndate: 2026-12-03\ndraft: true\n---\nSoon')
    const posts = await loadPosts(dir)
    assert.deepEqual(posts.map((p) => p.slug), ['live'])
    assert.equal(posts[0].html.trim(), '<p>Hello</p>')

    await writeFile(join(dir, 'broken.md'), '---\ndate: 2026-12-03\n---\nNo title')
    await assert.rejects(loadPosts(dir), /broken\.md: title is required/)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
  assert.deepEqual(await loadPosts(join(dir, 'missing')), [])
})
