export function StudioSection() {
  return (
    <section
      id="the-studio"
      aria-labelledby="the-studio-heading"
      className="bg-alpana-dots py-11 sm:py-14"
    >
      <div className="mx-auto max-w-[1180px] px-5">
        <div className="festival-card p-6 sm:p-7">
          <div className="mb-2.5 flex items-center gap-2 text-xs font-bold tracking-[0.24em] text-[#E93A7D] uppercase">
            <span aria-hidden="true">&#127963;</span>
            <span>Studio</span>
          </div>

          <h2
            id="the-studio-heading"
            className="font-display text-[clamp(28px,4vw,42px)] font-extrabold leading-[1.05] text-[#241E33]"
          >
            THE STUDIO
          </h2>

          <p className="mt-3.5 max-w-[640px] text-base leading-[1.65] text-[#241E33]/85">
            Nostalogic Games is GRO10X&apos;s game studio — an independent
            platform building the games Bangladesh grew up playing, rebuilt for
            phones, friends and live rooms.
          </p>

          <div className="mt-4.5 inline-flex max-w-full items-center gap-2.5 rounded-xl border-2 border-[#241E33] bg-[#FFF3DC] px-4 py-3 text-sm font-semibold text-[#241E33]">
            <span aria-hidden="true">&#128100;</span>
            <span className="min-w-0 break-words">
              Directed by Firoz Uddin Ahmed · Chief of Staff: Nadia Karim
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}
