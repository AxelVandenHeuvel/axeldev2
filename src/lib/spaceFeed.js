/**
 * The space page's data model, shared by the build-time fetcher
 * (scripts/build-space-feed.mjs) and the page itself. Pure functions only:
 * no fetching and no React, so both Node and the browser can use it and
 * src/lib/spaceFeed.test.js can cover it.
 *
 * The feed file (public/space-feed.json, generated, not committed):
 *
 *   {
 *     generatedAt: ISO string,
 *     picture:  { title, date, image, link, source } | null,
 *     launches: [{ name, provider, location, net, exact }],
 *     news:     [{ title, url, source, publishedAt }],
 *   }
 */

export const FEED_URL = '/space-feed.json'

// A week of space news is ~100 stories; the cap only guards against a runaway
// source, it should never be what trims the week.
export const NEWS_LIMIT = 500
export const NEWS_MAX_AGE_DAYS = 7
export const LAUNCH_LIMIT = 3

const DAY_MS = 24 * 60 * 60 * 1000

/** Launch Library precisions tight enough to count down to. */
const EXACT_PRECISIONS = new Set(['Second', 'Minute', 'Hour'])
const FINISHED_STATUSES = new Set(['Success', 'Failure', 'Partial Failure'])

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

/** Feeds hand back HTML-escaped titles; the page renders plain text. */
export function decodeEntities(text) {
  return String(text ?? '')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&([a-z]+);/gi, (match, name) => ENTITIES[name.toLowerCase()] ?? match)
    .replace(/\s+/g, ' ')
    .trim()
}

/** Same article, different spelling: protocol, www, query, hash, trailing slash. */
export function normalizeUrl(url) {
  try {
    const u = new URL(url)
    return `${u.hostname.replace(/^www\./, '')}${u.pathname.replace(/\/+$/, '')}`.toLowerCase()
  } catch {
    return String(url).toLowerCase()
  }
}

/**
 * Picture posts (NASA image articles, APOD write-ups) are what the featured
 * picture already covers, and they crowd the news out.
 */
export function isPicturePost(item) {
  return /\/image-(article|detail)\//.test(item.url) || /^apod\b/i.test(item.title)
}

/**
 * NASA's reference pages (the Beginner's Guide to Aeronautics and friends)
 * get republished in bulk, hundreds at a time, and aggregators relay them as
 * if they were news.
 */
export function isReferencePage(item) {
  return /\/aeronautics-stem\//.test(item.url)
}

function titleKey(title) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

function isoOrNull(value) {
  const time = Date.parse(value)
  return Number.isNaN(time) ? null : new Date(time).toISOString()
}

function httpUrl(value) {
  return typeof value === 'string' && /^https?:\/\//.test(value) ? value : null
}

function newsItem({ title, url, source, publishedAt }) {
  const item = {
    title: decodeEntities(title),
    url: httpUrl(url),
    source: decodeEntities(source),
    publishedAt: isoOrNull(publishedAt),
  }
  return item.title && item.url && item.source && item.publishedAt ? item : null
}

/** Spaceflight News API v4 `results`. It aggregates ~40 outlets. */
export function newsFromSnapi(results) {
  return (results ?? [])
    .map((a) => newsItem({ title: a.title, url: a.url, source: a.news_site, publishedAt: a.published_at }))
    .filter(Boolean)
}

/**
 * NASA press releases from nasa.gov's WordPress API
 * (/wp-json/wp/v2/press-release). Its RSS feeds mix in every page NASA
 * publishes, such as bulk-imported education pages, which drown the news.
 * `date_gmt` has no zone suffix but is UTC.
 */
export function newsFromNasaPressReleases(posts) {
  return (posts ?? [])
    .map((p) =>
      newsItem({
        title: p.title?.rendered,
        url: p.link,
        source: 'NASA',
        publishedAt: p.date_gmt ? `${p.date_gmt}Z` : null,
      })
    )
    .filter(Boolean)
}

/**
 * Stories published within the last NEWS_MAX_AGE_DAYS. The page applies this
 * too, so a story ages out on time even if the feed it came in is hours old.
 */
export function isFresh(item, now = Date.now(), maxAgeDays = NEWS_MAX_AGE_DAYS) {
  return Date.parse(item.publishedAt) >= now - maxAgeDays * DAY_MS
}

/**
 * Newest first, one entry per story. Outlets syndicate each other, so a story
 * is a duplicate if either its URL or its headline was already seen.
 */
export function mergeNews(lists, { now = Date.now(), limit = NEWS_LIMIT, maxAgeDays = NEWS_MAX_AGE_DAYS } = {}) {
  // A little slack for clock skew; anything further ahead is a bad timestamp.
  const newest = now + 60 * 60 * 1000
  const seenUrls = new Set()
  const seenTitles = new Set()

  return lists
    .flat()
    .filter((item) => {
      const time = Date.parse(item.publishedAt)
      return isFresh(item, now, maxAgeDays) && time <= newest && !isPicturePost(item) && !isReferencePage(item)
    })
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .filter((item) => {
      const url = normalizeUrl(item.url)
      const title = titleKey(item.title)
      if (seenUrls.has(url) || seenTitles.has(title)) return false
      seenUrls.add(url)
      seenTitles.add(title)
      return true
    })
    .slice(0, limit)
}

/** Launch Library 2 `upcoming` also returns launches that just flew. */
export function upcomingLaunches(results, { now = Date.now(), limit = LAUNCH_LIMIT } = {}) {
  return (results ?? [])
    .filter((l) => !FINISHED_STATUSES.has(l.status?.name))
    .map((l) => ({
      name: decodeEntities(l.name),
      provider: decodeEntities(l.launch_service_provider?.name),
      location: decodeEntities(l.pad?.location?.name),
      net: isoOrNull(l.net),
      exact: EXACT_PRECISIONS.has(l.net_precision?.name),
    }))
    .filter((l) => l.name && l.net && Date.parse(l.net) > now)
    .sort((a, b) => Date.parse(a.net) - Date.parse(b.net))
    .slice(0, limit)
}

/** NASA's Astronomy Picture of the Day. Videos fall back to their thumbnail. */
export function pictureFromApod(apod) {
  if (!apod?.date) return null
  const image = httpUrl(apod.media_type === 'image' ? apod.url : apod.thumbnail_url)
  if (!image) return null
  const [y, m, d] = apod.date.split('-')
  return {
    title: decodeEntities(apod.title),
    date: apod.date,
    image,
    link: `https://apod.nasa.gov/apod/ap${y.slice(2)}${m}${d}.html`,
    source: 'astronomy picture of the day',
  }
}

/**
 * NASA Image of the Day RSS, the fallback when the APOD API is down. The
 * enclosure is the full original (often 1MB+), so ask WordPress for a
 * page-sized rendition.
 */
export function pictureFromIotd(items) {
  const item = [items ?? []].flat()[0]
  const original = httpUrl(item?.enclosure?.['@_url'])
  const date = isoOrNull(item?.pubDate)
  if (!item || !original || !date) return null
  const image = new URL(original)
  image.searchParams.set('w', '1400')
  return {
    title: decodeEntities(item.title),
    date: date.slice(0, 10),
    image: image.toString(),
    link: httpUrl(item.link) ?? 'https://www.nasa.gov/image-of-the-day/',
    source: 'nasa image of the day',
  }
}

// ---- display helpers (used by SpacePage) ----

/** "now", "12m", "5h", "3d" */
export function timeAgo(iso, now = Date.now()) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60000))
  if (minutes < 1) return 'now'
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h`
  return `${Math.floor(hours / 24)}d`
}

const pad = (n) => String(n).padStart(2, '0')

/** "T-2d 04:13:09", or "T-04:13:09" inside a day. Never negative. */
export function countdown(iso, now = Date.now()) {
  const total = Math.max(0, Math.floor((Date.parse(iso) - now) / 1000))
  const days = Math.floor(total / 86400)
  const clock = `${pad(Math.floor((total % 86400) / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`
  return days > 0 ? `T-${days}d ${clock}` : `T-${clock}`
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

function localDayStart(time) {
  const d = new Date(time)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

/** "today", "yesterday", or "nov 28", in the viewer's time zone. */
export function dayLabel(iso, now = Date.now()) {
  const time = Date.parse(iso)
  const diff = Math.round((localDayStart(now) - localDayStart(time)) / DAY_MS)
  if (diff <= 0) return 'today'
  if (diff === 1) return 'yesterday'
  const d = new Date(time)
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`
}

/** Consecutive news items grouped under their day label. */
export function groupByDay(news, now = Date.now()) {
  const groups = []
  for (const item of news) {
    const label = dayLabel(item.publishedAt, now)
    const last = groups[groups.length - 1]
    if (last?.label === label) last.items.push(item)
    else groups.push({ label, items: [item] })
  }
  return groups
}
