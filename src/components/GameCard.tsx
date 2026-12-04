import { ArrowUpRight, Play } from 'lucide-react'
import type { GameEntry, GameStatusTone } from '../data/games'
import { NotifyForm } from './NotifyForm'

interface GameCardProps {
  game: GameEntry
}

const STATUS_BADGE_STYLES: Record<GameStatusTone, string> = {
  live: 'border-[#00DF89]/50 bg-[#00DF89]/12 text-[#00DF89]',
  certified: 'border-[#00F0FF]/50 bg-[#00F0FF]/12 text-[#00F0FF]',
  production: 'border-white/25 bg-white/8 text-white/85',
  soon: 'border-[#00F0FF]/30 bg-[#00F0FF]/8 text-[#00F0FF]/90',
}

const STATUS_DOT_STYLES: Record<GameStatusTone, string> = {
  live: 'bg-[#00DF89]',
  certified: 'bg-[#00F0FF]',
  production: 'bg-white/70',
  soon: 'bg-[#00F0FF]/70',
}

export function GameCard({ game }: GameCardProps) {
  return (
    <article className="group relative flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/12 bg-[#0B111C]/90 p-5 transition hover:border-[#00DF89]/45 sm:p-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#00DF89]/40 to-transparent opacity-0 transition group-hover:opacity-100"
      />

      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-display text-xs font-semibold tracking-widest text-white/45">
            {game.indexLabel}
          </span>
          <span
            className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 font-display text-[11px] font-semibold tracking-wider uppercase ${STATUS_BADGE_STYLES[game.statusTone]}`}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_DOT_STYLES[game.statusTone]}`}
            />
            <span className="break-words">{game.status}</span>
          </span>
        </div>

        {game.imageUrl ? (
          <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-[#070B12]">
            <img
              src={game.imageUrl}
              alt={game.title}
              loading="lazy"
              className="aspect-[16/9] w-full object-cover transition duration-300 group-hover:scale-[1.03]"
            />
          </div>
        ) : null}

        <h3 className="mt-4 font-display text-xl font-bold tracking-tight text-white break-words sm:text-2xl">
          {game.title}
        </h3>

        <p className="mt-2.5 text-sm leading-relaxed text-white/75 sm:text-[15px]">
          {game.description}
        </p>
      </div>

      {game.playUrl ? (
        <div className="mt-6">
          <a
            href={game.playUrl}
            target={game.launchTarget ?? '_blank'}
            rel={game.launchTarget === '_self' ? undefined : 'noopener noreferrer'}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#00DF89] px-4 py-2.5 font-display text-xs font-bold tracking-wider text-[#070B12] uppercase transition hover:bg-[#00F0FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00DF89] sm:w-auto"
          >
            <Play className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true" />
            <span>Play</span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </a>
        </div>
      ) : null}

      {game.waitlistGameId ? (
        <NotifyForm gameId={game.waitlistGameId} gameTitle={game.title} />
      ) : null}
    </article>
  )
}
