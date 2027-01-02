import type { WaitlistGameId } from '../lib/waitlist'

export type GameStatusTone = 'live' | 'certified' | 'production' | 'soon'
export type GameCategory = 'multiplayer' | 'arcade' | 'sim' | 'soon'

export interface GameEntry {
  id: string
  indexLabel: string
  title: string
  shortLabel?: string
  status: string
  statusTone: GameStatusTone
  category: GameCategory
  featured?: boolean
  accent?: string
  taglineBn?: string
  heroBgUrl?: string
  heroBustUrl?: string
  heroCrestUrls?: readonly string[]
  heroMeta?: string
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

const SUPER_LEAGUE_CRESTS = [
  '/superleague/images/club-crests/royal-madrid-cf.webp',
  '/superleague/images/club-crests/fc-barca.webp',
  '/superleague/images/club-crests/mansister-united.webp',
  '/superleague/images/club-crests/mansister-city.webp',
  '/superleague/images/club-crests/labourpool-fc.webp',
  '/superleague/images/club-crests/arsenul.webp',
  '/superleague/images/club-crests/chillsea.webp',
  '/superleague/images/club-crests/bayern-munikh.webp',
  '/superleague/images/club-crests/paris-saint-german.webp',
  '/superleague/images/club-crests/uventus.webp',
] as const

const CRICKET_CRESTS = [
  '/cricket-auction/images/crests/dhaka-strikers.webp',
  '/cricket-auction/images/crests/london-lords.webp',
  '/cricket-auction/images/crests/mumbai-titans.webp',
  '/cricket-auction/images/crests/melbourne-kangas.webp',
  '/cricket-auction/images/crests/lahore-lions.webp',
  '/cricket-auction/images/crests/cape-town-chargers.webp',
  '/cricket-auction/images/crests/caribbean-kings.webp',
  '/cricket-auction/images/crests/dubai-mirage.webp',
  '/cricket-auction/images/crests/auckland-harbours.webp',
  '/cricket-auction/images/crests/colombo-royals.webp',
] as const

export const GAMES_SLATE: readonly GameEntry[] = [
  {
    id: 'goli-fighter-dhaka-showdown',
    indexLabel: '01',
    title: 'GOLI FIGHTER: DHAKA SHOWDOWN',
    shortLabel: 'GOLI FIGHTER',
    status: 'LIVE · GOLD STANDARD',
    statusTone: 'certified',
    category: 'arcade',
    featured: true,
    accent: '#f42a41',
    taglineBn: 'গলি ফাইটার • ঢাকার গলিতে আসল খেলা!',
    heroBgUrl: '/goli-fighter/assets/arenas/stage-1-puran-dhaka.jpg',
    heroBustUrl: '/goli-fighter/portraits/kader_shout.webp',
    heroMeta: '13 FIGHTERS · 8 ARENAS · ANIME INTRO · ANNOUNCER VOICE',
    description:
      "Dhaka's flagship street-fighting showdown. 13 fighters, 8 arenas, dual intro videos, announcer voice & live phone console.",
    playUrl: GOLI_FIGHTER_URL,
    launchTarget: '_self',
    imageUrl: '/cards/goli-fighter.jpg',
  },
  {
    id: 'the-super-league',
    indexLabel: '02',
    title: 'THE SUPER LEAGUE V2',
    shortLabel: 'SUPER LEAGUE V2',
    status: 'LIVE · V2',
    statusTone: 'live',
    category: 'multiplayer',
    featured: true,
    accent: '#2FA84F',
    taglineBn: 'বন্ধুদের সাথে লাইভ ফুটবল নিলাম!',
    heroBgUrl: '/superleague/images/stadiums/stadium-hostel-nou-camp.webp',
    heroCrestUrls: SUPER_LEAGUE_CRESTS,
    heroMeta: '10 CLUBS · LIVE QR ROOMS · 16:9 TV BOARD · SOLO & FRIENDS',
    description:
      'The upgraded V2 football auction league. Host live zero-login QR rooms, mirror bids on a TV Board, and win the season.',
    playUrl: SUPER_LEAGUE_URL,
    launchTarget: '_self',
    imageUrl: '/cards/super-league.jpg',
  },
  {
    id: 'cricket-auction-league',
    indexLabel: '03',
    title: 'GLOBAL CRICKET CHAMPIONS LEAGUE',
    shortLabel: 'CRICKET LEAGUE',
    status: 'LIVE · V1.0',
    statusTone: 'live',
    category: 'multiplayer',
    featured: true,
    accent: '#00dcff',
    taglineBn: '১০টি শহর, ১৮০ তারকা — লাইভ T20 অকশন!',
    heroBgUrl: '/cricket-auction/images/stadiums/mirpur-thunderdome.webp',
    heroCrestUrls: CRICKET_CRESTS,
    heroMeta: '10 GLOBAL CITIES · 180 LEGENDS & STARS · 2,000 CR · NO CAP',
    description:
      '10 global cities, 10 floodlit stadiums, 180 current & legendary T20 stars, zero overseas cap, live rooms & TV Board.',
    playUrl: CRICKET_AUCTION_URL,
    launchTarget: '_self',
    imageUrl: '/cards/cricket-auction.jpg',
  },
  {
    id: 'doura-baagh-ailo',
    indexLabel: '04',
    title: 'DOURA! BAAGH AILO!',
    status: 'LIVE',
    statusTone: 'live',
    category: 'arcade',
    description:
      'The chase comedy of the year. The tiger is loose — leap obstacles and earn Won credits.',
    playUrl: DOURA_BAAGH_URL,
    launchTarget: '_self',
    imageUrl: '/cards/doura-baagh-ailo.jpg',
  },
  {
    id: 'live-auction-events',
    indexLabel: '05',
    title: 'LIVE AUCTION EVENTS',
    status: 'LIVE',
    statusTone: 'live',
    category: 'multiplayer',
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
    category: 'sim',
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
    category: 'soon',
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
    category: 'arcade',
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
    category: 'sim',
    description:
      'Bangladesh Edition career sim — 14 Dhaka dilemmas, 30s 3D office shift & downloadable 9:16 CEO Certificate.',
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
    category: 'arcade',
    description:
      'Courtside Go Kart Dhaka 2026 — 3D night circuit with turbo boost pads, minimap & 9:16 lap ticket.',
    playUrl: GRID_RACING_URL,
    launchTarget: '_self',
    imageUrl: '/grid-racing/images/hero-grid.webp',
  },
  {
    id: 'mayor-of-dhaka',
    indexLabel: '11',
    title: 'MAYOR OF DHAKA',
    status: 'LIVE',
    statusTone: 'live',
    category: 'sim',
    description:
      'You run Dhaka North & South. Balance power, monsoon drains, MRT & traffic before Election Night — now with mobile portrait & 9:16 Share Cards.',
    playUrl: MAYOR_OF_DHAKA_URL,
    launchTarget: '_self',
    imageUrl: '/mayor-of-dhaka/images/hero-dhaka.webp',
  },
  {
    id: 'gramer-bari',
    indexLabel: '12',
    title: 'GRAMER BARI',
    status: 'LIVE',
    statusTone: 'live',
    category: 'sim',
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
    category: 'arcade',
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
    category: 'arcade',
    description:
      'Rajshahi mango haat showdown — pluck ripe Langra & Fazli, outscore rival ghosts, and earn Won credits.',
    playUrl: AAM_KATA_URL,
    launchTarget: '_self',
    imageUrl: '/cards/aam-kata.png',
  },
] as const

export const FEATURED_GAMES: readonly GameEntry[] = GAMES_SLATE.filter((g) => g.featured)
