/**
 * Markdown post bodies are separate chunks (see scripts/build-posts.mjs), each
 * behind its post's `load()`. This caches them so a body preloaded on hover in
 * the post list renders on the first frame of the post page.
 */

const bodies = new WeakMap()
const pending = new WeakMap()

/** The body's HTML if it has already arrived, else null. */
export function loadedBody(post) {
  return bodies.get(post) ?? null
}

/** Starts (or joins) loading a post's body. Resolves to its HTML. */
export function loadBody(post) {
  if (!post.load) return Promise.resolve(null)
  if (bodies.has(post)) return Promise.resolve(bodies.get(post))
  if (!pending.has(post)) {
    pending.set(
      post,
      post
        .load()
        .then((module) => {
          bodies.set(post, module.default)
          return module.default
        })
        .finally(() => pending.delete(post))
    )
  }
  return pending.get(post)
}
