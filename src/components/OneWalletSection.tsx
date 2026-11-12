import { Ban, Coins, Layers, ShieldCheck, Sparkles, Wallet } from 'lucide-react'

const CREDIT_TYPES = [
  {
    name: 'Purchased',
    icon: Wallet,
  },
  {
    name: 'Won',
    icon: Sparkles,
  },
  {
    name: 'Bonus',
    icon: Layers,
  },
] as const

const WALLET_GUARDRAILS = [
  'No cash-out',
  'No player-to-player transfers',
  'No pay-to-win',
] as const

export function OneWalletSection() {
  return (
    <section
      id="one-wallet"
      aria-labelledby="one-wallet-heading"
      className="relative border-t border-white/10 py-14 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-white/12 bg-[#0B111C]/90 bg-grid-fine p-5 sm:p-8 lg:p-10">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#00DF89]/35 bg-[#00DF89]/10 px-3 py-1 font-display text-xs font-semibold tracking-wider text-[#00DF89] uppercase">
                <Coins className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>GRO10X Credit Standard</span>
              </div>

              <h2
                id="one-wallet-heading"
                className="mt-4 font-display text-2xl font-bold tracking-tight text-white sm:text-4xl"
              >
                ONE WALLET
              </h2>

              <p className="mt-4 text-base leading-relaxed text-white/85 sm:text-lg">
                One wallet across every Nostalogic game on the GRO10X credit
                standard (1 credit = ৳2).
              </p>

              <p className="mt-3 text-sm leading-relaxed text-white/75 sm:text-base">
                Three kinds of credits — Purchased, Won, Bonus — in one balance.
                Every new player starts with a starter grant sized for one full
                first experience.
              </p>
            </div>

            <div className="shrink-0 rounded-xl border border-[#00F0FF]/35 bg-[#070B12]/90 px-5 py-4 lg:min-w-[220px]">
              <p className="font-display text-xs font-semibold tracking-widest text-[#00F0FF] uppercase">
                Credit Standard
              </p>
              <p className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
                1 credit = ৳2
              </p>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {CREDIT_TYPES.map((credit) => {
              const Icon = credit.icon
              return (
                <div
                  key={credit.name}
                  className="flex min-w-0 items-center gap-3 rounded-xl border border-white/10 bg-[#070B12]/80 px-4 py-3.5"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#00DF89]/30 bg-[#00DF89]/10 text-[#00DF89]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="font-display text-sm font-semibold tracking-wide text-white uppercase">
                    {credit.name}
                  </span>
                </div>
              )
            })}
          </div>

          <div className="mt-6 border-t border-white/10 pt-6">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 font-display text-xs font-semibold tracking-wider text-white/60 uppercase">
                <ShieldCheck
                  className="h-4 w-4 shrink-0 text-[#00DF89]"
                  aria-hidden="true"
                />
                <span>Rules</span>
              </span>
              {WALLET_GUARDRAILS.map((rule) => (
                <span
                  key={rule}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/85 sm:text-sm"
                >
                  <Ban
                    className="h-3.5 w-3.5 shrink-0 text-[#00F0FF]"
                    aria-hidden="true"
                  />
                  <span>{rule}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
