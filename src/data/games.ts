import type { WaitlistGameId } from '../lib/waitlist'

export type GameStatusTone = 'live' | 'certified' | 'production' | 'soon'

export interface GameEntry {
  id: string
  indexLabel: string
  title: string
  status: string
  statusTone: GameStatusTone
  description: string
  playUrl?: string
  waitlistGameId?: WaitlistGameId
}

export const SUPER_LEAGUE_URL = 'https://gro10x-ai.vercel.app/superleague/'
export const GOLI_FIGHTER_URL =
  'https://muse.ai/s/goli-fighter-dhaka-showdown-xpn6xmlyxqxaxc5j/4NWnuLENT7rKbXhBh9_ugCEivcCb4Xf5b8hC6klyCkM'

export const GAMES_SLATE: readonly GameEntry[] = [
  {
    id: 'the-super-league',
    indexLabel: '01',
    title: 'THE SUPER LEAGUE',
    status: 'LIVE',
    statusTone: 'live',
    description:
      'The original football auction league. Create a room, draft your legends, win the season.',
    playUrl: SUPER_LEAGUE_URL,
  },
  {
    id: 'goli-fighter-dhaka-showdown',
    indexLabel: '02',
    title: 'GOLI FIGHTER: DHAKA SHOWDOWN',
    status: 'LIVE · CERTIFIED 9.2/10',
    statusTone: 'certified',
    description:
      "Dhaka's own street-fighting championship. Nine fighters, eight arenas, one city.",
    playUrl: GOLI_FIGHTER_URL,
  },
  {
    id: 'doura-baagh-ailo',
    indexLabel: '03',
    title: 'DOURA! BAAGH AILO!',
    status: 'IN PRODUCTION',
    statusTone: 'production',
    description:
      'The chase comedy of the year. The crowd is coming — run.',
  },
  {
    id: 'cricket-auction-league',
    indexLabel: '04',
    title: 'CRICKET AUCTION LEAGUE',
    status: 'COMING SOON',
    statusTone: 'soon',
    description: 'The auction room, rebuilt for cricket.',
    waitlistGameId: 'cricket-auction-league',
  },
  {
    id: 'live-auction-events',
    indexLabel: '05',
    title: 'LIVE AUCTION EVENTS',
    status: 'COMING SOON',
    statusTone: 'soon',
    description: 'Real leagues, real auctions, run live on Nostalogic.',
    waitlistGameId: 'live-auction-events',
  },
] as const
