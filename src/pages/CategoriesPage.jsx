import { useState } from 'react'

import { ColorBends } from '../components/ColorBends'
import { Link } from '../components/Link'
import { categories } from '../lib/routes'

const TITLE_CLASS = 'font-mono text-3xl md:text-4xl leading-none tracking-tight select-none w-fit'

const BEND_COLORS = ['#FF0066', '#00FF88', '#0066FF']

export function CategoriesPage() {
  // Which entry is hovered or focused; the background leans in while set.
  const [active, setActive] = useState(null)
  const track = (key) => ({
    onPointerEnter: () => setActive(key),
    onPointerLeave: () => setActive(null),
    onFocus: () => setActive(key),
    onBlur: () => setActive(null),
  })

  return (
    <div className="relative min-h-dvh">
      <div className="fixed inset-0 bg-[#050914]" style={{ transform: 'translateZ(0)' }}>
        <ColorBends
          className="absolute inset-0"
          colors={BEND_COLORS}
          rotation={0}
          autoRotate={0}
          speed={0.2}
          scale={1}
          frequency={1}
          warpStrength={1}
          mouseInfluence={active ? 1.2 : 0.4}
          parallax={0.5}
          noise={0.1}
          transparent={true}
          intensity={active ? 0.5 : 0.3}
        />
      </div>

      <div className="relative z-10 min-h-dvh flex flex-col px-6 py-8 max-w-2xl mx-auto">
        <Link
          to="/"
          className="text-sm text-slate-400 hover:text-white font-mono block w-fit transition-colors"
        >
          ← escape
        </Link>

        <nav aria-label="categories" className="flex-1 flex flex-col justify-center gap-8 py-16">
          {Object.entries(categories).map(([key, { title }], i) => (
            <Link
              key={key}
              to={`/posts/${key}`}
              className="group block w-fit motion-safe:animate-rise"
              style={{ animationDelay: `${i * 80}ms` }}
              {...track(key)}
            >
              <span
                className={`${TITLE_CLASS} block text-white/80 transition duration-300 group-hover:text-white group-hover:translate-x-1.5 group-focus-visible:text-white`}
              >
                {title}
              </span>
            </Link>
          ))}

          <div
            className="w-fit cursor-default motion-safe:animate-rise"
            style={{ animationDelay: `${Object.keys(categories).length * 80}ms` }}
            {...track('unknown')}
          >
            <span className="sr-only">coming soon</span>
            <span aria-hidden="true" className={`${TITLE_CLASS} block text-slate-500`}>
              ???
            </span>
          </div>
        </nav>
      </div>
    </div>
  )
}
