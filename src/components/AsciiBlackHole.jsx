import { useEffect, useRef, useState } from 'react'

const FRAME_MS = 100
/** Cursor distance (px) from the center within which the hole reacts. */
const REACH = 250
/**
 * ~200 kB of ASCII, so it is a static file rather than an import: index.html
 * preloads it in parallel with the JS bundle, and it stays out of that bundle.
 */
const FRAMES_URL = '/blackhole-frames.json'

let framesPromise
function loadFrames() {
  framesPromise ??= fetch(FRAMES_URL).then((res) => {
    if (!res.ok) throw new Error(`${FRAMES_URL}: ${res.status}`)
    return res.json()
  })
  return framesPromise
}

export function AsciiBlackHole({ onEnter, onIntent }) {
  const [frames, setFrames] = useState(null)
  const [frameIndex, setFrameIndex] = useState(0)
  const [glow, setGlow] = useState(0)
  const containerRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    loadFrames()
      .then((data) => !cancelled && setFrames(data))
      // The glow and click target still work; only the ASCII art is missing.
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!frames) return
    const interval = setInterval(() => {
      setFrameIndex((prev) => (prev + 1) % frames.length)
    }, FRAME_MS)
    return () => clearInterval(interval)
  }, [frames])

  const distanceFromCenter = (e) => {
    const rect = containerRef.current.getBoundingClientRect()
    return Math.hypot(e.clientX - (rect.left + rect.width / 2), e.clientY - (rect.top + rect.height / 2))
  }

  return (
    <div
      ref={containerRef}
      className="flex-1 flex items-center justify-center overflow-hidden min-h-0 pt-4 relative outline-none focus-visible:ring-1 focus-visible:ring-[color:var(--home-ink)] rounded-sm"
      onMouseMove={(e) => setGlow(Math.max(0, 1 - distanceFromCenter(e) / REACH))}
      onMouseEnter={onIntent}
      onFocus={onIntent}
      onTouchStart={onIntent}
      onMouseLeave={() => setGlow(0)}
      onClick={(e) => distanceFromCenter(e) <= REACH && onEnter()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onEnter()
        }
      }}
      role="link"
      tabIndex={0}
      aria-label="enter posts"
      style={{ cursor: glow > 0 ? 'pointer' : 'default' }}
    >
      {/* Opacity tracks the cursor instantly; only the theme color fades. */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl pointer-events-none bg-[color:var(--home-glow)] transition-[background-color] duration-500"
        style={{
          width: `${140 + glow * 60}px`,
          height: `${140 + glow * 60}px`,
          opacity: 0.4 + glow * 0.4,
        }}
      />
      {frames && (
        <pre className="text-[color:var(--home-hole)] transition-colors duration-500 text-[3.5px] sm:text-[4.5px] md:text-[6px] leading-[1] font-mono select-none w-fit relative motion-safe:animate-fade-in">
          {frames[frameIndex].join('\n')}
        </pre>
      )}
    </div>
  )
}
