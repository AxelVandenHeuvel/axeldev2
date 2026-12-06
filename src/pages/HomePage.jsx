import { useEffect } from 'react'

import { AsciiBlackHole } from '../components/AsciiBlackHole'
import { Link } from '../components/Link'
import { Stars } from '../components/Stars'
import { CREAM, NIGHT, setHomeDark, useHomeDark } from '../lib/homeTheme'
import { navigate } from '../lib/router'
import { panels } from '../lib/routes'
import { categoriesPage } from '../lib/pageLoaders'

const RESUME_URL = '/resume/Axel_VandenHeuvel_2027.pdf'

const panelContent = {
  about: {
    content: `Education\n\nUniversity of Colorado Boulder\nB.S. Computer Science, 3.66 GPA`,
  },
  resume: {
    document: RESUME_URL,
  },
  contact: {
    links: [
      { label: 'Email', value: 'axelvandenhe[at]gmail.com', href: 'mailto:axelvandenhe@gmail.com' },
      { label: 'GitHub', value: 'AxelVandenHeuvel', href: 'https://github.com/AxelVandenHeuvel' },
      { label: 'LinkedIn', value: 'Axel VandenHeuvel', href: 'https://www.linkedin.com/in/axel-vandenheuvel/' },
    ],
  },
}

const HOME_COLORS = {
  light: {
    '--home-bg': CREAM,
    '--home-ink': '#262626',
    '--home-hole': '#262626',
    '--home-glow': '#f97316',
    '--home-panel': CREAM,
    '--home-panel-edge': '#262626',
    '--home-body': '#525252',
    '--home-muted': '#a3a3a3',
    '--home-rule': '#d4d4d4',
    '--home-backdrop': 'rgba(0, 0, 0, 0.1)',
  },
  dark: {
    '--home-bg': NIGHT,
    '--home-ink': '#f8fafc',
    '--home-hole': '#f8fafc',
    '--home-glow': '#3b82f6',
    '--home-panel': '#0b1120',
    '--home-panel-edge': 'rgba(248, 250, 252, 0.6)',
    '--home-body': '#cbd5e1',
    '--home-muted': '#64748b',
    '--home-rule': 'rgba(248, 250, 252, 0.12)',
    '--home-backdrop': 'rgba(0, 0, 0, 0.5)',
  },
}

// FIGlet "Slant". Regenerate with: npx figlet -f Slant "AXEL"
const FIRST_NAME = [
  '    ___   _  __ ________',
  '   /   | | |/ // ____/ /',
  '  / /| | |   // __/ / /',
  ' / ___ |/   |/ /___/ /___',
  '/_/  |_/_/|_/_____/_____/',
]

const LAST_NAME = [
  ' _    _____    _   ______  _______   ____  __________  ___    __________',
  '| |  / /   |  / | / / __ \\/ ____/ | / / / / / ____/ / / / |  / / ____/ /',
  '| | / / /| | /  |/ / / / / __/ /  |/ / /_/ / __/ / / / /| | / / __/ / /',
  '| |/ / ___ |/ /|  / /_/ / /___/ /|  / __  / /___/ /_/ / | |/ / /___/ /___',
  '|___/_/  |_/_/ |_/_____/_____/_/ |_/_/ /_/_____/\\____/  |___/_____/_____/',
]

/**
 * Sized from the viewport so the 73-column last name always fits inside the
 * 1.5rem gutters (a monospace cell is ~0.6em, so 73 columns is ~44em), capped
 * at 15px on wide screens. Both names share the size so they read as a pair.
 */
const NAME_FONT_SIZE = 'clamp(6px, calc((100vw - 3rem) / 44), 15px)'

function NameArt({ lines }) {
  return (
    <pre
      aria-hidden="true"
      className="text-[color:var(--home-ink)] transition-colors duration-500 leading-tight font-mono select-none mx-auto w-fit"
      style={{ fontSize: NAME_FONT_SIZE }}
    >
      {lines.join('\n')}
    </pre>
  )
}

/**
 * The hidden dark mode switch: a faint moon (or sun) in the top corner,
 * small on screen but with a full-size tap target.
 */
function DarkModeToggle({ dark }) {
  return (
    <button
      type="button"
      onClick={() => setHomeDark(!dark)}
      aria-pressed={dark}
      aria-label="dark mode"
      title={dark ? 'lights on' : 'lights off'}
      className="absolute top-1 right-1 md:top-3 md:right-3 z-20 grid place-items-center h-11 w-11 rounded-sm font-mono text-sm text-[color:var(--home-muted)] opacity-40 hover:opacity-100 focus-visible:opacity-100 outline-none focus-visible:ring-1 focus-visible:ring-[color:var(--home-ink)] transition-[opacity,color] duration-300 select-none"
    >
      {dark ? '☼\uFE0E' : '☾\uFE0E'}
    </button>
  )
}

export function HomePage({ panel }) {
  const dark = useHomeDark()
  const active = panel ? panelContent[panel] : null
  const close = () => navigate('/')

  useEffect(() => {
    if (!panel) return
    const onKey = (e) => e.key === 'Escape' && navigate('/')
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [panel])

  useEffect(() => {
    const preload = () => categoriesPage.preload().catch(() => {})
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(preload, { timeout: 1200 })
      return () => window.cancelIdleCallback(id)
    }
    const id = window.setTimeout(preload, 400)
    return () => window.clearTimeout(id)
  }, [])

  const enterPosts = () => {
    categoriesPage.preload()
      .then(() => navigate('/posts'))
      .catch(() => navigate('/posts'))
  }

  return (
    <main
      style={HOME_COLORS[dark ? 'dark' : 'light']}
      className="isolate h-dvh bg-[color:var(--home-bg)] text-[color:var(--home-ink)] transition-colors duration-500 flex flex-col justify-between px-6 pt-20 pb-8 md:py-8 overflow-hidden relative">
      <nav className="absolute left-1/2 -translate-x-1/2 top-4 flex flex-row gap-6 md:left-8 md:translate-x-0 md:top-1/2 md:-translate-y-1/2 md:flex-col md:items-start md:gap-4 items-center font-mono text-sm z-20">
        {panels.map((link) => (
          <Link
            key={link}
            to={panel === link ? '/' : `/${link}`}
            aria-current={panel === link ? 'page' : undefined}
            className="text-left hover:underline"
          >
            {link}
          </Link>
        ))}
      </nav>

      {active && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4 md:p-16">
          <div className="absolute inset-0 bg-[color:var(--home-backdrop)]" onClick={close} />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="panel-title"
            className={`relative bg-[color:var(--home-panel)] shadow-lg w-full ${active.document ? 'max-w-5xl h-[85vh]' : 'max-w-2xl max-h-[70vh]'} overflow-y-auto p-8 font-mono rounded-sm`}
          >
            <div className="absolute inset-2 md:inset-3 border border-[color:var(--home-panel-edge)] rounded-sm pointer-events-none" />
            <button
              onClick={close}
              aria-label="close"
              className="absolute top-5 right-6 md:top-6 md:right-7 leading-none text-[color:var(--home-muted)] hover:text-[color:var(--home-ink)] text-lg z-10"
            >
              x
            </button>
            <div className="relative px-4 py-2">
              <h2 id="panel-title" className="text-[color:var(--home-ink)] text-lg font-medium mb-4">{panel}</h2>
              {active.content && (
                <p className="text-[color:var(--home-body)] text-sm whitespace-pre-line">{active.content}</p>
              )}
              {active.links && (
                <div className="space-y-4">
                  {active.links.map((link) => (
                    <a
                      key={link.label}
                      href={link.href}
                      target={link.href.startsWith('http') ? '_blank' : undefined}
                      rel={link.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                      className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4 py-3 border-b border-[color:var(--home-rule)] text-[color:var(--home-body)] hover:text-[color:var(--home-ink)] transition-colors"
                    >
                      <span className="text-sm text-[color:var(--home-muted)]">{link.label}</span>
                      <span className="hover:underline break-words sm:text-right">{link.value}</span>
                    </a>
                  ))}
                </div>
              )}
              {active.document && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                    <a
                      href={active.document}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:underline"
                    >
                      open in new tab
                    </a>
                    <a href={active.document} download className="text-[color:var(--home-muted)] hover:text-[color:var(--home-ink)] hover:underline">
                      download pdf
                    </a>
                  </div>
                  <iframe
                    src={`${active.document}#view=FitH&navpanes=0`}
                    title="Axel VandenHeuvel resume"
                    className="w-full h-[calc(85vh-9rem)] min-h-96 border border-[color:var(--home-rule)] bg-white"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <Stars visible={dark} />
      <DarkModeToggle dark={dark} />

      <h1 className="sr-only">Axel VandenHeuvel</h1>
      <NameArt lines={FIRST_NAME} />

      <AsciiBlackHole onEnter={enterPosts} onIntent={categoriesPage.preload} />

      <NameArt lines={LAST_NAME} />
    </main>
  )
}
