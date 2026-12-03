import { FEED_URL } from './spaceFeed.js'

let feedPromise

/**
 * One fetch per page load, shared by the hover preload on the categories page
 * and SpacePage itself. A failure is not cached, so revisiting retries.
 */
export function loadSpaceFeed() {
  feedPromise ??= fetch(FEED_URL)
    .then((res) => {
      if (!res.ok) throw new Error(`${FEED_URL}: ${res.status}`)
      return res.json()
    })
    .catch((error) => {
      feedPromise = undefined
      throw error
    })
  return feedPromise
}
