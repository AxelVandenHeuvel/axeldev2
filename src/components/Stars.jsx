/**
 * The home page's dark-mode sky: little kaomoji sparkles scattered behind
 * everything, each twinkling on its own clock. Positions come from a fixed
 * seed, so the sky is the same on every visit and every render.
 */

const GLYPHS = [
  '｡･:*˚:✧｡',
  '.･｡.･✭･.',
  '⋆｡°✩',
  '｡･✧',
  '✧˖°',
  '˚✧',
  '✧',
  '✦',
  '⋆',
  '✩',
  '˚',
  '｡',
  '･',
  '*',
  '°',
  '⁺',
]

const COUNT = 44

/**
 * Rough boxes (in % of the page) around the nav (top on phones, left on
 * desktop), the names and the black hole, kept clear so a sparkle never sits
 * on top of them.
 */
const CLEAR = [
  { left: 25, right: 75, top: 0, bottom: 7 },
  { left: 0, right: 15, top: 40, bottom: 60 },
  { left: 28, right: 72, top: 6, bottom: 22 },
  { left: 18, right: 82, top: 34, bottom: 70 },
  { left: 2, right: 98, top: 84, bottom: 100 },
]

const isClear = (x, y) => !CLEAR.some((box) => x > box.left && x < box.right && y > box.top && y < box.bottom)

/** mulberry32: a tiny seeded PRNG, so the layout never changes. */
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const STARS = (() => {
  const random = seeded(2026)
  return Array.from({ length: COUNT }, (_, i) => {
    // Long strings are rarer than single sparkles, so the sky stays airy.
    const long = random() < 0.2
    const glyph = long ? GLYPHS[Math.floor(random() * 5)] : GLYPHS[5 + Math.floor(random() * (GLYPHS.length - 5))]
    // A string runs right from its anchor, up to ~25% of a phone's width.
    const reach = long ? 25 : 2
    let left, top
    do {
      left = 2 + random() * (94 - reach)
      top = 2 + random() * 94
    } while (!isClear(left, top) || !isClear(left + reach, top))
    return {
      id: i,
      glyph,
      left,
      top,
      size: 9 + random() * 7,
      brightness: 0.45 + random() * 0.55,
      warm: random() < 0.12,
      duration: 2.5 + random() * 4,
      delay: -random() * 6,
    }
  })
})()

export function Stars({ visible }) {
  return (
    <div
      aria-hidden="true"
      className={`absolute inset-0 -z-10 overflow-hidden pointer-events-none select-none font-mono transition-opacity duration-700 ${visible ? 'opacity-100' : 'opacity-0'}`}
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
            color: star.warm ? '#fdba74' : '#f8fafc',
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
