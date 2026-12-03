import { lazy } from 'react'

/**
 * A lazy page that can be preloaded on intent (idle time, hover, focus) and
 * then renders without a Suspense flash.
 *
 * React.lazy suspends on its first render even when the import already
 * resolved, because a resolved native promise still settles a microtask later.
 * So once the chunk is here, the lazy factory hands back a thenable that
 * resolves synchronously, and the page renders on the first pass.
 */
function preloadable(importPage) {
  let promise
  let loaded = null

  const preload = () => {
    promise ??= importPage().then((Page) => {
      loaded = { default: Page }
      return loaded
    })
    return promise
  }

  const Component = lazy(() => {
    if (loaded) {
      const module = loaded
      return { then: (resolve) => resolve(module) }
    }
    return preload()
  })

  return { Component, preload }
}

export const categoriesPage = preloadable(() =>
  import('../pages/CategoriesPage').then((m) => m.CategoriesPage)
)

export const spacePage = preloadable(() => import('../pages/SpacePage').then((m) => m.SpacePage))
