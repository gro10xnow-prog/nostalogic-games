# Cricket Auction League (Super Cup) — Global Champions League Design Spec

**Date:** 2027-01-02  
**Status:** Approved by user (2027-01-02)  
**Target:** `public/cricket-auction/` (`https://nostalogic-games.vercel.app/cricket-auction/`)

---

## 1. Intent & Why

Today `public/cricket-auction/index.html` is a **13.8 KB barebones single-file prototype** (`16` text-only players, `4` teams, `7`-player squads, raw `beep()` audio, no images, no multiplayer, no tests, no share cards).

The user wants it elevated to the **same flagship level as The Super League V2 (`96/100`)** — reimagined as a **Global Cricket Champions League**:
- **10 iconic global cricket cities & franchises** with bespoke crests, coach badges, and floodlit stadium backdrops.
- **No local/overseas limit** — pure dream-draft chaos pairing **all-time legends** and **current superstars**.
- **Visually rich on Day 1** (NOT flat/boring text cards): generated **10 franchise crests + 10 iconic stadiums + 10 original fictional coach art badges** (converted to crisp WebP) **plus** custom holographic illustrated role-action player cards (`GOLD LEGEND` / `NEON CURRENT`) AND a clean **zero-404 drop-in `images/players/manifest.json` seam** so external portrait packs (e.g., Google Flow zips) light up all 180 players later with zero code changes.
- **Live zero-login multiplayer** across phones (`?room=CODE` + QR) **plus** a crisp **single-screen `16:9` Big Screen TV Auctioneer Board** (`?board=1`), alongside fast **solo quick-draft** against bots.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
1. **10 Global Franchises & Stadiums** (`2,000 Cr` purse, `15`-man squads = `11` Starting XI + `4` Impact Subs, **zero overseas cap**).
2. **180-player Global T20 Pool** (`20 WK`, `60 BAT`, `40 ALL`, `60 BOWL` — 30 spare players beyond the 150 squad slots so unsold lots can genuinely stay undrafted, spanning `LEGEND` & `CURRENT` eras, Bangladesh icons + world greats + modern T20 stars) with `bat`, `bowl`, `ovr`, `basePrice`, `era`, `country`, `style`, `specialty` (`Powerplay`, `Finisher`, `Express Pace`, `Mystery Spin`, `Anchor`, `Clutch Keeper`), and `jersey`.
3. **Rich Visual Art (`≤ 8 MB` total WebP footprint):**
   - Generate **10 franchise crests**, **10 floodlit stadium backdrops**, and **10 original fictional coach badges** (`30` bespoke images) via `image-generator`, compressed to crisp WebP (`crests 256×256`, `stadiums 1280×720`, `coaches 360×360`).
   - High-craft **holographic SVG action-art trading cards** for every player role (`BAT`, `POWER`, `PACE`, `SPIN`, `ALL`, `WK`) with era foil (`GOLD LEGEND` / `NEON CURRENT`), country palette burst, jersey number, and stat bars — **zero** blank/text-only cards.
   - Zero-404 drop-in `public/cricket-auction/images/players/manifest.json` (`{}` on Day 1, cached `staleWhileRevalidate`), keyed by player slug (e.g. `"jasprit-bumrah": "jasprit-bumrah.webp"`). Adding a portrait pack later only updates `images/players/` + `manifest.json` with zero JS changes.
4. **Live Host-Authoritative Multiplayer** reusing canonical `public/js/realtime-channel.js` and `public/js/qr-canvas.js` (topic: `realtime:ccl:<ROOM_CODE>`): 6-char room code, QR deep link, live club claiming (`1–10` humans + bot backfill), atomic `bidSeq` bid arbitration, anti-snipe trigger & hard cap, reconnect seat reclamation via `clientToken`, late-joiner & `?board=1` seatless read-only spectators, host pause/rematch, `8s` offline guest auto-pass, `12s` host disconnect `Continue Solo` fork.
5. **Single-screen `16:9` Big Screen TV Auctioneer Board** designed to fit cleanly inside **`1280×800`** without scrolling (stadium backdrop, giant holographic lot card, pulsing gavel ring, leading crest + coach, ticker, 10-franchise purse strip with distinct short names, corner QR, optional host bar).
6. **Cricket-Native 9-Round T20 League Engine:**
   - Every franchise plays all 9 others once (45 unique matches).
   - Realistic 20-over T20 scorelines (`e.g. 184/6 vs 179/8`), **Net Run Rate (`NRR`)** tiebreaker, **Orange Cap** (most runs), **Purple Cap** (most wickets), **Player of the Match** & tactical reason chip (`e.g. "Bumrah's death overs (3/19) choked the chase"`).
7. **Procedural Web Audio Cricket SFX** (`sound.js`): `gavel_tap`, `bid_raise`, `anti_snipe`, `going_once`, `sold`, `unsold`, `bat_crack`, `wicket_roar`, `crowd_cheer`, `whistle`, `champion` + mute persistence.
8. **3 `1080×1920` Share Posters** (`My XI Card`, `Final NRR Table`, `Champions Card`), `NostalogicBridge.claimReward('cricket-auction', 20, ...)` (preserving existing 1st-place-only `20` Won Credits policy, forwarding `roomCode` when in room mode), `sw.js` cache (`nostalogic-cricket-v1`), immutable `vercel.json` headers for `/cricket-auction/images/(crests|stadiums|coaches)/(.*)`, **Vitest suite (`tests/cricket-auction/`)**, and **live browser E2E audit (`≥ 90/100`)**.

### Non-Goals
- No custom backend server or new npm runtime dependencies.
- No mandatory login for joining friends.
- No overseas/local roster restriction (explicitly requested by user).
- No ball-by-ball playable batting minigame (this is an auction + league simulation game).
- Do not touch Goli Fighter or The Super League V2 code.

### Anti-Goals
- Never ship flat text-only player cards or missing/broken image `src=""` elements.
- Never allow two phones to win the same lot or drift on purse/clock.
- Never let a draft end with incomplete squads (automatic end-of-draft safety backfill pass ensures `15/15` balanced `2,000 Cr` ledgers).
- Never exceed `10 MB` total asset weight in `public/cricket-auction/`.

---

## 3. Canonical 10 Global Franchises & Stadiums

| ID | Short Name | Franchise | City | Stadium | Colors |
|---|---|---|---|---|---|
| `f1` | `DHAKA` | **DHAKA STRIKERS** | Dhaka, Bangladesh | Mirpur Thunderdome | `#006A4E` / `#F42A41` |
| `f2` | `LONDON` | **LONDON LORDS** | London, England | The Pavilion Ground | `#1D4ED8` / `#FACC15` |
| `f3` | `MUMBAI` | **MUMBAI TITANS** | Mumbai, India | Marine Drive Arena | `#0284C7` / `#F59E0B` |
| `f4` | `MELBOURNE` | **MELBOURNE KANGAS** | Melbourne, Australia | Southern Cross Colosseum | `#15803D` / `#FDE047` |
| `f5` | `LAHORE` | **LAHORE LIONS** | Lahore, Pakistan | Badshahi Floodlight Park | `#059669` / `#E2E8F0` |
| `f6` | `CAPE TOWN` | **CAPE TOWN CHARGERS** | Cape Town, South Africa | Table Mountain Oval | `#047857` / `#FBBF24` |
| `f7` | `CARIBBEAN` | **CARIBBEAN KINGS** | Bridgetown, West Indies | Island Breeze Oval | `#7C2D12` / `#F97316` |
| `f8` | `DUBAI` | **DUBAI MIRAGE** | Dubai, UAE | Desert Ring Stadium | `#7E22CE` / `#00DCFF` |
| `f9` | `AUCKLAND` | **AUCKLAND HARBOURS** | Auckland, New Zealand | Eden Harbour Park | `#0F172A` / `#94A3B8` |
| `f10` | `COLOMBO` | **COLOMBO ROYALS** | Colombo, Sri Lanka | Ocean Gale Grounds | `#1E3A8A` / `#FB7185` |

*Original fictional coach/director personas (1 per franchise, zero overlap with active players or real likenesses) get bespoke generated art badges:* `Coach Tareq` (Dhaka), `Coach Arthur` (London), `Coach Vikram` (Mumbai), `Coach Lachlan` (Melbourne), `Coach Bilal` (Lahore), `Coach Piet` (Cape Town), `Coach Marcus` (Caribbean), `Coach Zayed` (Dubai), `Coach Hamish` (Auckland), `Coach Rohan` (Colombo).

---

## 4. Cricket Rules & Economy

- **Purse:** `2,000 Cr` per franchise.
- **Squad:** `15` players (`11` Starting XI + `4` Impact Subs).
- **Zero overseas/local limit** (all nationalities freely combinable).
- **Legal Starting XI Law (`formation.js`):**
  - **1–2** Wicketkeepers (`WK`) — strictly at least `1 WK` in XI
  - **3–5** Specialist Batters (`BAT`)
  - **1–4** All-Rounders (`ALL`)
  - **3–5** Bowlers (`BOWL`) — at least `5` bowling options combined (`BOWL + ALL >= 5`)
  - *Preset Balance Shapes:* `Balanced (4-2-4-1)`, `Batting Heavy (5-1-4-1)`, `All-Rounder Pack (3-4-3-1)`, `Pace Battery (3-2-5-1)`.
- **Purse Guard (`purse-guard.js`):**
  - Reserves `(slotsLeft - 1) * 50 Cr` minimum for remaining slots.
  - Enforces **final-slot WK mandate** (`slotsLeft === 1 && wkCount === 0` allows only `WK`) and **role-cap guards** so neither humans nor bots can brick a legal XI (`max 3 WK`, `max 7 BAT`, `max 5 ALL`, `max 7 BOWL`, and ensures `BOWL + ALL` can still reach `5`).
- **Bid Increments:** `+20 Cr`, `+50 Cr`, `+100 Cr` (`basePrice` tiers: `140–160 Cr` marquee `OVR >= 92`, `100–130 Cr` elite `88–91`, `50–90 Cr` core/rising `< 88`).
- **Pace & Anti-Snipe:** Same proven model as Super League V2:
  - `STANDARD`: `12s` open (`18s` marquee, `8s` bench phase), resets to `max(timer, 8s)`, `antiSnipe` at `≤ 4s` (`35s` hard cap).
  - `TURBO`: `7s` open (`10s` marquee, `5s` bench phase), resets to `max(timer, 5s)`, `antiSnipe` at `≤ 3s` (`22s` hard cap).
- **Unsold & Backfill:** Unsold lots don't loop forever; end-of-draft safety backfill fills any remaining slots so all 10 franchises hit `15/15` legal balanced squads (`purse + spent === 2000`).
- **T20 Match Engine (`season-engine.js`):**
  - Team `batPower` (avg top-order/all-rounder `bat` + keeper) vs opponent `bowlPower` (avg `bowl` + all-rounder `bowl`) + home stadium boost (`+2`).
  - Realistic 20-over totals (`115–228` runs, `0–10` wickets, `12.0–20.0` overs). Chasing team wins by wickets or runs (incl. dramatic last-over finishes & `Super Over` tiebreaker if tied!).
  - Updates `pts` (`+2` win / `0` loss), **`NRR` = `(runsFor / oversFaced) - (runsAgainst / oversBowled)`**, **Orange Cap** (runs), **Purple Cap** (wickets), and **Player of the Match** + tactical `reasonChip`.
  - Standings sort: `pts` desc → `nrr` desc → `wins` desc.

---

## 5. Module Structure (`public/cricket-auction/`)

```
public/cricket-auction/
├── index.html                  # Clean shell: Doors, Lobby, Auction, 16:9 Board, Ledger, Season, Champion, Pause/Disconnect overlays
├── styles.css                  # Floodlit stadium neon cricket theme + holographic card foils + sticky mobile dock + true single-screen 16:9 board
├── data/players.js             # Canonical 180-player Global T20 pool (20 WK / 60 BAT / 40 ALL / 60 BOWL, CURRENT + LEGEND eras)
├── images/
│   ├── crests/*.webp           # 10 bespoke franchise crests (256x256 RGBA)
│   ├── stadiums/*.webp         # 10 iconic global floodlit stadiums (1280x720)
│   ├── coaches/*.webp          # 10 original fictional coach badges (360x360)
│   └── players/
│       └── manifest.json       # Empty `{}` on Day 1; drop-in slug->webp pack manifest (zero 404s)
└── js/
    ├── main.js                 # App wiring, URL params (?room=, ?board=1), solo/room router, rewards, shortcuts
    ├── config.js               # 10 franchises, stadiums, coaches, BOT_DIFFICULTIES, PACE_PRESETS, FINISH_HUMOUR, PLAYER_RENDERS drop-in map
    ├── card-art.js             # High-craft holographic SVG role-action player cards + drop-in WebP loader
    ├── formation.js            # Pure T20 XI builder (WK/BAT/ALL/BOWL law + 5 bowling options) & swaps
    ├── purse-guard.js          # Pure 2,000 Cr purse guard & exact ledger reconciliation
    ├── auction-engine.js       # Pure auction state machine (reused pattern from Super League V2)
    ├── season-engine.js        # Pure 9-round T20 match sim, Super Over, NRR, Orange/Purple Cap, verdicts
    ├── room-sync.js            # Host-authoritative Supabase Realtime Broadcast protocol (topic: realtime:ccl:<CODE>)
    ├── sound.js                # Procedural Web Audio cricket SFX (gavel, bat_crack, wicket_roar, anti_snipe, sold, crowd_cheer, champion)
    ├── poster-renderer.js      # 1080x1920 9:16 exporters (My XI, Final NRR Table, Champions Card)
    └── ui/
        ├── doors-lobby.js
        ├── auction-view.js
        ├── board-view.js       # True single-screen 16:9 TV layout fitting 1280x800 without scroll
        ├── ledger-view.js
        ├── season-view.js
        └── champion-view.js
```

---

## 6. Verification & Acceptance Gate

1. **Assets:** All 30 generated images (`10` crests + `10` stadiums + `10` coaches) exist as `.webp`, zero source PNGs left behind, total `public/cricket-auction/` size **`≤ 10 MB`**.
2. **Vitest Suite (`tests/cricket-auction/`):**
   - `asset-manifest.test.js` — 180 players valid (`20 WK / 60 BAT / 40 ALL / 60 BOWL`), 10 franchises/stadiums/coaches exist as `.webp`, `images/players/manifest.json` valid JSON, `≤ 10 MB`.
   - `formation-and-purse.test.js` — XI law (`min 1 WK`, `min 5 bowling options`, `3–5 BAT`, `3–5 BOWL`), legal/illegal swaps, `2,000 Cr` exact ledger reconciliation.
   - `auction-engine.test.js` — pace presets, anti-snipe, hard cap, `chill < rival < ruthless` bots, all-pass safety backfill (`15/15` balanced).
   - `season-engine.test.js` — 9 unique rounds (45 matches), realistic T20 scorelines, Super Over resolution, NRR math & tiebreak, Orange/Purple Cap, strength sanity (`94` XI beats `78` XI `> 80%`).
   - `room-sync.test.js` — simultaneous conflicting `bidSeq` arbitration, reconnect seat reclamation, late-joiner & `?board=1` seatless spectator, host pause & rematch.
3. **Repo Gate:** `npm test` green, `npm run lint` `0` errors, `npm run build` clean.
4. **Live Browser E2E Audit (`1280×800`, `390×844`, & Live Room + QR):** `0` JS errors, `0` broken images, true single-screen `16:9` TV Board (`1280×800` fits with no scroll!), sticky mobile bid dock, strict player score **`≥ 90 / 100`**.
