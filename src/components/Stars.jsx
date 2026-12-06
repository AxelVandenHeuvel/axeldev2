import { layoutStars } from '../lib/starField'

/**
 * The home page's dark-mode sky: kaomoji sparkles scattered behind
 * everything, each twinkling on its own clock. Layout: src/lib/starField.js.
 */
const STARS = layoutStars()

export function Stars({ visible }) {
  return (
    <div
      aria-hidden="true"
      className={`absolute inset-0 -z-10 overflow-hidden pointer-events-none select-none font-mono text-slate-50 transition-opacity duration-700 ${visible ? 'opacity-100' : 'opacity-0'}`}
    >
      {STARS.map((star) => (
        <span
          key={star.id}
          className="absolute whitespace-nowrap leading-none"
          style={{
            left: `${star.left}%`,
            top: `${star.top}%`,
            fontSize: `${star.size}px`,
            opacity: star.brightness,
          }}
        >
          <span
            className="block motion-safe:animate-twinkle"
            style={{
              animationDuration: `${star.duration}s`,
              animationDelay: `${star.delay}s`,
              animationPlayState: visible ? 'running' : 'paused',
            }}
          >
            {star.glyph}
          </span>
        </span>
      ))}
    </div>
  )
}
