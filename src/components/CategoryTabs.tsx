import type { GameCategory } from '../data/games'

export type FilterKey = 'all' | GameCategory

interface CategoryTabsProps {
  active: FilterKey
  counts: Record<FilterKey, number>
  onChange: (key: FilterKey) => void
}

const TAB_LABELS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All Games' },
  { key: 'multiplayer', label: 'Live Multiplayer' },
  { key: 'arcade', label: 'Dhaka Arcade' },
  { key: 'sim', label: 'Sim & Strategy' },
  { key: 'soon', label: 'Coming Soon' },
]

export function CategoryTabs({ active, counts, onChange }: CategoryTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Filter games by category"
      className="no-scrollbar flex gap-2 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible"
    >
      {TAB_LABELS.map((tab) => {
        const isActive = active === tab.key
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.key)}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-2 border-[#241E33] px-4 py-1.5 font-display text-xs font-extrabold tracking-[0.08em] uppercase transition ${
              isActive
                ? 'bg-[#241E33] text-[#FFF3DC] shadow-[3px_3px_0_#E93A7D]'
                : 'bg-white text-[#241E33] hover:bg-[#FFE3EE]'
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                isActive ? 'bg-[#E93A7D] text-white' : 'bg-[#FFF3DC] text-[#241E33]/80'
              }`}
            >
              {counts[tab.key]}
            </span>
          </button>
        )
      })}
    </div>
  )
}
