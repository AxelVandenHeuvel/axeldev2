import { useEffect, useState } from 'react'

import { Link } from '../components/Link'
import { loadSpaceFeed } from '../lib/loadSpaceFeed'
import { countdown, dayLabel, groupByDay, isFresh, timeAgo } from '../lib/spaceFeed'

/**
 * /posts/space: an auto-updating digest of space news. The feed is built at
 * deploy time by scripts/build-space-feed.mjs and rebuilt on a schedule; this
 * page only renders public/space-feed.json.
 */

const EXTERNAL = { target: '_blank', rel: 'noopener noreferrer' }

/** Re-renders every `ms` so countdowns and "3h ago" stay current. */
function useNow(ms) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}

function updatedLabel(iso, now) {
  const ago = timeAgo(iso, now)
  return ago === 'now' ? 'updated just now' : `updated ${ago} ago`
}

function SectionLabel({ children }) {
  return <h2 className="text-xs text-slate-500 mb-3">{children}</h2>
}

function Picture({ picture }) {
  const [state, setState] = useState('loading')
  if (state === 'error') return null

  return (
    <figure className="mb-14">
      <a href={picture.link} {...EXTERNAL} className="block bg-white/[0.03] rounded-sm overflow-hidden">
        <img
          src={picture.image}
          alt={picture.title}
          referrerPolicy="no-referrer"
          onLoad={() => setState('loaded')}
          onError={() => setState('error')}
          className={`w-full h-auto max-h-[70vh] object-contain transition-opacity duration-500 ${state === 'loaded' ? 'opacity-100' : 'opacity-0 min-h-64'}`}
        />
      </a>
      <figcaption className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <a href={picture.link} {...EXTERNAL} className="text-sm text-white hover:text-slate-300 transition-colors">
          {picture.title}
        </a>
        <span className="text-xs text-slate-500">{picture.source}</span>
      </figcaption>
    </figure>
  )
}

function Launches({ launches, now }) {
  return (
    <section className="mb-14">
      <SectionLabel>next launches</SectionLabel>
      {launches.map((launch, i) => {
        const [vehicle, mission] = launch.name.split(' | ')
        return (
          <div key={`${launch.name}-${launch.net}`}>
            {i > 0 && <div className="border-t border-white/10" />}
            <div className="py-3 flex items-baseline justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm text-white">{mission ?? vehicle}</p>
                <p className="text-xs text-slate-500 mt-1">
                  {[mission ? vehicle : null, launch.provider, launch.location].filter(Boolean).join(' · ')}
                </p>
              </div>
              <span className="text-xs text-slate-300 tabular-nums shrink-0">
                {launch.exact ? countdown(launch.net, now) : `net ${dayLabel(launch.net, now)}`}
              </span>
            </div>
          </div>
        )
      })}
    </section>
  )
}

function News({ news, now }) {
  return (
    <section>
      {groupByDay(news, now).map((group) => (
        <div key={group.label} className="mb-10">
          <SectionLabel>{group.label}</SectionLabel>
          {group.items.map((item, i) => (
            <div key={item.url}>
              {i > 0 && <div className="border-t border-white/10" />}
              <a
                href={item.url}
                {...EXTERNAL}
                className="py-3 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4 text-white hover:text-slate-300 transition-colors"
              >
                <span className="text-sm">{item.title}</span>
                <span className="text-xs text-slate-500 shrink-0">
                  {item.source} · {timeAgo(item.publishedAt, now)}
                </span>
              </a>
            </div>
          ))}
        </div>
      ))}
    </section>
  )
}

export function SpacePage() {
  const [feed, setFeed] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    loadSpaceFeed()
      .then((data) => !cancelled && setFeed(data))
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
    }
  }, [])

  // Tick every second only while a countdown is on screen.
  const ticking = feed?.launches?.some((l) => l.exact)
  const now = useNow(ticking ? 1000 : 60000)
  const news = feed?.news?.filter((item) => isFresh(item, now)) ?? []

  return (
    <div className="min-h-dvh bg-[#050914] font-mono">
      <div className="px-6 py-8 max-w-2xl mx-auto">
        <Link
          to="/posts"
          className="text-sm text-slate-400 hover:text-white block w-fit transition-colors mb-4"
        >
          ← back
        </Link>
        <h1 className="text-white text-2xl font-medium">space</h1>
        <p className="text-xs text-slate-500 mt-2 mb-10 min-h-4">
          {feed && updatedLabel(feed.generatedAt, now)}
          {failed && "couldn't load the feed. try again later."}
        </p>

        {feed && (
          <div className="motion-safe:animate-fade-in">
            {feed.picture && <Picture picture={feed.picture} />}
            {feed.launches?.length > 0 && <Launches launches={feed.launches} now={now} />}
            {news.length > 0 && <News news={news} now={now} />}
          </div>
        )}
      </div>
    </div>
  )
}
