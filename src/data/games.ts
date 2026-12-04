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
  launchTarget?: '_self' | '_blank'
  waitlistGameId?: WaitlistGameId
}

export const SUPER_LEAGUE_URL = '/superleague/'
export const GOLI_FIGHTER_URL = '/goli-fighter/'
export const DOURA_BAAGH_URL = '/doura-baagh/'
export const CRICKET_AUCTION_URL = '/cricket-auction/'
export const LIVE_AUCTION_URL = '/live-auction/'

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
    launchTarget: '_self',
  },
  {
    id: 'goli-fighter-dhaka-showdown',
    indexLabel: '02',
    title: 'GOLI FIGHTER: DHAKA SHOWDOWN',
    status: 'LIVE · CERTIFIED 9.2/10',
    statusTone: 'certified',
    description:
      "Dhaka's own street-fighting championship. Eleven fighters, eight arenas, one city.",
    playUrl: GOLI_FIGHTER_URL,
    launchTarget: '_self',
  },
  {
    id: 'doura-baagh-ailo',
    indexLabel: '03',
    title: 'DOURA! BAAGH AILO!',
    status: 'LIVE',
    statusTone: 'live',
    description:
      'The chase comedy of the year. The tiger is loose — leap obstacles and earn Won credits.',
    playUrl: DOURA_BAAGH_URL,
    launchTarget: '_self',
  },
  {
    id: 'cricket-auction-league',
    indexLabel: '04',
    title: 'CRICKET AUCTION LEAGUE',
    status: 'LIVE',
    statusTone: 'live',
    description:
      'The auction room, rebuilt for T20 cricket. Draft legends and win the cup.',
    playUrl: CRICKET_AUCTION_URL,
    launchTarget: '_self',
  },
  {
    id: 'live-auction-events',
    indexLabel: '05',
    title: 'LIVE AUCTION EVENTS',
    status: 'LIVE',
    statusTone: 'live',
    description: 'Real-time rooms and scheduled live auction drops on Nostalogic.',
    playUrl: LIVE_AUCTION_URL,
    launchTarget: '_self',
  },
] as const
