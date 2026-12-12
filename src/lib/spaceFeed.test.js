import assert from 'node:assert/strict'
import test from 'node:test'

import {
  countdown,
  dayLabel,
  decodeEntities,
  groupByDay,
  isFresh,
  mergeNews,
  newsFromNasaPressReleases,
  newsFromSnapi,
  normalizeUrl,
  pictureFromApod,
  pictureFromIotd,
  timeAgo,
  upcomingLaunches,
} from './spaceFeed.js'

const NOW = Date.parse('2026-12-02T12:00:00Z')
const hoursAgo = (h) => new Date(NOW - h * 3600000).toISOString()

const story = (title, url, h, source = 'SpaceNews') => ({ title, url, source, publishedAt: hoursAgo(h) })

test('decodeEntities handles named, decimal and hex entities and collapses whitespace', () => {
  assert.equal(decodeEntities('Rock &amp; Roll &#8217;26 &#x2014;\n  done'), 'Rock & Roll ’26 — done')
  assert.equal(decodeEntities(undefined), '')
})

test('normalizeUrl ignores protocol, www, query, hash and trailing slash', () => {
  assert.equal(
    normalizeUrl('https://www.nasa.gov/missions/x/?utm=1#top'),
    normalizeUrl('http://nasa.gov/missions/x')
  )
})

test('newsFromSnapi and newsFromNasaPressReleases drop incomplete or non-http items', () => {
  const snapi = newsFromSnapi([
    { title: 'Good', url: 'https://a.com/1', news_site: 'SpaceNews', published_at: hoursAgo(1) },
    { title: 'No date', url: 'https://a.com/2', news_site: 'SpaceNews', published_at: 'nope' },
    { title: 'Bad url', url: 'javascript:alert(1)', news_site: 'SpaceNews', published_at: hoursAgo(1) },
  ])
  assert.deepEqual(snapi.map((s) => s.title), ['Good'])

  const nasa = newsFromNasaPressReleases([
    { title: { rendered: 'NASA Awards &#8216;Moon&#8217; Contract' }, link: 'https://www.nasa.gov/news-release/a/', date_gmt: '2026-12-02T10:00:00' },
    { title: { rendered: 'No date' }, link: 'https://www.nasa.gov/news-release/b/' },
  ])
  assert.deepEqual(nasa, [
    { title: 'NASA Awards ‘Moon’ Contract', url: 'https://www.nasa.gov/news-release/a/', source: 'NASA', publishedAt: '2026-12-02T10:00:00.000Z' },
  ])
})

test('mergeNews sorts newest first and keeps the newest copy of each story', () => {
  const merged = mergeNews(
    [
      [story('Starship flies', 'https://a.com/starship', 5), story('Old news', 'https://a.com/old', 2)],
      [
        story('Starship flies!', 'https://b.com/other-url', 3, 'Spaceflight Now'),
        story('Different headline', 'https://www.a.com/old/', 1, 'Spaceflight Now'),
      ],
    ],
    { now: NOW }
  )
  // "Starship flies!" (3h) beats "Starship flies" (5h) on headline;
  // www.a.com/old/ (1h) beats a.com/old (2h) on URL.
  assert.deepEqual(
    merged.map((s) => s.url),
    ['https://www.a.com/old/', 'https://b.com/other-url']
  )
})

test('mergeNews drops stale, future-dated, picture and reference posts, and applies the limit', () => {
  const merged = mergeNews(
    [
      [
        story('Too old', 'https://a.com/1', 24 * 7 + 1),
        story('From the future', 'https://a.com/2', -5),
        story('APOD: A nebula', 'https://a.com/3', 1),
        story('Approach Above Africa', 'https://www.nasa.gov/image-article/approach/', 1),
        story('Winglets', 'https://www.nasa.gov/aeronautics/aeronautics-stem/bga/winglets/', 1),
        story('Keep me', 'https://a.com/4', 2),
        story('And me', 'https://a.com/5', 3),
      ],
    ],
    { now: NOW, limit: 1 }
  )
  assert.deepEqual(merged.map((s) => s.title), ['Keep me'])
})

test('upcomingLaunches skips flown and past launches and flags countdown precision', () => {
  const launch = (name, h, status, precision) => ({
    name,
    net: hoursAgo(-h),
    status: { name: status },
    net_precision: { name: precision },
    launch_service_provider: { name: 'SpaceX' },
    pad: { location: { name: 'Cape Canaveral' } },
  })
  const launches = upcomingLaunches(
    [
      launch('Later', 48, 'Go for Launch', 'Day'),
      launch('Flown', 2, 'Success', 'Minute'),
      launch('Past', -1, 'Go for Launch', 'Minute'),
      launch('Next', 3, 'Go for Launch', 'Minute'),
    ],
    { now: NOW }
  )
  assert.deepEqual(launches.map((l) => [l.name, l.exact]), [['Next', true], ['Later', false]])
})

test('pictureFromApod builds the APOD page link and uses video thumbnails', () => {
  const image = pictureFromApod({ date: '2026-12-02', media_type: 'image', url: 'https://apod.nasa.gov/x.jpg', title: 'Abell 35' })
  assert.equal(image.link, 'https://apod.nasa.gov/apod/ap261202.html')
  assert.equal(image.image, 'https://apod.nasa.gov/x.jpg')

  const video = pictureFromApod({ date: '2026-12-02', media_type: 'video', url: 'https://youtube.com/embed/x', thumbnail_url: 'https://img.youtube.com/x.jpg' })
  assert.equal(video.image, 'https://img.youtube.com/x.jpg')

  assert.equal(pictureFromApod({ date: '2026-12-02', media_type: 'other' }), null)
})

test('pictureFromIotd requests a resized rendition of the first item', () => {
  const picture = pictureFromIotd([
    {
      title: 'Approach Above Africa',
      link: 'https://www.nasa.gov/image-detail/a/',
      pubDate: 'Wed, 02 Dec 2026 18:18 GMT',
      enclosure: { '@_url': 'https://www.nasa.gov/wp-content/uploads/a.jpg' },
    },
  ])
  assert.equal(picture.image, 'https://www.nasa.gov/wp-content/uploads/a.jpg?w=1400')
  assert.equal(picture.date, '2026-12-02')
})

test('timeAgo and countdown format compactly and never go negative', () => {
  assert.equal(timeAgo(hoursAgo(0), NOW), 'now')
  assert.equal(timeAgo(hoursAgo(0.5), NOW), '30m')
  assert.equal(timeAgo(hoursAgo(5), NOW), '5h')
  assert.equal(timeAgo(hoursAgo(50), NOW), '2d')

  assert.equal(countdown(hoursAgo(-(52 + 1 / 60)), NOW), 'T-2d 04:01:00')
  assert.equal(countdown(hoursAgo(-1), NOW), 'T-01:00:00')
  assert.equal(countdown(hoursAgo(1), NOW), 'T-00:00:00')
})

test('dayLabel and groupByDay group by local calendar day', () => {
  const now = new Date(2026, 11, 2, 12).getTime()
  const at = (day, hour) => new Date(2026, 11, day, hour).toISOString()
  assert.equal(dayLabel(at(2, 1), now), 'today')
  assert.equal(dayLabel(at(1, 23), now), 'yesterday')
  assert.equal(dayLabel(at(28 - 30, 9), now), 'nov 28')

  const groups = groupByDay(
    [{ publishedAt: at(2, 9) }, { publishedAt: at(2, 8) }, { publishedAt: at(1, 9) }],
    now
  )
  assert.deepEqual(groups.map((g) => [g.label, g.items.length]), [['today', 2], ['yesterday', 1]])
})

test('isFresh keeps stories up to a week old', () => {
  assert.equal(isFresh(story('Six days', 'https://a.com/6', 24 * 6), NOW), true)
  assert.equal(isFresh(story('Just over a week', 'https://a.com/7', 24 * 7 + 1), NOW), false)
})
