import { ArrowUpRight, Mail, Play } from 'lucide-react'
import type { GameEntry, GameStatusTone } from '../data/games'
import { NotifyForm } from './NotifyForm'

interface GameCardProps {
  game: GameEntry
  onOpenWaitlist?: (game: GameEntry) => void
}

const STATUS_BADGE_STYLES: Record<GameStatusTone, string> = {
  live: 'border-[#2FA84F] bg-[#E7F6EC] text-[#2FA84F]',
  certified: 'border-[#6C2BD9] bg-[#F0E9FD] text-[#6C2BD9]',
  production: 'border-[#241E33]/40 bg-[#FFF3DC] text-[#241E33]',
  soon: 'border-[#F5B301] bg-[#FDF3D3] text-[#241E33]',
}

const STATUS_DOT_STYLES: Record<GameStatusTone, string> = {
  live: 'bg-[#2FA84F]',
  certified: 'bg-[#6C2BD9]',
  production: 'bg-[#241E33]',
  soon: 'bg-[#F5B301]',
}

const PLAY_BUTTON_STYLES: Record<string, string> = {
  '01': 'bg-[#2FA84F] text-white',
  '02': 'bg-[#6C2BD9] text-white',
  '03': 'bg-[#FF9F1C] text-[#241E33]',
  '04': 'bg-[#0E7C7B] text-white',
  '05': 'bg-[#E93A7D] text-white',
  '06': 'bg-[#F5B301] text-[#241E33]',
  '07': 'bg-[#241E33] text-white',
  '08': 'bg-[#2FA84F] text-white',
  '09': 'bg-[#6C2BD9] text-white',
  '10': 'bg-[#0E7C7B] text-white',
  '11': 'bg-[#E93A7D] text-white',
  '12': 'bg-[#2FA84F] text-white',
  '13': 'bg-[#FF9F1C] text-[#241E33]',
  '14': 'bg-[#F5B301] text-[#241E33]',
}

export function GameCard({ game, onOpenWaitlist }: GameCardProps) {
  const playBtnStyle =
    PLAY_BUTTON_STYLES[game.indexLabel] ?? 'bg-[#2FA84F] text-white'

  return (
    <article className="festival-card group flex min-w-0 flex-col overflow-hidden transition duration-200 hover:-translate-y-1">
      <div className="festival-art-strip relative aspect-[16/10] w-full overflow-hidden bg-[#070412]">
        {game.imageUrl ? (
          <img
            src={game.imageUrl}
            alt={game.title}
            loading="lazy"
            decoding="async"
            className="block h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]"
          />
        ) : (
          <div
            className="flex h-full w-full flex-col items-center justify-center px-4 text-center text-[#FFF3DC]"
            style={{
              background:
                'radial-gradient(circle at 50% 25%, #2b1055 0%, #0b0618 78%)',
            }}
          >
            <span className="rounded-full border border-[#FACC15] bg-[#FACC15]/15 px-3 py-1 font-display text-[11px] font-bold tracking-[0.18em] text-[#FACC15] uppercase">
              {game.indexLabel} · DHAKA STREET ARCADE
            </span>
            <span className="mt-2 font-display text-2xl font-extrabold italic tracking-tight">
              {game.title}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2.5 p-[18px] pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-display text-[13px] font-bold text-[#241E33]/50">
            {game.indexLabel}
          </span>
          <span
            className={`inline-flex max-w-full items-center gap-1.5 rounded-full border-[1.5px] px-2.5 py-1 text-[11px] font-bold tracking-[0.08em] uppercase ${STATUS_BADGE_STYLES[game.statusTone]}`}
          >
            <span
              aria-hidden="true"
              className={`h-[7px] w-[7px] shrink-0 rounded-full ${STATUS_DOT_STYLES[game.statusTone]}`}
            />
            <span className="break-words">{game.status}</span>
          </span>
        </div>

        <h3 className="font-display text-[21px] font-extrabold leading-[1.15] text-[#241E33] break-words">
          {game.title}
        </h3>

        <p className="flex-1 text-sm leading-[1.55] text-[#241E33]/80">
          {game.description}
        </p>

        {game.playUrl ? (
          <a
            href={game.playUrl}
            target={game.launchTarget ?? '_blank'}
            rel={
              game.launchTarget === '_self' ? undefined : 'noopener noreferrer'
            }
            className={`festival-play-btn mt-1 uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#241E33] ${playBtnStyle}`}
          >
            <Play
              className="h-3.5 w-3.5 shrink-0 fill-current"
              aria-hidden="true"
            />
            <span>Play</span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </a>
        ) : null}

        {game.waitlistModalGameId ? (
          <button
            type="button"
            onClick={() => onOpenWaitlist?.(game)}
            className={`festival-play-btn mt-1 w-full cursor-pointer uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#241E33] ${playBtnStyle}`}
          >
            <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Join Waitlist</span>
          </button>
        ) : null}

        {game.waitlistGameId ? (
          <NotifyForm gameId={game.waitlistGameId} gameTitle={game.title} />
        ) : null}
      </div>
    </article>
  )
}
