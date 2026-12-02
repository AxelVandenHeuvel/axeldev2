import { Suspense, lazy, useEffect } from 'react'

import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { PostPage } from './pages/PostPage'
import { PostsPage } from './pages/PostsPage'
import { usePath } from './lib/router'
import { resolveRoute } from './lib/routes'
import { loadCategoriesPage } from './lib/pageLoaders'
import { Link } from './components/Link'

// Lazy so three.js (the ColorBends shader) stays out of the homepage bundle.
const CategoriesPage = lazy(loadCategoriesPage)

// Posts can opt into a bespoke page via a `view` field. Lazy so the map data
// and cutscene machinery stay out of the homepage bundle.
const customViews = {
  europe2026: {
    Component: lazy(() => import('./pages/Europe2026Page')),
    background: '#e8dcc0',
  },
}

const CREAM = '#f2ebe0'
const NIGHT = '#050914'

/**
 * Only seen on a cold load of /posts (the home page preloads the chunk).
 * Mirrors the categories page's empty frame so nothing shifts when it lands.
 */
function CategoriesFallback() {
  return (
    <div className="relative min-h-dvh">
      <div className="relative z-10 min-h-dvh flex flex-col px-6 py-8 max-w-2xl mx-auto">
        <Link
          to="/"
          className="text-sm text-slate-400 hover:text-white font-mono block w-fit transition-colors"
        >
          ← escape
        </Link>
      </div>
    </div>
  )
}

/** Matched on <html> so overscroll and lazy-load gaps never flash the wrong color. */
function backgroundFor(route) {
  if (route.name === 'home') return CREAM
  if (route.name === 'notFound') return CREAM
  return customViews[route.post?.view]?.background ?? NIGHT
}

function App() {
  const path = usePath()
  const route = resolveRoute(path)

  const background = backgroundFor(route)

  useEffect(() => {
    document.title = route.title
  }, [route.title])

  useEffect(() => {
    document.documentElement.style.backgroundColor = background
  }, [background])

  switch (route.name) {
    case 'home':
      return <HomePage panel={route.panel} />

    case 'categories':
      return (
        <Suspense fallback={<CategoriesFallback />}>
          <CategoriesPage />
        </Suspense>
      )

    case 'list':
      return <PostsPage category={route.category} title={route.list.title} posts={route.list.posts} />

    case 'post': {
      const backTo = `/posts/${route.category}`
      const view = customViews[route.post.view]
      if (view) {
        return (
          <Suspense fallback={null}>
            <view.Component backTo={backTo} />
          </Suspense>
        )
      }
      return <PostPage post={route.post} backTo={backTo} />
    }

    default:
      return <NotFoundPage />
  }
}

export default App
