import { useMemo, useState } from 'react'
import { Coins, LogOut, Smartphone, Trophy, Users } from 'lucide-react'
import { AuthModal } from './components/AuthModal'
import { CategoryTabs, type FilterKey } from './components/CategoryTabs'
import { BuntingStrip, FloralMark } from './components/FestivalMotifs'
import { FlagshipHeroCarousel } from './components/FlagshipHeroCarousel'
import { GameCard } from './components/GameCard'
import { OneWalletSection } from './components/OneWalletSection'
import { StudioSection } from './components/StudioSection'
import { WaitlistModal } from './components/WaitlistModal'
import { FEATURED_GAMES, GAMES_SLATE, type GameEntry } from './data/games'
import { useAuth } from './lib/useAuth'

export function App() {
  const { user, profile, balances, signOut } = useAuth()
  const [authOpen, setAuthOpen] = useState(false)
  const [waitlistGame, setWaitlistGame] = useState<GameEntry | null>(null)
  const [category, setCategory] = useState<FilterKey>('all')

  const counts = useMemo<Record<FilterKey, number>>(
    () => ({
      all: GAMES_SLATE.length,
      multiplayer: GAMES_SLATE.filter((g) => g.category === 'multiplayer').length,
      arcade: GAMES_SLATE.filter((g) => g.category === 'arcade').length,
      sim: GAMES_SLATE.filter((g) => g.category === 'sim').length,
      soon: GAMES_SLATE.filter((g) => g.category === 'soon').length,
    }),
    [],
  )

  const visibleGames = useMemo(
    () =>
      category === 'all'
        ? GAMES_SLATE
        : GAMES_SLATE.filter((g) => g.category === category),
    [category],
  )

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

      <main id="top">
        <FlagshipHeroCarousel slides={FEATURED_GAMES} />

        {/* Trust strip bridging the Obsidian Cinema hero into the warm Festival catalog */}
        <div className="border-b-2 border-[#241E33] bg-[#241E33] text-[#FFF3DC]">
          <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-3 px-5 py-3 text-[11px] font-bold tracking-[0.14em] uppercase sm:text-xs">
            <span className="inline-flex items-center gap-2">
              <Users className="h-4 w-4 text-[#FACC15]" aria-hidden="true" />
              Zero-Login Live Rooms
            </span>
            <span className="inline-flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-[#22D3EE]" aria-hidden="true" />
              Play on Phone · TV Mirror
            </span>
            <span className="inline-flex items-center gap-2">
              <Trophy className="h-4 w-4 text-[#2FA84F]" aria-hidden="true" />
              14 Games · One Won Wallet
            </span>
          </div>
        </div>

        <BuntingStrip />

        <section
          id="the-games"
          aria-labelledby="the-games-heading"
          className="bg-alpana-dots py-11 sm:py-14"
        >
          <div className="mx-auto max-w-[1180px] px-5">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <div className="mb-2 flex items-center gap-2 text-xs font-bold tracking-[0.24em] text-[#E93A7D] uppercase">
                  <span aria-hidden="true">&#127942;</span>
                  <span>The Games You Grew Up Playing · ছোটবেলার খেলা</span>
                </div>
                <h2
                  id="the-games-heading"
                  className="font-display text-[clamp(28px,4vw,42px)] font-extrabold leading-[1.05] text-[#241E33]"
                >
                  THE LINEUP
                </h2>
              </div>

              <CategoryTabs
                active={category}
                counts={counts}
                onChange={setCategory}
              />
            </div>

            <div className="mt-7 grid grid-cols-1 gap-[22px] sm:grid-cols-2 lg:grid-cols-3">
              {visibleGames.map((game) => (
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
            © 2027 Nostalogic Games · A GRO10X studio
          </p>
        </div>
      </footer>
    </div>
  )
}

export default App
