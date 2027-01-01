/**
 * Global Cricket Champions League (Super Cup) — Canonical Configuration
 * 10 Global Cities, 10 Iconic Stadiums, 10 Original Fictional Coaches.
 * Zero overseas/local cap. 2,000 Cr purse, 15-man squads (11 XI + 4 Impact Subs).
 */

export const STARTING_PURSE = 2000;
export const SQUAD_SIZE = 15;
export const RESERVE_PER_SLOT = 50;

export const INITIAL_FRANCHISES = Object.freeze([
  { id: 'f1', short: 'DHAKA', name: 'DHAKA STRIKERS', city: 'Dhaka, Bangladesh', stadium: 'Mirpur Thunderdome', stadiumSlug: 'mirpur-thunderdome', crest: './images/crests/dhaka-strikers.webp', coach: './images/coaches/coach-tareq.webp', coachName: 'Coach Tareq', color: '#006A4E', accent: '#F42A41', icon: '🐯', purse: 2000, squad: [] },
  { id: 'f2', short: 'LONDON', name: 'LONDON LORDS', city: 'London, England', stadium: 'The Pavilion Ground', stadiumSlug: 'the-pavilion-ground', crest: './images/crests/london-lords.webp', coach: './images/coaches/coach-arthur.webp', coachName: 'Coach Arthur', color: '#1D4ED8', accent: '#FACC15', icon: '👑', purse: 2000, squad: [] },
  { id: 'f3', short: 'MUMBAI', name: 'MUMBAI TITANS', city: 'Mumbai, India', stadium: 'Marine Drive Arena', stadiumSlug: 'marine-drive-arena', crest: './images/crests/mumbai-titans.webp', coach: './images/coaches/coach-vikram.webp', coachName: 'Coach Vikram', color: '#0284C7', accent: '#F59E0B', icon: '⚡', purse: 2000, squad: [] },
  { id: 'f4', short: 'MELBOURNE', name: 'MELBOURNE KANGAS', city: 'Melbourne, Australia', stadium: 'Southern Cross Colosseum', stadiumSlug: 'southern-cross-colosseum', crest: './images/crests/melbourne-kangas.webp', coach: './images/coaches/coach-lachlan.webp', coachName: 'Coach Lachlan', color: '#15803D', accent: '#FDE047', icon: '🦘', purse: 2000, squad: [] },
  { id: 'f5', short: 'LAHORE', name: 'LAHORE LIONS', city: 'Lahore, Pakistan', stadium: 'Badshahi Floodlight Park', stadiumSlug: 'badshahi-floodlight-park', crest: './images/crests/lahore-lions.webp', coach: './images/coaches/coach-bilal.webp', coachName: 'Coach Bilal', color: '#059669', accent: '#E2E8F0', icon: '🦁', purse: 2000, squad: [] },
  { id: 'f6', short: 'CAPE TOWN', name: 'CAPE TOWN CHARGERS', city: 'Cape Town, South Africa', stadium: 'Table Mountain Oval', stadiumSlug: 'table-mountain-oval', crest: './images/crests/cape-town-chargers.webp', coach: './images/coaches/coach-piet.webp', coachName: 'Coach Piet', color: '#047857', accent: '#FBBF24', icon: '⛰️', purse: 2000, squad: [] },
  { id: 'f7', short: 'CARIBBEAN', name: 'CARIBBEAN KINGS', city: 'Bridgetown, West Indies', stadium: 'Island Breeze Oval', stadiumSlug: 'island-breeze-oval', crest: './images/crests/caribbean-kings.webp', coach: './images/coaches/coach-marcus.webp', coachName: 'Coach Marcus', color: '#7C2D12', accent: '#F97316', icon: '🌴', purse: 2000, squad: [] },
  { id: 'f8', short: 'DUBAI', name: 'DUBAI MIRAGE', city: 'Dubai, UAE', stadium: 'Desert Ring Stadium', stadiumSlug: 'desert-ring-stadium', crest: './images/crests/dubai-mirage.webp', coach: './images/coaches/coach-zayed.webp', coachName: 'Coach Zayed', color: '#7E22CE', accent: '#00DCFF', icon: '💎', purse: 2000, squad: [] },
  { id: 'f9', short: 'AUCKLAND', name: 'AUCKLAND HARBOURS', city: 'Auckland, New Zealand', stadium: 'Eden Harbour Park', stadiumSlug: 'eden-harbour-park', crest: './images/crests/auckland-harbours.webp', coach: './images/coaches/coach-hamish.webp', coachName: 'Coach Hamish', color: '#334155', accent: '#94A3B8', icon: '🌿', purse: 2000, squad: [] },
  { id: 'f10', short: 'COLOMBO', name: 'COLOMBO ROYALS', city: 'Colombo, Sri Lanka', stadium: 'Ocean Gale Grounds', stadiumSlug: 'ocean-gale-grounds', crest: './images/crests/colombo-royals.webp', coach: './images/coaches/coach-rohan.webp', coachName: 'Coach Rohan', color: '#1E3A8A', accent: '#FB7185', icon: '🛡️', purse: 2000, squad: [] }
]);

export const STADIUM_IMAGE_MAP = Object.freeze(
  Object.fromEntries(
    INITIAL_FRANCHISES.map((f) => [f.stadium, `./images/stadiums/${f.stadiumSlug}.webp`])
  )
);

export const STADIUMS = Object.freeze(INITIAL_FRANCHISES.map((f) => f.stadium));

export const BOT_DIFFICULTIES = Object.freeze({
  chill: Object.freeze({ label: 'CHILL', ceilingMult: 0.65, snipeProb: 0.15 }),
  rival: Object.freeze({ label: 'RIVAL', ceilingMult: 1.0, snipeProb: 0.35 }),
  ruthless: Object.freeze({ label: 'RUTHLESS', ceilingMult: 1.32, snipeProb: 0.65 })
});

export const PACE_PRESETS = Object.freeze({
  standard: Object.freeze({
    label: 'STANDARD',
    openSec: 12,
    marqueeOpenSec: 18,
    benchOpenSec: 8,
    resetSec: 8,
    antiSnipeThresholdSec: 4,
    hardCapSec: 35
  }),
  turbo: Object.freeze({
    label: 'TURBO',
    openSec: 7,
    marqueeOpenSec: 10,
    benchOpenSec: 5,
    resetSec: 5,
    antiSnipeThresholdSec: 3,
    hardCapSec: 22
  })
});

export const ROLE_CAPS = Object.freeze({
  WK: { minXI: 1, maxXI: 2, maxSquad: 3 },
  BAT: { minXI: 3, maxXI: 5, maxSquad: 7 },
  ALL: { minXI: 1, maxXI: 4, maxSquad: 5 },
  BOWL: { minXI: 3, maxXI: 5, maxSquad: 7 }
});

export const BALANCE_PRESETS = Object.freeze([
  { name: 'Balanced', bat: 4, all: 2, bowl: 4, wk: 1 },
  { name: 'Bat Heavy', bat: 5, all: 1, bowl: 4, wk: 1 },
  { name: 'All-Rounders', bat: 3, all: 4, bowl: 3, wk: 1 },
  { name: 'Pace Battery', bat: 3, all: 2, bowl: 5, wk: 1 },
  { name: 'Twin Keepers', bat: 3, all: 2, bowl: 4, wk: 2 }
]);

export const FINISH_HUMOUR = Object.freeze({
  1: 'Global Champions! Lift the Super Cup under the floodlights.',
  2: 'Lost in the final over. That dropped catch still hurts.',
  3: 'Playoff podium secured. Franchise valuation just doubled.',
  4: 'Snuck in on NRR by 0.04! The analyst deserves a raise.',
  5: 'One boundary shy of glory. Next auction is yours.',
  6: 'Solid mid-table grind. Fans still chant for your opener.',
  7: 'Too many dot balls in the middle overs.',
  8: 'Won the toss every match, still forgot to bat properly.',
  9: 'Owners are already scouting a new coach for next season.',
  10: 'Wooden Spoon! Bowling at the death was purely decorative.'
});

export const COUNTRY_META = Object.freeze({
  Bangladesh: { flag: '🇧🇩', c1: '#006A4E', c2: '#F42A41' },
  India: { flag: '🇮🇳', c1: '#0284C7', c2: '#F59E0B' },
  Australia: { flag: '🇦🇺', c1: '#15803D', c2: '#FACC15' },
  England: { flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', c1: '#1D4ED8', c2: '#EF4444' },
  Pakistan: { flag: '🇵🇰', c1: '#059669', c2: '#E2E8F0' },
  'South Africa': { flag: '🇿🇦', c1: '#047857', c2: '#FBBF24' },
  'West Indies': { flag: '🌴', c1: '#7C2D12', c2: '#F97316' },
  'Sri Lanka': { flag: '🇱🇰', c1: '#1E3A8A', c2: '#F59E0B' },
  'New Zealand': { flag: '🇳🇿', c1: '#0F172A', c2: '#94A3B8' },
  Afghanistan: { flag: '🇦🇫', c1: '#0EA5E9', c2: '#EF4444' },
  Zimbabwe: { flag: '🇿🇼', c1: '#DC2626', c2: '#FACC15' }
});

export function slugifyPlayerName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getShortName(franchise) {
  return franchise?.short || String(franchise?.name || '').split(' ')[0];
}

export function getStadiumUrl(stadiumName) {
  return STADIUM_IMAGE_MAP[stadiumName] || './images/stadiums/mirpur-thunderdome.webp';
}

export function cloneInitialFranchises() {
  return INITIAL_FRANCHISES.map((f) => ({ ...f, manager: f.coachName, squad: [] }));
}
