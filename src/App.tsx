import { useState } from 'react'
import { ArrowUpRight, Coins, Gamepad2, LogIn, LogOut, Play } from 'lucide-react'
import { AuthModal } from './components/AuthModal'
import { GameCard } from './components/GameCard'
import { OneWalletSection } from './components/OneWalletSection'
import { PrismMark, PrismXBackdrop } from './components/PrismMark'
import { StudioSection } from './components/StudioSection'
import {
  GAMES_SLATE,
  GOLI_FIGHTER_URL,
  SUPER_LEAGUE_URL,
} from './data/games'
import { useAuth } from './lib/useAuth'

export function App() {
  const { user, profile, balances, signOut } = useAuth()
  const [authOpen, setAuthOpen] = useState(false)

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#070B12] text-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#070B12]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <a
            href="#top"
            className="inline-flex min-w-0 items-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#00DF89]"
          >
            <PrismMark className="h-9 w-9 shrink-0" />
            <div className="flex flex-col leading-none">
              <span className="font-display text-sm font-bold tracking-[0.18em] text-white sm:text-base">
                NOSTALOGIC
              </span>
              <span className="mt-0.5 font-display text-[11px] font-semibold tracking-[0.28em] text-[#00DF89]">
                GAMES
              </span>
            </div>
          </a>

          <div className="flex items-center gap-4">
            <nav
              aria-label="Primary"
              className="hidden items-center gap-6 font-display text-xs font-semibold tracking-wider text-white/75 uppercase sm:flex"
            >
              <a href="#the-games" className="transition hover:text-[#00DF89]">
                The Games
              </a>
              <a href="#one-wallet" className="transition hover:text-[#00DF89]">
                One Wallet
              </a>
              <a href="#the-studio" className="transition hover:text-[#00DF89]">
                The Studio
              </a>
            </nav>

            {user ? (
              <div className="flex items-center gap-2">
                <a
                  href="#one-wallet"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#00DF89]/40 bg-[#00DF89]/10 px-2.5 py-1.5 font-display text-xs font-semibold text-[#00DF89] transition hover:bg-[#00DF89]/20"
                >
                  <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {profile?.display_name ?? 'Player'} · {balances.total_credits} Cr
                  </span>
                </a>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  aria-label="Sign out"
                  className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/5 p-1.5 text-white/75 transition hover:border-white/30 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#00F0FF]/50 bg-[#00F0FF]/10 px-3 py-1.5 font-display text-xs font-semibold tracking-wider text-[#00F0FF] uppercase transition hover:bg-[#00F0FF]/20"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="top">
        <section className="relative overflow-hidden bg-grid-motif py-14 sm:py-24">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-0 h-80 w-80 opacity-70 sm:h-[420px] sm:w-[420px]"
          >
            <PrismXBackdrop />
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-[#00DF89]/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-12 h-72 w-72 rounded-full bg-[#00F0FF]/10 blur-3xl"
          />

          <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#00DF89]/35 bg-[#00DF89]/10 px-3 py-1 font-display text-xs font-semibold tracking-widest text-[#00DF89] uppercase">
                <PrismMark className="h-4 w-4 shrink-0" />
                <span>NOSTALOGIC / GAMES</span>
              </div>

              <h1 className="mt-6 font-display text-3xl font-bold leading-[1.08] tracking-tight text-white break-words sm:text-5xl lg:text-6xl">
                THE GAMES YOU GREW UP PLAYING.
              </h1>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <a
                  href={SUPER_LEAGUE_URL}
                  target="_self"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00DF89] px-5 py-3.5 font-display text-xs font-bold tracking-wider text-[#070B12] uppercase transition hover:bg-[#00F0FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00DF89] sm:text-sm"
                >
                  <Play
                    className="h-4 w-4 shrink-0 fill-current"
                    aria-hidden="true"
                  />
                  <span>Play THE SUPER LEAGUE</span>
                  <ArrowUpRight
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                </a>

                <a
                  href={GOLI_FIGHTER_URL}
                  target="_self"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#00F0FF]/55 bg-[#0B111C]/90 px-5 py-3.5 font-display text-xs font-bold tracking-wider text-white uppercase transition hover:border-[#00F0FF] hover:bg-[#00F0FF]/12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00F0FF] sm:text-sm"
                >
                  <Play
                    className="h-4 w-4 shrink-0 text-[#00F0FF]"
                    aria-hidden="true"
                  />
                  <span>Play GOLI FIGHTER</span>
                  <ArrowUpRight
                    className="h-4 w-4 shrink-0 text-[#00F0FF]"
                    aria-hidden="true"
                  />
                </a>
              </div>
            </div>
          </div>
        </section>

        <section
          id="the-games"
          aria-labelledby="the-games-heading"
          className="border-t border-white/10 py-14 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-2">
              <div className="inline-flex items-center gap-2 font-display text-xs font-semibold tracking-widest text-[#00DF89] uppercase">
                <Gamepad2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Lineup</span>
              </div>
              <h2
                id="the-games-heading"
                className="font-display text-2xl font-bold tracking-tight text-white sm:text-4xl"
              >
                THE GAMES
              </h2>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {GAMES_SLATE.map((game) => (
                <GameCard key={game.id} game={game} />
              ))}
            </div>
          </div>
        </section>

        <OneWalletSection onOpenAuth={() => setAuthOpen(true)} />
        <StudioSection />
      </main>

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />

      <footer className="border-t border-white/10 bg-[#05080E] py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-2.5">
            <PrismMark className="h-6 w-6 shrink-0" />
            <span className="font-display text-xs font-semibold tracking-[0.2em] text-white/80 uppercase">
              NOSTALOGIC / GAMES
            </span>
          </div>

          <p className="text-xs text-white/65 sm:text-sm">
            © 2026 Nostalogic Games · A GRO10X studio
          </p>
        </div>
      </footer>
    </div>
  )
}

export default App
