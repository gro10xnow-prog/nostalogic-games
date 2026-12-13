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
  waitlistModalGameId?: WaitlistGameId
  imageUrl?: string
}

export const SUPER_LEAGUE_URL = '/superleague/'
export const GOLI_FIGHTER_URL = '/goli-fighter/'
export const DOURA_BAAGH_URL = '/doura-baagh/'
export const CRICKET_AUCTION_URL = '/cricket-auction/'
export const LIVE_AUCTION_URL = '/live-auction/'
export const JAM_SPACE_URL = '/jam-space/'
export const DHAKA_COP_URL = '/dhaka-cop/'
export const INTERN_TO_CEO_URL = '/intern-to-ceo/'
export const GRID_RACING_URL = '/grid-racing/'
export const MAYOR_OF_DHAKA_URL = '/mayor-of-dhaka/'
export const GRAMER_BARI_URL = '/gramer-bari/'
export const BAARI_JAI_URL = '/baari-jai/'
export const AAM_KATA_URL = '/aam-kata/'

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
    imageUrl: '/cards/super-league.jpg',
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
    imageUrl: '/cards/goli-fighter.jpg',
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
    imageUrl: '/cards/doura-baagh-ailo.jpg',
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
    imageUrl: '/cards/cricket-auction.jpg',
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
    imageUrl: '/cards/live-auction.jpg',
  },
  {
    id: 'jam-space',
    indexLabel: '06',
    title: 'JAM SPACE',
    status: 'LIVE',
    statusTone: 'live',
    description:
      'The 3D dream-room decorator. Style a room, beat the budget challenge, and earn Won credits.',
    playUrl: JAM_SPACE_URL,
    launchTarget: '_self',
    imageUrl: '/cards/jam-space.jpg',
  },
  {
    id: 'ryze-face-swap',
    indexLabel: '07',
    title: 'RYZE FACE SWAP',
    status: 'COMING SOON',
    statusTone: 'soon',
    description:
      'Step into a 90-second TVC and swap in your own face. Partners wanted — join the waitlist.',
    waitlistModalGameId: 'ryze-face-swap',
    imageUrl: '/cards/ryze-coming-soon.jpg',
  },
  {
    id: 'dhaka-cop',
    indexLabel: '08',
    title: 'DHAKA COP',
    status: 'LIVE',
    statusTone: 'live',
    description:
      'On-rails Dhaka street shooter — bust brick-throwing goons, build combos, and KO the boss.',
    playUrl: DHAKA_COP_URL,
    launchTarget: '_self',
  },
  {
    id: 'intern-to-ceo',
    indexLabel: '09',
    title: 'INTERN TO CEO',
    status: 'LIVE',
    statusTone: 'live',
    description:
      'Bangladesh Edition branching career sim — climb from Dhaka intern to CEO.',
    playUrl: INTERN_TO_CEO_URL,
    launchTarget: '_self',
    imageUrl: '/intern-to-ceo/assets/hero.webp',
  },
  {
    id: 'grid-racing',
    indexLabel: '10',
    title: 'GRID RACING',
    status: 'LIVE',
    statusTone: 'live',
    description:
      '3D kart time-trial racer — hit the apex, beat the clock, and chase the lap record.',
    playUrl: GRID_RACING_URL,
    launchTarget: '_self',
    imageUrl: '/grid-racing/icon.webp',
  },
  {
    id: 'mayor-of-dhaka',
    indexLabel: '11',
    title: 'MAYOR OF DHAKA',
    status: 'LIVE',
    statusTone: 'live',
    description:
      'You run Dhaka North. Balance power, monsoon drains, MRT & traffic before Election Night.',
    playUrl: MAYOR_OF_DHAKA_URL,
    launchTarget: '_self',
    imageUrl: '/cards/mayor-of-dhaka.jpg',
  },
  {
    id: 'gramer-bari',
    indexLabel: '12',
    title: 'GRAMER BARI',
    status: 'LIVE',
    statusTone: 'live',
    description:
      'Leave Dhaka. Come home. Grow seasonal paddy, fish the pukur, celebrate festivals & earn Won.',
    playUrl: GRAMER_BARI_URL,
    launchTarget: '_self',
    imageUrl: '/cards/gramer-bari.jpg',
  },
  {
    id: 'baari-jai',
    indexLabel: '13',
    title: 'BAARI JAI! THE GREAT DHAKA RUN',
    status: 'LIVE',
    statusTone: 'live',
    description:
      'Rafi has the jewel-topped tiffin — Boro Khalu wants it back. Sprint Dhaka zones, dodge rickshaws, and earn Won credits.',
    playUrl: BAARI_JAI_URL,
    launchTarget: '_self',
    imageUrl: '/cards/baari-jai.webp',
  },
  {
    id: 'aam-kata',
    indexLabel: '14',
    title: 'AAM KATA!',
    status: 'LIVE',
    statusTone: 'live',
    description:
      'Rajshahi mango haat showdown — pluck ripe Langra & Fazli, outscore rival ghosts, and earn Won credits.',
    playUrl: AAM_KATA_URL,
    launchTarget: '_self',
    imageUrl: '/cards/aam-kata.png',
  },
] as const
