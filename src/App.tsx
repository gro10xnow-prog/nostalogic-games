import { useState } from 'react'
import { ArrowUpRight, Coins, LogOut, Play } from 'lucide-react'
import { AuthModal } from './components/AuthModal'
import {
  BuntingStrip,
  FloralMark,
  HeroFloralBackdrop,
} from './components/FestivalMotifs'
import { GameCard } from './components/GameCard'
import { OneWalletSection } from './components/OneWalletSection'
import { StudioSection } from './components/StudioSection'
import { WaitlistModal } from './components/WaitlistModal'
import {
  GAMES_SLATE,
  GOLI_FIGHTER_URL,
  SUPER_LEAGUE_URL,
  type GameEntry,
} from './data/games'
import { useAuth } from './lib/useAuth'

export function App() {
  const { user, profile, balances, signOut } = useAuth()
  const [authOpen, setAuthOpen] = useState(false)
  const [waitlistGame, setWaitlistGame] = useState<GameEntry | null>(null)

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#FFF3DC] text-[#241E33]">
      <header className="sticky top-0 z-40 border-b-2 border-[#241E33] bg-[#FFF3DC]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1180px] items-center gap-4 px-5 py-3">
          <a
            href="#top"
            className="inline-flex min-w-0 items-center gap-2.5 text-[#241E33] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E93A7D]"
          >
            <FloralMark className="h-[34px] w-[34px] shrink-0" />
            <span className="flex flex-col leading-none">
              <span className="font-display text-[19px] font-extrabold tracking-[0.14em] text-[#241E33]">
                NOSTALOGIC
              </span>
              <span className="mt-[3px] font-display text-[11px] font-bold tracking-[0.42em] text-[#E93A7D]">
                GAMES
              </span>
            </span>
          </a>

          <nav
            aria-label="Primary"
            className="ml-auto flex items-center gap-4 sm:gap-6"
          >
            <a
              href="#the-games"
              className="hidden text-xs font-bold tracking-[0.14em] text-[#241E33] uppercase transition hover:text-[#E93A7D] md:inline"
            >
              The Games
            </a>
            <a
              href="#one-wallet"
              className="hidden text-xs font-bold tracking-[0.14em] text-[#241E33] uppercase transition hover:text-[#E93A7D] md:inline"
            >
              One Wallet
            </a>
            <a
              href="#the-studio"
              className="hidden text-xs font-bold tracking-[0.14em] text-[#241E33] uppercase transition hover:text-[#E93A7D] md:inline"
            >
              The Studio
            </a>

            {user ? (
              <div className="flex items-center gap-2">
                <a
                  href="#one-wallet"
                  className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#241E33] bg-white px-3 py-1.5 font-display text-xs font-bold text-[#0E7C7B] shadow-[2px_2px_0_#241E33] transition hover:-translate-y-0.5"
                >
                  <Coins className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="max-w-[140px] truncate sm:max-w-none">
                    {profile?.display_name ?? 'Player'} · {balances.total_credits}{' '}
                    Cr
                  </span>
                </a>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  aria-label="Sign out"
                  className="inline-flex cursor-pointer items-center justify-center rounded-full border-2 border-[#241E33] bg-white p-1.5 text-[#241E33] shadow-[2px_2px_0_#241E33] transition hover:bg-[#FFE3EE] hover:text-[#E93A7D]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="btn-festival btn-festival-pink px-4 py-2 text-[13px] uppercase"
              >
                <span aria-hidden="true">&#10142;</span>
                <span>Sign In</span>
              </button>
            )}
          </nav>
        </div>
      </header>

      <BuntingStrip />

      <main id="top">
        <section className="bg-alpana-dots relative overflow-hidden py-14 sm:py-16">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[14%] right-[6%] hidden w-[150px] opacity-50 sm:block"
          >
            <HeroFloralBackdrop />
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[6%] left-[3%] hidden w-[90px] opacity-40 sm:block"
          >
            <HeroFloralBackdrop />
          </div>

          <div className="relative mx-auto max-w-[1180px] px-5">
            <div className="max-w-[820px]">
              <span className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#E93A7D] bg-[#FFE3EE] px-3.5 py-1.5 text-xs font-bold tracking-[0.22em] text-[#E93A7D] uppercase">
                <span aria-hidden="true">&#10042;</span>
                <span>NOSTALOGIC / GAMES</span>
              </span>

              <h1 className="mt-5 mb-4 font-display text-[clamp(36px,6.2vw,68px)] font-extrabold leading-[1.02] tracking-[-0.01em] text-[#241E33] break-words">
                THE GAMES YOU{' '}
                <span className="text-[#E93A7D]">GREW UP</span> PLAYING.
              </h1>

              <p
                className="mb-7 text-[clamp(17px,2.4vw,22px)] font-medium text-[#241E33]/85"
                style={{ fontFamily: "'Hind Siliguri', sans-serif" }}
              >
                ছোটবেলার খেলা, এখন তোমার ফোনে।
              </p>

              <div className="flex flex-wrap gap-3.5">
                <a
                  href={SUPER_LEAGUE_URL}
                  target="_self"
                  className="btn-festival btn-festival-pink px-5 py-2.5 text-sm uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E93A7D]"
                >
                  <Play
                    className="h-3.5 w-3.5 shrink-0 fill-current"
                    aria-hidden="true"
                  />
                  <span>Play The Super League</span>
                  <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>

                <a
                  href={GOLI_FIGHTER_URL}
                  target="_self"
                  className="btn-festival btn-festival-teal px-5 py-2.5 text-sm uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E7C7B]"
                >
                  <Play
                    className="h-3.5 w-3.5 shrink-0 fill-current"
                    aria-hidden="true"
                  />
                  <span>Play Goli Fighter</span>
                  <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </section>

        <section
          id="the-games"
          aria-labelledby="the-games-heading"
          className="bg-alpana-dots py-11 sm:py-14"
        >
          <div className="mx-auto max-w-[1180px] px-5">
            <div className="mb-2.5 flex items-center gap-2 text-xs font-bold tracking-[0.24em] text-[#E93A7D] uppercase">
              <span aria-hidden="true">&#127942;</span>
              <span>Lineup</span>
            </div>
            <h2
              id="the-games-heading"
              className="font-display text-[clamp(28px,4vw,42px)] font-extrabold leading-[1.05] text-[#241E33]"
            >
              THE GAMES
            </h2>

            <div className="mt-7 grid grid-cols-1 gap-[22px] sm:grid-cols-2 lg:grid-cols-3">
              {GAMES_SLATE.map((game) => (
                <GameCard
                  key={game.id}
                  game={game}
                  onOpenWaitlist={setWaitlistGame}
                />
              ))}
            </div>
          </div>
        </section>

        <OneWalletSection onOpenAuth={() => setAuthOpen(true)} />
        <StudioSection />
      </main>

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
      {waitlistGame && (
        <WaitlistModal
          key={waitlistGame.id}
          game={waitlistGame}
          onClose={() => setWaitlistGame(null)}
        />
      )}

      <BuntingStrip />
      <footer className="border-t-2 border-[#241E33] bg-[#FFF3DC] py-7 text-center">
        <div className="mx-auto max-w-[1180px] px-5">
          <div className="flex items-center justify-center gap-2.5">
            <FloralMark className="h-7 w-7 shrink-0" petals={4} />
            <span className="font-display font-extrabold tracking-[0.14em] text-[#241E33] uppercase">
              NOSTALOGIC GAMES
            </span>
          </div>

          <p className="mt-3.5 text-[13px] text-[#241E33]/70">
            © 2026 Nostalogic Games · A GRO10X studio
          </p>
        </div>
      </footer>
    </div>
  )
}

export default App
