let categoriesPromise
let categoriesModule = null

function importCategoriesPage() {
  categoriesPromise ??= import('../pages/CategoriesPage').then((module) => {
    categoriesModule = { default: module.CategoriesPage }
    return categoriesModule
  })
  return categoriesPromise
}

/** Starts fetching the categories chunk (on idle, or on intent to enter). */
export function preloadCategoriesPage() {
  return importCategoriesPage()
}

/**
 * The React.lazy factory. A resolved native promise still settles a microtask
 * later, so React.lazy would suspend once and flash the fallback even after a
 * preload. When the chunk is already here, hand back a thenable that resolves
 * synchronously instead, and lazy renders the page on the first pass.
 */
export function loadCategoriesPage() {
  if (categoriesModule) {
    const module = categoriesModule
    return { then: (resolve) => resolve(module) }
  }
  return importCategoriesPage()
}
