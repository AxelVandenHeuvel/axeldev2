import { useEffect, useState } from 'react'

import { Link } from '../components/Link'
import { loadBody, loadedBody } from '../lib/postBodies'
import { navigate } from '../lib/router'

/**
 * Links inside rendered Markdown are plain <a> tags, so route same-site ones
 * through the client router like <Link> does.
 */
function handleBodyClick(e) {
  const a = e.target.closest('a')
  if (!a || a.target || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const href = a.getAttribute('href')
  if (!href?.startsWith('/') || href.startsWith('//') || /\.[a-z0-9]+$/i.test(href)) return
  e.preventDefault()
  navigate(href)
}

/** The rendered HTML of a Markdown post, loaded from its own chunk. */
function MarkdownBody({ post }) {
  const [html, setHtml] = useState(() => loadedBody(post))
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (html) return
    let cancelled = false
    loadBody(post)
      .then((body) => !cancelled && setHtml(body))
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
    }
  }, [post, html])

  if (failed) return <p className="text-sm text-slate-500 mt-10">couldn&apos;t load this post. try refreshing.</p>
  if (!html) return null
  return (
    // Content is authored in this repo (content/posts), so it is trusted HTML.
    <div className="post-body mt-10" onClick={handleBodyClick} dangerouslySetInnerHTML={{ __html: html }} />
  )
}

export function PostPage({ post, backTo }) {
  return (
    <div className="relative min-h-screen bg-[#050914] text-white font-mono">
      <article className="max-w-2xl mx-auto px-6 py-16">
        <Link
          to={backTo}
          className="text-sm text-slate-400 hover:text-white mb-12 block w-fit transition-colors"
        >
          ← back
        </Link>
        <h1 className="text-2xl font-medium mb-2">{post.title}</h1>
        <span className="text-xs text-slate-500">{post.date}</span>

        {post.load && <MarkdownBody post={post} />}

        {post.body && (
          <p className="text-slate-400 text-sm mt-8 whitespace-pre-line">{post.body}</p>
        )}

        {post.images?.length > 0 && (
          <div className="mt-8 space-y-6">
            {post.images.map((img) => (
              <figure key={img.src}>
                <img src={img.src} alt={img.caption || ''} className="w-full rounded-sm" />
                {img.caption && <figcaption className="text-xs text-slate-500 mt-2">{img.caption}</figcaption>}
              </figure>
            ))}
          </div>
        )}

        {post.links?.length > 0 && (
          <div className="flex flex-wrap gap-4 mt-8">
            {post.links.map((link) => (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-slate-400 hover:text-white border border-white/10 px-3 py-1.5 rounded-sm transition-colors"
              >
                {link.label} →
              </a>
            ))}
          </div>
        )}
      </article>
    </div>
  )
}
