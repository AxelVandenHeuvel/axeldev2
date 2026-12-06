/**
 * Layout for the home page's dark-mode sky (src/components/Stars.jsx): little
 * kaomoji sparkles, never more than three symbols side by side. Positions come
 * from a fixed seed, so the sky is the same on every visit and every render.
 */

/** Small groups, at most three symbols each. */
const GROUPS = ['⋆｡°', '｡･✧', '✧˖°', '˚✧', '✧･', '°✩']
const SINGLES = ['✧', '✦', '⋆', '✩', '˚', '｡', '･', '*', '°', '⁺']

export const MAX_RUN = 3

/** Every symbol, for tests: a group may never exceed MAX_RUN of them. */
export const GLYPHS = [...GROUPS, ...SINGLES]

const COUNT = 44

/** Rough width of a symbol, as % of a phone-wide page. */
const SYMBOL_WIDTH = 3.5

/**
 * Minimum gap (in % of the page) between any two sparkles, so neighbours
 * never run together into a longer row.
 */
export const MIN_GAP = 6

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

/** Distance between two sparkles, measured from the nearer ends of their rows. */
export function gapBetween(a, b) {
  const dx = Math.max(0, a.left - (b.left + b.width), b.left - (a.left + a.width))
  return Math.hypot(dx, a.top - b.top)
}

export function symbolCount(glyph) {
  return [...glyph].length
}

export function layoutStars(seed = 2026, count = COUNT) {
  const random = seeded(seed)
  const stars = []
  for (let i = 0; i < count; i++) {
    // Groups are rarer than single sparkles, so the sky stays airy.
    const pool = random() < 0.25 ? GROUPS : SINGLES
    const glyph = pool[Math.floor(random() * pool.length)]
    const width = symbolCount(glyph) * SYMBOL_WIDTH

    // Rejection sampling; a sparkle with no room left is simply skipped.
    for (let attempt = 0; attempt < 200; attempt++) {
      const candidate = { glyph, width, left: 2 + random() * (94 - width), top: 2 + random() * 94 }
      const fits =
        isClear(candidate.left, candidate.top) &&
        isClear(candidate.left + width, candidate.top) &&
        stars.every((star) => gapBetween(star, candidate) >= MIN_GAP)
      if (fits) {
        stars.push({
          ...candidate,
          id: i,
          size: 9 + random() * 7,
          brightness: 0.45 + random() * 0.55,
          duration: 2.5 + random() * 4,
          delay: -random() * 6,
        })
        break
      }
    }
  }
  return stars
}
