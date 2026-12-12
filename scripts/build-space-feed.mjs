/**
 * Fetches the space page's sources and writes public/space-feed.json, which
 * Vite then copies into dist/. Runs as `prebuild`, so every deploy (including
 * the scheduled ones in .github/workflows/deploy.yml) refreshes it.
 *
 * Never fails the build. Each source is fetched on its own with a timeout,
 * and any part that fails is carried over from the feed currently live on the
 * site, so a flaky upstream (the APOD API often 503s) never blanks the page.
 *
 * NASA_API_KEY comes from a GitHub Actions secret; DEMO_KEY works locally but
 * is heavily rate limited.
 *
 * Shape and parsing: src/lib/spaceFeed.js.
 */

import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { XMLParser } from 'fast-xml-parser'

import {
  mergeNews,
  NEWS_MAX_AGE_DAYS,
  newsFromNasaPressReleases,
  newsFromSnapi,
  pictureFromApod,
  pictureFromIotd,
  upcomingLaunches,
} from '../src/lib/spaceFeed.js'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'space-feed.json')
const LIVE_FEED = process.env.SPACE_FEED_LIVE_URL ?? 'https://axelvh.dev/space-feed.json'
const NASA_API_KEY = process.env.NASA_API_KEY || 'DEMO_KEY'
const TIMEOUT_MS = 20000

// News sources ask for the whole window the page shows (a week), not a fixed
// number of stories, so a busy day never pushes the rest of the week out.
const SINCE = new Date(Date.now() - NEWS_MAX_AGE_DAYS * 24 * 60 * 60 * 1000).toISOString()

const SOURCES = {
  snapi: `https://api.spaceflightnewsapi.net/v4/articles/?limit=500&ordering=-published_at&published_at_gte=${SINCE}`,
  nasaNews: `https://www.nasa.gov/wp-json/wp/v2/press-release?per_page=100&after=${SINCE}&_fields=date_gmt,link,title`,
  launches: 'https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=15&mode=normal',
  apod: `https://api.nasa.gov/planetary/apod?thumbs=true&api_key=${NASA_API_KEY}`,
  iotd: 'https://www.nasa.gov/feeds/iotd-feed/',
}

const xml = new XMLParser({ ignoreAttributes: false })

async function get(url, as, { attempts = 2 } = {}) {
  let lastError
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { 'user-agent': 'axelvh.dev space feed (+https://axelvh.dev/posts/space)' },
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return as === 'json' ? await res.json() : xml.parse(await res.text())
    } catch (error) {
      lastError = error
    }
  }
  throw lastError
}

const rssItems = (doc) => doc?.rss?.channel?.item

/** Spaceflight News results across pages (a week is normally one page). */
async function snapiArticles(url, maxPages = 5) {
  const articles = []
  for (let page = 0; url && page < maxPages; page++) {
    const body = await get(url, 'json')
    articles.push(...body.results)
    url = body.next
  }
  return articles
}

/** Runs one source; logs and returns null instead of throwing. */
async function attempt(label, task) {
  try {
    const value = await task()
    const empty = value == null || (Array.isArray(value) && value.length === 0)
    console.log(`space feed: ${label} ${empty ? 'empty' : 'ok'}`)
    return empty ? null : value
  } catch (error) {
    console.warn(`space feed: ${label} failed (${error.message})`)
    return null
  }
}

const [live, snapi, nasaNews, launches, apod] = await Promise.all([
  attempt('live feed', () => get(LIVE_FEED, 'json', { attempts: 1 })),
  attempt('spaceflight news', async () => newsFromSnapi(await snapiArticles(SOURCES.snapi))),
  attempt('nasa news', async () => newsFromNasaPressReleases(await get(SOURCES.nasaNews, 'json'))),
  attempt('launches', async () => upcomingLaunches((await get(SOURCES.launches, 'json')).results)),
  attempt('apod', async () => pictureFromApod(await get(SOURCES.apod, 'json', { attempts: 3 }))),
])

const picture =
  apod ?? (await attempt('image of the day', async () => pictureFromIotd(rssItems(await get(SOURCES.iotd, 'xml')))))

// Fresh news from whichever sources answered, topped up with the live feed's
// items when one is missing; mergeNews dedupes and drops anything stale.
const freshNews = [snapi, nasaNews].filter(Boolean)
const missingNewsSource = freshNews.length < 2
const news = mergeNews([...freshNews, ...(missingNewsSource ? [live?.news ?? []] : [])])

const feed = {
  generatedAt: new Date().toISOString(),
  picture: picture ?? live?.picture ?? null,
  // Re-filter carried-over launches so ones that have since flown drop off.
  launches:
    launches ??
    (live?.launches ?? []).filter((l) => Date.parse(l.net) > Date.now()),
  news,
}

await mkdir(dirname(OUT), { recursive: true })
await writeFile(OUT, `${JSON.stringify(feed)}\n`)
console.log(
  `space feed: wrote ${feed.news.length} stories, ${feed.launches.length} launches, ` +
    `picture: ${feed.picture ? feed.picture.source : 'none'}`
)
