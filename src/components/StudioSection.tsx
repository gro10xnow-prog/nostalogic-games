import { Building2, Users } from 'lucide-react'

export function StudioSection() {
  return (
    <section
      id="the-studio"
      aria-labelledby="the-studio-heading"
      className="border-t border-white/10 py-14 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-2xl border border-white/12 bg-[#0B111C]/80 p-5 sm:p-8 lg:p-10">
          <div className="inline-flex items-center gap-2 font-display text-xs font-semibold tracking-widest text-[#00F0FF] uppercase">
            <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Studio</span>
          </div>

          <h2
            id="the-studio-heading"
            className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-4xl"
          >
            THE STUDIO
          </h2>

          <p className="mt-4 max-w-3xl text-base leading-relaxed text-white/85 sm:text-lg">
            Nostalogic Games is GRO10X&apos;s game studio — an independent
            platform building the games Bangladesh grew up playing, rebuilt for
            phones, friends and live rooms.
          </p>

          <div className="mt-6 inline-flex max-w-full items-start gap-2.5 rounded-xl border border-white/12 bg-[#070B12]/90 px-4 py-3 text-sm text-white/90 sm:items-center">
            <Users
              className="mt-0.5 h-4 w-4 shrink-0 text-[#00DF89] sm:mt-0"
              aria-hidden="true"
            />
            <span className="min-w-0 break-words font-medium">
              Directed by Firoz Uddin Ahmed · Chief of Staff: Nadia Karim
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}
