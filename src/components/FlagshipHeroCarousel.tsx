import { useEffect, useState } from 'react'
import { ArrowUpRight, Play } from 'lucide-react'
import type { GameEntry } from '../data/games'

interface FlagshipHeroCarouselProps {
  slides: readonly GameEntry[]
}

const SLIDE_DURATION_MS = 6500

export function FlagshipHeroCarousel({ slides }: FlagshipHeroCarouselProps) {
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (paused || slides.length <= 1) return
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced) return
    const id = window.setInterval(() => {
      setActive((prev) => (prev + 1) % slides.length)
    }, SLIDE_DURATION_MS)
    return () => window.clearInterval(id)
  }, [paused, slides.length])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (document.activeElement?.tagName || '').toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return
      if (e.key === 'ArrowRight') setActive((p) => (p + 1) % slides.length)
      else if (e.key === 'ArrowLeft')
        setActive((p) => (p - 1 + slides.length) % slides.length)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [slides.length])

  const current = slides[active] ?? slides[0]
  if (!current) return null
  const accent = current.accent ?? '#facc15'

  return (
    <section
      aria-label="Featured flagship games"
      className="relative w-full overflow-hidden border-b-2 border-[#241E33] bg-[#070412] text-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Full-bleed stage backdrop */}
      <img
        key={`bg-${current.id}`}
        src={current.heroBgUrl || current.imageUrl}
        alt=""
        aria-hidden="true"
        className="hero-fade-in absolute inset-0 h-full w-full object-cover opacity-58"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(95deg, rgba(7,4,18,0.94) 0%, rgba(7,4,18,0.72) 48%, rgba(7,4,18,0.22) 100%), linear-gradient(180deg, rgba(7,4,18,0.45) 0%, rgba(7,4,18,0.12) 45%, rgba(7,4,18,0.95) 100%)',
        }}
      />

      {/* Giant right-side transparent RGBA hero bust (Goli Fighter slide) */}
      {current.heroBustUrl ? (
        <img
          key={`bust-${current.id}`}
          src={current.heroBustUrl}
          alt=""
          aria-hidden="true"
          className="hero-bust-in pointer-events-none absolute right-[-4%] bottom-0 hidden h-[96%] max-w-[46%] object-contain object-bottom md:block"
          style={{ filter: `drop-shadow(0 0 38px ${accent}77)` }}
        />
      ) : null}

      <div className="relative z-10 mx-auto flex min-h-[430px] max-w-[1180px] flex-col justify-between px-5 pt-10 pb-6 sm:min-h-[470px] sm:pt-12 sm:pb-7">
        {/* Top copy block */}
        <div className="max-w-[650px]">
          <div className="inline-flex items-center gap-2.5">
            <span
              className="inline-block h-1 w-9"
              style={{ background: accent, transform: 'skewX(-18deg)' }}
              aria-hidden="true"
            />
            <span
              className="text-xs font-extrabold tracking-[0.2em] uppercase"
              style={{ color: accent }}
            >
              {current.status}
            </span>
          </div>

          <h1
            className="mt-3 font-display text-[clamp(34px,5.6vw,62px)] font-extrabold leading-[0.98] tracking-[-0.01em] uppercase"
            style={{
              textShadow: '0 6px 26px rgba(0,0,0,0.9)',
            }}
          >
            {current.shortLabel ?? current.title}
          </h1>

          {current.taglineBn ? (
            <p
              className="mt-2 text-[clamp(16px,2.2vw,20px)] font-semibold text-amber-200/95"
              style={{ fontFamily: "'Hind Siliguri', sans-serif" }}
            >
              {current.taglineBn}
            </p>
          ) : null}

          <p className="mt-3 max-w-[540px] text-sm leading-relaxed text-slate-200 sm:text-[15px]">
            {current.description}
          </p>

          {current.heroMeta ? (
            <p className="mt-3 font-mono text-[11px] font-bold tracking-[0.12em] text-slate-300 uppercase">
              {current.heroMeta}
            </p>
          ) : null}

          {/* Crest parade for Super League / Cricket slides */}
          {current.heroCrestUrls?.length ? (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {current.heroCrestUrls.map((url) => (
                <img
                  key={url}
                  src={url}
                  alt=""
                  aria-hidden="true"
                  className="h-8 w-8 object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] sm:h-9 sm:w-9"
                />
              ))}
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {current.playUrl ? (
              <a
                href={current.playUrl}
                target="_self"
                className="inline-flex items-center gap-2 rounded-lg border-2 border-[#FEF08A] px-6 py-3 font-display text-sm font-extrabold tracking-[0.08em] text-[#070412] uppercase shadow-[0_8px_28px_rgba(0,0,0,0.65)] transition hover:-translate-y-0.5 hover:scale-[1.02]"
                style={{
                  background: `linear-gradient(90deg, ${accent}, #facc15)`,
                  transform: 'skewX(-8deg)',
                }}
              >
                <span className="inline-flex items-center gap-2" style={{ transform: 'skewX(8deg)' }}>
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>Play {current.shortLabel ?? 'Now'}</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </a>
            ) : null}

            <a
              href="#the-games"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-4 py-3 font-display text-xs font-bold tracking-[0.12em] text-white uppercase backdrop-blur-sm transition hover:bg-white/20"
              style={{ transform: 'skewX(-8deg)' }}
            >
              <span style={{ transform: 'skewX(8deg)' }}>Browse All 14 Games ↓</span>
            </a>
          </div>
        </div>

        {/* Bottom 3-card flagship switcher strip */}
        <div
          className="mt-8 grid grid-cols-1 gap-2.5 sm:grid-cols-3"
          role="tablist"
          aria-label="Flagship showcase selector"
        >
          {slides.map((slide, idx) => {
            const isSel = idx === active
            const sAccent = slide.accent ?? '#facc15'
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={isSel}
                onClick={() => setActive(idx)}
                className={`group relative flex cursor-pointer items-center gap-3 overflow-hidden rounded-lg border-2 px-3.5 py-2.5 text-left transition ${
                  isSel
                    ? 'bg-[#0e0b1f]/92 shadow-[0_6px_24px_rgba(0,0,0,0.7)]'
                    : 'border-white/15 bg-[#070412]/70 opacity-75 hover:opacity-100'
                }`}
                style={{
                  borderColor: isSel ? sAccent : undefined,
                  transform: 'skewX(-6deg)',
                }}
              >
                <img
                  src={slide.heroBgUrl || slide.imageUrl}
                  alt=""
                  aria-hidden="true"
                  className="h-10 w-14 shrink-0 rounded object-cover"
                  style={{ transform: 'skewX(6deg)' }}
                />
                <div className="min-w-0 flex-1" style={{ transform: 'skewX(6deg)' }}>
                  <div
                    className="truncate text-[10px] font-extrabold tracking-[0.14em] uppercase"
                    style={{ color: isSel ? sAccent : '#94a3b8' }}
                  >
                    {slide.indexLabel} · {slide.status}
                  </div>
                  <div className="truncate font-display text-sm font-extrabold text-white">
                    {slide.shortLabel ?? slide.title}
                  </div>
                </div>
                {isSel ? (
                  <span
                    aria-hidden="true"
                    className="absolute right-0 bottom-0 left-0 h-[3px]"
                    style={{ background: sAccent }}
                  />
                ) : null}
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
