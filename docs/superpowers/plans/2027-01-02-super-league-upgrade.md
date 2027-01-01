# The Super League Upgrade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild The Super League (`public/superleague/`) to Goli Fighter's `90+/100` bar with **`≤ 15 MB`** WebP assets (down from `385.83 MB`), modular Node-testable ES engines, real-time host-authoritative Supabase Broadcast multiplayer (`Phones + Optional Big Screen Board`), procedural Web Audio, solo difficulty/pace, honest `/api/leads` handling, a Vitest suite, and full desktop + mobile E2E certification.

**Architecture:** Replace the `3,426`-line IIFE `public/superleague/app.js` with clean ES modules under `public/superleague/js/`. Pure domain engines (`formation`, `purse-guard`, `auction-engine`, `season-engine`, `room-sync`, `leads`) have zero DOM dependencies so Vitest imports and tests them directly in Node. Live multiplayer reuses canonical zero-dependency copies of Goli Fighter's Phoenix WebSocket client and QR encoder placed at `public/js/realtime-channel.js` and `public/js/qr-canvas.js` (leaving Goli Fighter untouched).

**Tech Stack:** Vanilla ES Modules, HTML/CSS (`100dvh`, responsive Phone `390×844` / Desktop `1280×800` / Big Screen `1920×1080`), Web Audio API, HTML5 Canvas (`1080×1920` posters), Supabase Realtime Broadcast (`vsn=1.0.0`), Python Pillow (one-time WebP asset pipeline), Vitest, oxlint, Vite, Vercel.

**Spec:** [docs/superpowers/specs/2027-01-02-super-league-upgrade-design.md](../specs/2027-01-02-super-league-upgrade-design.md)

---

## Global Constraints

- **Asset budget:** Total `public/superleague/` disk size **`≤ 15 MB`** (down from `385.83 MB`), zero leftover source `.png` duplicates in `player-renders/`, `stadiums/`, `coaches/`, `club-crests/`.
- **Zero new npm runtime dependencies** for multiplayer, QR codes, or audio.
- **Zero login required** for friends joining live rooms via 6-character code or QR deep link (`?room=CODE`).
- **Preserve core canon:** 180-player dataset (`public/superleague/data/players.js`), 10 parody clubs, 2,000 pts purse, 15-man squads (1 GK, 3–5 DEF, 3–5 MID, 1–4 FWD + bench), 9-round season, 3 `1080×1920` share posters, and `NostalogicBridge.claimReward('superleague', ...)` on completion when signed in.
- **No eager loading of all 180 player renders on boot:** preload only current lot + next 3 on-deck lots.
- **Leave Goli Fighter completely untouched** (`public/js/realtime-channel.js` and `public/js/qr-canvas.js` are canonical copies, not moved imports).
- **Honest error states:** Never display `"LEAGUE REQUEST TRANSMITTED"` when `POST /api/leads` fails or returns non-2xx.
- **Shell:** Windows PowerShell 5.1 (no `&&`/`||`; use `;` and check `$LASTEXITCODE`).
- **Verification gate before finish:** `npm test` green, `npm run lint` `0` errors, `npm run build` clean, live browser E2E audit (Desktop `1280×800`, Mobile `390×844`, and 2-tab Host/Board + Guest room) **`≥ 90/100`**, `0` console errors, `0` failed network requests.

## Review Focus

1. **Simultaneous conflicting bids in a live room** — Two guests tap `+50` on the same lot at the same millisecond; host must accept only the first valid bid, reject the second (`bid_rejected` with reason `"Outbid — refresh amount"`), and keep every client on the exact same `bidSeq`, `currentBid`, and `bidderId`. *(Pinned in Task 6 `room-sync.test.js`)*
2. **Stale / out-of-order broadcast packets & reconnecting guests** — A guest loses mobile data mid-lot and returns with an older `seq` cached; `welcome_snapshot` / `state_snapshot` must reclaim their original club seat and overwrite stale local state while ignoring packets with `seq < currentSeq`. *(Pinned in Task 6 `room-sync.test.js`)*
3. **All clubs passing on filler lots until queue exhaustion** — When the 180-player queue ends with clubs under 15 players (or missing a GK), the auction must run an end-of-draft safety backfill pass so every club finishes with a legal 15-man squad and exact `purse + sum(boughtPrice) === 2000`. *(Pinned in Task 4 `auction-engine.test.js`)*
4. **Late-joining phone or separate TV opening `?room=CODE&board=1` mid-auction** — Must enter as a seatless read-only spectator/Big Screen display without consuming a club slot, altering bots, or showing host controls. *(Pinned in Task 6 `room-sync.test.js`)*
5. **`POST /api/leads` returning HTTP 500 or throwing `TypeError: Failed to fetch`** — Must save the inquiry to `localStorage` (`sl_pending_leads_v1`) and return `{ status: 'saved_offline', refCode }` instead of claiming server transmission. *(Pinned in Task 7 `leads.test.js`)*

---

## File Structure

| File | Responsibility |
|---|---|
| `public/js/realtime-channel.js` | Canonical copy of zero-dependency Phoenix v1 Supabase Realtime Broadcast client |
| `public/js/qr-canvas.js` | Canonical copy of zero-dependency QR encoder & canvas renderer |
| `public/superleague/images/**/*.webp` | Resized WebP assets replacing 215 oversized PNGs (`≤ 15 MB` total) |
| `public/superleague/js/config.js` | 10 clubs, coaches, stadiums (`.webp`), difficulty & pace presets, `FINISH_HUMOUR`, `PLAYER_RENDERS` `.webp` slug map |
| `public/superleague/js/data.js` | `getPlayerImageUrl()`, `getClubCrestUrl()`, `getCoachUrl()`, `getStadiumUrls()`, `preloadNextLots()` |
| `public/superleague/js/formation.js` | Pure `buildTacticalFormation()`, `validateSwap()`, `applySquadSwap()`, `LEGAL_FORMATIONS` |
| `public/superleague/js/purse-guard.js` | Pure `getPurseGuardInfo()`, `reconcileClubLedger()` (`purse + spent === 2000`) |
| `public/superleague/js/auction-engine.js` | Pure `createAuctionState()`, `openNextLot()`, `placeBid()`, `passLot()`, `tickClock()`, `pickBotBid()`, `resolveLot()`, `backfillIncompleteSquads()`, `simulateToEnd()`, `applyPacePreset()`, `createSnapshot()` |
| `public/superleague/js/season-engine.js` | Pure `generateRoundRobinSchedule()`, `simulateMatch()`, `computeStandings()`, `getGoldenBootLeaders()`, `getFinishVerdict()` |
| `public/superleague/js/room-sync.js` | Host-authoritative Supabase Realtime Broadcast coordinator (`createRoomController()`), lobby seat claiming, `bidSeq` ordering, reconnect resync, seatless `?board=1` spectator, presence pings, host pause & rematch |
| `public/superleague/js/sound.js` | Procedural Web Audio SFX (`gavel_tap`, `bid_raise`, `anti_snipe`, `going_once`, `sold`, `unsold`, `whistle`, `goal`, `champion`) + mute persistence |
| `public/superleague/js/poster-renderer.js` | `1080×1920` Canvas exporters (`renderSquadCard`, `renderTableCard`, `renderChampionsCard`) using WebP renders |
| `public/superleague/js/leads.js` | Honest `submitLeagueLead()` (`POST /api/leads` checking `res.ok` + `localStorage` fallback queue) |
| `public/superleague/js/main.js` | App bootstrap, URL params (`?room=`, `?board=1`), state wiring, screen router, reward bridge, pause & rematch shortcuts |
| `public/superleague/js/ui/doors-lobby.js` | Three Doors, QR share modal, live club-claiming lobby, difficulty & pace controls, Big Screen launcher |
| `public/superleague/js/ui/auction-view.js` | Phone-first bidding console, sticky mobile bid dock, live ticker, squad drawer, host controls & Pause overlay |
| `public/superleague/js/ui/board-view.js` | Full-bleed `16:9` Big Screen Auctioneer Board (`?board=1` or toggle) with QR pill & optional host bar |
| `public/superleague/js/ui/ledger-view.js` | Post-draft 10-club purse reconciliation + formation selector + starter/bench swap agency |
| `public/superleague/js/ui/season-view.js` | 9-round spotlight fixture, simultaneous matches, standings, Golden Boot, host/guest progression gating |
| `public/superleague/js/ui/champion-view.js` | Verdict hero, `9:16` Share Studio, viral share, rematch, honest league inquiry form |
| `public/superleague/index.html` | Clean shell (no `#screen-splash`, no `#screen-shelf`, no `#modal-notify-overlay`) + ES module entry `js/main.js` |
| `public/superleague/styles.css` | Design system + responsive Phone `390×844` sticky dock + Desktop `1280×800` + Big Screen `16:9` Board styles |
| `public/superleague/app.js` | **Deleted** after Task 11 replaces it |
| `vercel.json` | Add `/superleague/images/(.*)` immutable `Cache-Control` header |
| `public/sw.js` | Add `SUPERLEAGUE_CACHE_NAME = 'nostalogic-superleague-v1'` (`cacheFirst` images, `staleWhileRevalidate` shell/JS/CSS) |
| `tests/superleague/*.test.js` | 6 focused Vitest suites verifying assets, formation/purse, auction, room sync, season, and leads |

---

### Task 1: Asset Optimization Pipeline (PNG → WebP, `385.83 MB` → `≤ 15 MB`) & Asset Manifest Test

**Files:**
- Modify: `public/superleague/images/**` (convert all PNGs → WebP, remove original PNGs)
- Create: `public/superleague/js/config.js`
- Create: `public/superleague/js/data.js`
- Modify: `vercel.json`
- Modify: `public/sw.js`
- Test: `tests/superleague/asset-manifest.test.js`

**Interfaces:**
- Produces:
  - `config.js`: `STADIUMS`, `INITIAL_CLUBS`, `COACH_RENDERS`, `STADIUM_RENDERS`, `PLAYER_RENDERS` (all `.webp` relative paths), `BOT_DIFFICULTIES`, `PACE_PRESETS`, `FINISH_HUMOUR`, `LEGAL_FORMATIONS`
  - `data.js`: `getPlayerImageUrl(player)`, `getClubCrestUrl(club)`, `getCoachUrl(club)`, `getStadiumUrls(stadiumName)`, `preloadNextLots(players, startIdx, count = 4)`

- [ ] **Step 1: Write the failing test `tests/superleague/asset-manifest.test.js`**
  - Assert every one of the 180 players in `public/superleague/data/players.js` maps via `PLAYER_RENDERS` to an existing `.webp` file in `public/superleague/images/player-renders/`.
  - Assert all 10 clubs' `crest` and `coach` paths and all 10 stadiums' `exterior`/`interior` paths end in `.webp` and exist on disk.
  - Assert zero `.png` files remain inside `player-renders/`, `stadiums/`, `coaches/`, `club-crests/`.
  - Assert total recursive byte size of `public/superleague/` is `<= 15 * 1024 * 1024` (15 MB).
- [ ] **Step 2: Run Vitest to verify it fails**
  - Run: `npx vitest run tests/superleague/asset-manifest.test.js`
  - Expected: FAIL (missing `config.js` / `.png` files still present / `> 15 MB`).
- [ ] **Step 3: Convert all Super League PNGs to resized WebP using Python Pillow**
  - `player-renders/*.png` → max `480×960`, WebP `quality=82, method=6`
  - `stadiums/*.png` → max `1280×853`, WebP `quality=82, method=6`
  - `coaches/*.png` → max `480×720`, WebP `quality=82, method=6`
  - `club-crests/*.png` → max `256×256` RGBA preserved, WebP `quality=90, method=6`
  - `nostalogic-logo.png` → max `256×256` WebP `quality=90, method=6`
  - Verify exact file counts (`180` players, `14` stadiums, `10` coaches, `10` crests, `1` logo) before deleting the source PNGs.
- [ ] **Step 4: Create `public/superleague/js/config.js` and `public/superleague/js/data.js`**
  - Copy canonical `STADIUMS`, `INITIAL_CLUBS`, `COACH_RENDERS`, `STADIUM_RENDERS`, `PLAYER_RENDERS`, `FINISH_HUMOUR` using `./images/.../*.webp` relative paths.
  - Define `BOT_DIFFICULTIES`: `{ chill: { label: 'CHILL', ceilingMult: 0.65, snipeProb: 0.15, cadenceMs: [1200, 2600] }, rival: { label: 'RIVAL', ceilingMult: 1.0, snipeProb: 0.35, cadenceMs: [800, 2200] }, ruthless: { label: 'RUTHLESS', ceilingMult: 1.32, snipeProb: 0.65, cadenceMs: [550, 1500] } }`.
  - Define `PACE_PRESETS`: `{ standard: { label: 'STANDARD', openSec: 12, marqueeOpenSec: 18, benchOpenSec: 8, resetSec: 8, antiSnipeThresholdSec: 4, hardCapSec: 35 }, turbo: { label: 'TURBO', openSec: 7, marqueeOpenSec: 10, benchOpenSec: 5, resetSec: 5, antiSnipeThresholdSec: 3, hardCapSec: 22 } }`.
  - Implement `preloadNextLots(players, startIdx, count = 4)` with a bounded in-memory `Set` cache so only upcoming lots fetch over the network.
- [ ] **Step 5: Update `vercel.json` and `public/sw.js`**
  - Add `/superleague/images/(.*)` header `Cache-Control: public, max-age=31536000, immutable` in `vercel.json`.
  - Add `SUPERLEAGUE_CACHE_NAME = 'nostalogic-superleague-v1'` to `ACTIVE_CACHES` in `public/sw.js` (`cacheFirst` for `/superleague/images/`, `staleWhileRevalidate` for `/superleague/`, `/superleague/index.html`, `/superleague/js/`, `/superleague/styles.css`, `/superleague/data/`).
- [ ] **Step 6: Run `npx vitest run tests/superleague/asset-manifest.test.js`**
  - Expected: PASS (and print new total MB).
- [ ] **Step 7: Commit**
  - `git add public/superleague/images public/superleague/js/config.js public/superleague/js/data.js vercel.json public/sw.js tests/superleague/asset-manifest.test.js`
  - `git commit -m "perf(superleague): convert 215 PNGs to resized WebP, add config/data modules & cache headers"`

---

### Task 2: Copy Shared Zero-Dependency Realtime & QR Modules

**Files:**
- Create: `public/js/realtime-channel.js` (copied from `public/goli-fighter/js/realtime-channel.js`)
- Create: `public/js/qr-canvas.js` (copied from `public/goli-fighter/js/qr-canvas.js`)

**Interfaces:**
- Produces:
  - `public/js/realtime-channel.js`: `createRealtimeChannel({ topic, url?, apiKey?, WebSocketImpl?, onEvent?, onStatus?, heartbeatMs? })`
  - `public/js/qr-canvas.js`: `renderQrToCanvas(canvas, text, opts?)`

- [ ] **Step 1: Copy `realtime-channel.js` and `qr-canvas.js` into `public/js/`** (do not modify `public/goli-fighter/`).
- [ ] **Step 2: Verify exports load cleanly in Node**
  - Run: `node -e "import('./public/js/realtime-channel.js').then(m => { console.log('rt:', typeof m.createRealtimeChannel); }); import('./public/js/qr-canvas.js').then(m => { console.log('qr:', typeof m.renderQrToCanvas); })"`
  - Expected: `rt: function` and `qr: function`.
- [ ] **Step 3: Commit**
  - `git commit -m "chore(platform): add canonical shared realtime-channel and qr-canvas modules"`

---

### Task 3: Pure Formation & Purse Guard Engines (TDD)

**Files:**
- Create: `public/superleague/js/formation.js`
- Create: `public/superleague/js/purse-guard.js`
- Test: `tests/superleague/formation-and-purse.test.js`

**Interfaces:**
- Produces:
  - `formation.js`: `buildTacticalFormation(squad, preferredFormation = null)`, `getLegalFormations(squad)`, `applySquadSwap(club, starterName, benchName)` → `{ ok, reason?, club? }`
  - `purse-guard.js`: `getPurseGuardInfo(club, proposedLot)` → `{ allowed, maxBid, reason, reserveNeeded, slotsLeft }`, `reconcileClubLedger(club)` → `{ startingPurse: 2000, spent, remaining, balanced, squadSize, legalXI }`

- [ ] **Step 1: Write failing tests in `tests/superleague/formation-and-purse.test.js`**
  - Verify `buildTacticalFormation()` returns 1 GK + 10 outfielders (`3–5` DEF, `3–5` MID, `1–4` FWD) + segregated `bench` on both balanced and skewed 15-player squads.
  - Verify preferred legal formation is honored, illegal preferred formation falls back cleanly.
  - Verify `applySquadSwap()` enforces GK-for-GK rule and legal formation counts (`DEF 3–5`, `MID 3–5`, `FWD 1–4`), rejecting illegal swaps with a clear `reason`.
  - Verify `getPurseGuardInfo()` reserves `(slotsLeft - 1) * 65` pts, enforces final-slot GK mandate when `gkCount === 0 && slotsLeft === 1`, and rejects `15/15` full squads.
  - Verify `reconcileClubLedger()` reports `balanced: true` when `purse + sum(boughtPrice) === 2000` and `balanced: false` if mutated off by 1 pt.
- [ ] **Step 2: Run Vitest to verify failure**
  - Run: `npx vitest run tests/superleague/formation-and-purse.test.js`
  - Expected: FAIL.
- [ ] **Step 3: Implement `formation.js` and `purse-guard.js`** (pure ESM, no DOM/global `state` coupling).
- [ ] **Step 4: Run Vitest to verify PASS**.
- [ ] **Step 5: Commit**
  - `git commit -m "feat(superleague): extract pure formation builder and purse guard engines"`

---

### Task 4: Pure Auction Engine (TDD)

**Files:**
- Create: `public/superleague/js/auction-engine.js`
- Test: `tests/superleague/auction-engine.test.js`

**Interfaces:**
- Consumes: `config.js` (`BOT_DIFFICULTIES`, `PACE_PRESETS`), `purse-guard.js` (`getPurseGuardInfo`)
- Produces:
  - `createAuctionState({ clubs, players, pace = 'standard', botDifficulty = 'rival', rng = Math.random, humanClubIds = [] })`
  - `openNextLot(state)` → `{ state, finished, lot }`
  - `placeBid(state, { clubId, amount, isHuman = false, nowMs = Date.now() })` → `{ ok, reason?, antiSnipe?, event? }`
  - `passLot(state, { clubId })` → `{ ok, reason?, expressLane?, allPassed? }`
  - `tickClock(state)` → `{ sold?, goingOnce?, quickClose?, unsold? }`
  - `pickBotBid(state)` → `{ clubId, amount } | null` (uses `BOT_DIFFICULTIES[state.botDifficulty]`)
  - `resolveLot(state)` → `{ sold, winnerId?, price?, lot, finished? }`
  - `backfillIncompleteSquads(state)` → guarantees every club has 15 players (incl. at least 1 GK if available) at base price
  - `simulateToEnd(state)` → finishes draft cleanly with `15/15` legal squads and balanced `2,000 pts` ledgers

- [ ] **Step 1: Write failing tests in `tests/superleague/auction-engine.test.js`**
  - Strict bid increment math: opening bid `>= basePrice` (first raise `+20` on `140` bids `160` when already open, or `basePrice` opening if configured — preserve existing P1-1 rule!).
  - Pace presets: `standard` opens `12s` / `18s` marquee / `8s` bench, resets to `max(timer, 8s)`, triggers `antiSnipe: true` when bid lands with `≤ 4s` left; `turbo` opens `7s` / `10s` marquee / `5s` bench, resets to `5s`, triggers `antiSnipe: true` at `≤ 3s`.
  - Hard cap: `lotHardCapSeconds` (`35s` standard / `22s` turbo) forces `goingOnce` / close even during furious bidding wars.
  - Bot difficulty scaling: over identical seeded lots, average winning bid ceiling strictly satisfies `chill < rival < ruthless`.
  - All-pass / queue-exhaustion review focus test: passing on every lot across the 180-player queue invokes `backfillIncompleteSquads()`, leaving all 10 clubs at `15/15` players with `reconcileClubLedger(c).balanced === true`.
  - `simulateToEnd()` produces 10 legal 15-man squads with balanced ledgers in `< 50ms`.
- [ ] **Step 2: Run Vitest to verify failure**.
- [ ] **Step 3: Implement `auction-engine.js`** (100% pure, deterministic with injectable `rng`).
- [ ] **Step 4: Run Vitest to verify PASS**.
- [ ] **Step 5: Commit**
  - `git commit -m "feat(superleague): add pure auction engine with anti-snipe, pace, difficulty & backfill"`

---

### Task 5: Pure Season Engine (TDD)

**Files:**
- Create: `public/superleague/js/season-engine.js`
- Test: `tests/superleague/season-engine.test.js`

**Interfaces:**
- Consumes: `config.js` (`FINISH_HUMOUR`), `formation.js` (`buildTacticalFormation`)
- Produces:
  - `generateRoundRobinSchedule(clubs, rng = Math.random)` → 9 rounds × 5 matches (each club plays 9 unique opponents)
  - `simulateMatch(match, clubs, goldenBoot, rng = Math.random, focusClubId = null)` → updates `homeScore`, `awayScore`, `scorers` (subs strictly `min >= 65` tagged `(sub)`), `reasonChip`
  - `simulateRound(seasonState, clubs, rng = Math.random, focusClubId = null)`
  - `computeStandings(clubs, rounds)` → sorted by `pts`, `gd`, `gf`
  - `getGoldenBootLeaders(goldenBoot, limit = 5)`
  - `getFinishVerdict(position, row, managerName)` → `{ position, headline, subline, humour, badge }`

- [ ] **Step 1: Write failing tests in `tests/superleague/season-engine.test.js`**
  - 9-round round-robin produces 45 unique fixtures (every club plays 9 distinct opponents).
  - Strongest XI (`avg ~94`) beats weakest XI (`avg ~80`) decisively across 200 seeded simulations (strength sanity check).
  - Substitute scorers strictly have `isSub: true` and `minute >= 65`.
  - Standings sort tiebreak: equal points breaks on `gd`, then `gf`.
  - `getFinishVerdict()` returns distinct `FINISH_HUMOUR` line for positions `1..10`.
- [ ] **Step 2: Run Vitest to verify failure**.
- [ ] **Step 3: Implement `season-engine.js`**.
- [ ] **Step 4: Run Vitest to verify PASS**.
- [ ] **Step 5: Commit**
  - `git commit -m "feat(superleague): extract pure round-robin season engine and verdict builder"`

---

### Task 6: Host-Authoritative Live Room Sync (`room-sync.js`, TDD)

**Files:**
- Create: `public/superleague/js/room-sync.js`
- Test: `tests/superleague/room-sync.test.js`

**Interfaces:**
- Consumes: `public/js/realtime-channel.js` (`createRealtimeChannel`), `auction-engine.js`, `season-engine.js`, `formation.js`
- Produces:
  - `generateRoomCode(rng = Math.random)` (6 chars from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`)
  - `createRoomController({ role, roomCode, clientToken, displayName, isBoardSpectator = false, channelFactory = createRealtimeChannel, storage, nowFn, onState, onEvent, onStatus })`
  - Host methods: `startLobby()`, `claimClub(clubId, stadium)`, `setRoomOptions({ pace, botDifficulty })`, `startAuction()`, `setPaused(flag)`, `simCurrentLot()`, `simDraftToEnd()`, `kickoffSeason()`, `simNextRound()`, `autoSimSeason()`, `triggerRematch()`
  - Guest methods: `joinRoom()`, `claimClub(clubId, stadium)`, `toggleReady()`, `sendBid(lotIndex, amount)`, `sendPass(lotIndex)`, `requestSwap(starterName, benchName)`, `requestFormation(name)`, `continueSoloFromSnapshot()`
  - Wire envelope: `{ type, roomCode, seq, ts, payload }` on topic `realtime:sl:<ROOM_CODE>`

- [ ] **Step 1: Write failing tests in `tests/superleague/room-sync.test.js`** using an in-memory fake `BroadcastChannel` bus connecting 1 host + 2 guests + 1 seatless `?board=1` spectator:
  - Lobby club claiming prevents two guests from grabbing the same club; `1 human + 9 bots` can start cleanly.
  - **Simultaneous conflicting bids:** Guest A & Guest B both send `place_bid` (`amount: 160`) on `lotIndex: 0`; host accepts Guest A (`bid_accepted`, `bidSeq: 1`), rejects Guest B (`bid_rejected` reason), and all clients converge on identical state.
  - **Anti-snipe broadcast:** late bid at `timer = 3` broadcasts `antiSnipe: true`.
  - **Reconnect + stale packet immunity:** Guest A disconnects, misses 2 bids, receives an out-of-order older `seq`, ignores it, sends `join_request` with original `clientToken`, receives `welcome_snapshot` reclaiming exact club seat & latest `bidSeq`.
  - **Late-joining new `clientToken` & `?board=1` spectator:** admitted as read-only spectator (`0` club slots consumed), host-only commands (`startAuction`, `kickoffSeason`, `setPaused`, `triggerRematch`) ignored when sent by non-host.
  - **Guest agency on Ledger:** owner can `request_swap` for their own club, rejected for another player's club.
  - **Host pause & rematch:** `host_pause` broadcasts cleanly; `rematch` resets draft while preserving all human lobby seats.
  - **Host disconnect watchdog:** guest receives `hostDisconnected: true` after `> 12s` silence and `continueSoloFromSnapshot()` returns a clean local fork.
- [ ] **Step 2: Run Vitest to verify failure**.
- [ ] **Step 3: Implement `room-sync.js`** cleanly with monotonic `seq`, `presence_ping`/`presence_pong` (`8s` offline auto-pass so a dropped phone never stalls friends), and zero DOM coupling.
- [ ] **Step 4: Run Vitest to verify PASS**.
- [ ] **Step 5: Commit**
  - `git commit -m "feat(superleague): add host-authoritative Supabase Realtime room-sync protocol"`

---

### Task 7: Procedural Audio, Poster Renderer & Honest Leads Module

**Files:**
- Create: `public/superleague/js/sound.js`
- Create: `public/superleague/js/poster-renderer.js`
- Create: `public/superleague/js/leads.js`
- Test: `tests/superleague/leads.test.js`

**Interfaces:**
- Produces:
  - `sound.js`: `sfx` (`unlock()`, `play(type, opts?)`, `isMuted()`, `setMuted(flag)`, `toggleMute()`) supporting `gavel_tap`, `bid_raise`, `anti_snipe`, `going_once`, `sold`, `unsold`, `whistle`, `goal`, `champion`.
  - `poster-renderer.js`: `exportPoster(type, { club, clubs, standings, goldenBoot, finishVerdict, managerName })` (`type`: `'squad' | 'table' | 'champions'`) rendering `1080×1920` Canvas with WebP images.
  - `leads.js`: `submitLeagueLead(payload, { fetchFn, storage })` → `{ status: 'transmitted' | 'saved_offline', refCode, error? }`.

- [ ] **Step 1: Write failing test `tests/superleague/leads.test.js`**
  - `fetchFn` returns `{ ok: true, json: async () => ({ ok: true }) }` → returns `{ status: 'transmitted', refCode: /^REF-SL-/ }`.
  - `fetchFn` returns `{ ok: false, status: 500 }` → saves entry to `sl_pending_leads_v1` in storage and returns `{ status: 'saved_offline', refCode }`.
  - `fetchFn` rejects (`TypeError: Failed to fetch`) → saves entry to `sl_pending_leads_v1` and returns `{ status: 'saved_offline', refCode }`.
  - Missing name/phone throws validation error without calling `fetchFn`.
- [ ] **Step 2: Run Vitest to verify failure**.
- [ ] **Step 3: Implement `leads.js`, `sound.js`, and `poster-renderer.js`** (migrating the 3 crisp `1080×1920` card layouts from `app.js` lines 2761–3226 onto `.webp` paths).
- [ ] **Step 4: Run Vitest to verify PASS**.
- [ ] **Step 5: Commit**
  - `git commit -m "feat(superleague): add procedural Web Audio SFX, 9:16 WebP poster renderer & honest leads client"`

---

### Task 8: Clean HTML Shell, Responsive CSS (Phone Sticky Dock + Desktop + Big Screen `16:9` Board)

**Files:**
- Modify: `public/superleague/index.html`
- Modify: `public/superleague/styles.css`

**Design details pinned by spec:**
- Delete unused `#screen-splash`, stale `#screen-shelf` (`SUPER CUP` / `LIVE AUCTION` "WARMING UP"), and orphaned `#modal-notify-overlay`.
- Wire `<script type="module" src="./js/main.js"></script>` (removing old `app.js` tag).
- Add:
  - Difficulty (`CHILL | RIVAL | RUTHLESS`) & Pace (`STANDARD | TURBO`) pill selectors in Lobby/Doors.
  - QR pairing box inside Lobby + copy-link (`?room=CODE`) button + **`📺 BIG SCREEN BOARD`** button.
  - **Sticky bottom bidding dock** on mobile `390×844` (`+20`, `+50`, `+100`, `PASS`, `SQUAD`) with `100dvh` & `env(safe-area-inset-bottom)` and zero horizontal overflow.
  - Dedicated `#screen-board` full-bleed `16:9` Auctioneer Board layout (left giant player render + on-deck strip, center stadium interior backdrop + pulsing gavel countdown ring + crest/coach leading bid, right live bid ticker + 10-club purse strip + corner QR `SCAN TO BID`, bottom host bar when host).
  - Full-viewport `#pauseOverlay` (`position: fixed; inset: 0; z-index: 95`) and `#hostDisconnectOverlay` (`Continue Solo` button after 12s).
  - Header mute toggle (`🔊 SFX`) and `MENU` button.
- Ensure crisp contrast and readable type on both `390×844` and `1280×800`.

- [ ] **Step 1: Update `public/superleague/index.html`** with clean semantic screens (`screen-doors`, `screen-lobby`, `screen-auction`, `screen-board`, `screen-ledger`, `screen-season`, `screen-champion`, modals & overlays).
- [ ] **Step 2: Update `public/superleague/styles.css`** adding mobile sticky bid dock, `100dvh`, Big Screen Board `16:9` grid, anti-snipe pulse animations, pause/disconnect overlays, and responsive fixes.
- [ ] **Step 3: Commit**
  - `git commit -m "feat(superleague): clean HTML shell, mobile sticky bid dock & Big Screen Board styles"`

---

### Task 9: Focused UI View Modules (`public/superleague/js/ui/*.js`)

**Files:**
- Create: `public/superleague/js/ui/doors-lobby.js`
- Create: `public/superleague/js/ui/auction-view.js`
- Create: `public/superleague/js/ui/board-view.js`
- Create: `public/superleague/js/ui/ledger-view.js`
- Create: `public/superleague/js/ui/season-view.js`
- Create: `public/superleague/js/ui/champion-view.js`

- [ ] **Step 1: Implement all 6 focused UI modules** keeping each clean, XSS-safe (escape user display names/manager strings!), and driven strictly by snapshots & callbacks from `main.js`:
  - `doors-lobby.js`: Play Solo, Create Room, Join Room (validates 6-char code), QR canvas via `renderQrToCanvas`, Copy Invite Link, live club-claiming grid with human connected dots + bot badge, Ready button, Difficulty/Pace toggles, Big Screen launcher.
  - `auction-view.js`: active lot card with `.webp` render, `ON DECK` strip calling `preloadNextLots`, gavel timer + `ANTI-SNIPE` / `GOING ONCE` / `QUICK-CLOSE` banners, live bid ticker, purse guard readout, sticky mobile bid dock, spectator read-only banner when watching, `SIM LOT`/`SIM DRAFT` (host/solo only), Squad modal, toast.
  - `board-view.js`: full-bleed TV auctioneer board using stadium interior `.webp` backdrop, giant player render, coach avatar & club crest of current leader, pulsing gavel countdown, live bid ticker, 10-club purse/squad strip, corner QR code, optional host controls bar (`PAUSE`, `TURBO/STD`, `SIM LOT`, `EXIT BOARD`).
  - `ledger-view.js`: 10-club tab bar, exact `2,000 pts` single-point reconciliation card, formation picker & starter/bench swap agency (enabled for own club in rooms, all user clubs in solo), host-only `KICKOFF` (guests see `"Waiting for host to kickoff..."`).
  - `season-view.js`: spotlight fixture card with stadium backdrop, simultaneous matches, standings table, Golden Boot race, host-only `SIM TO NEXT ROUND` / `AUTO-SIM SEASON` / `VIEW CHAMPION MOMENT`.
  - `champion-view.js`: finish verdict hero + humour line, 3 `9:16` poster download buttons, viral share, `START REMATCH ↺`, honest league inquiry form using `leads.js` (`transmitted` vs `saved_offline` messaging!).
- [ ] **Step 2: Commit**
  - `git commit -m "feat(superleague): add modular UI views for doors, lobby, phone bid, board, ledger, season & champion"`

---

### Task 10: Entry Point `main.js`, Delete Legacy `app.js`, Full Gate Verification

**Files:**
- Create: `public/superleague/js/main.js`
- Delete: `public/superleague/app.js`

- [ ] **Step 1: Implement `public/superleague/js/main.js`** wiring:
  - URL params `?room=XXXXXX` (auto-joins room on load) and `?board=1` (enters seatless Big Screen Board when combined with `?room=`, or toggles Board locally).
  - Solo mode via the exact same pure engines (`auction-engine`, `season-engine`, `formation`) with persisted `sl_bot_difficulty_v1`, `sl_pace_v1`, `sl_muted_v1`.
  - Live room mode via `createRoomController()`.
  - `Esc` pause toggle & `Enter`/`Space` rematch shortcut on Champion screen.
  - `NostalogicBridge.claimReward('superleague', ...)` on season completion when signed in (forwarding `roomCode` if in room mode).
  - Audio unlock on first pointer/key gesture.
- [ ] **Step 2: Delete `public/superleague/app.js`**.
- [ ] **Step 3: Run full verification gate**
  - Run: `npm test; if ($LASTEXITCODE -eq 0) { npm run lint }; if ($LASTEXITCODE -eq 0) { npm run build }`
  - Expected: ALL Vitest suites green (`11` Goli + `6` Super League = `17` test files), `0` oxlint errors, clean `vite build`.
- [ ] **Step 4: Commit**
  - `git commit -m "feat(superleague): wire modular main.js entry point and retire legacy 3,426-line app.js"`

---

### Task 11: Live Browser E2E Audit (`1280×800`, `390×844`, & 2-Tab Room + Board)

- [ ] **Step 1: Start `npx vite preview --port 4173 --strictPort --host 127.0.0.1`**.
- [ ] **Step 2: Run full browser E2E audit via `browser` subagent (`Model: "flash"`):**
  - Desktop `1280×800`: Doors → Solo (`RUTHLESS` + `TURBO`) → auction lot + bidding + sound toggle + pause → `SIM TO END OF DRAFT` → Ledger swap + balanced `2,000 pts` → 9-round season → Champion screen + `9:16` poster export + honest offline lead form check + `Enter` rematch.
  - Mobile `390×844`: verify sticky bid dock stays thumb-reachable, zero horizontal overflow, legible player cards & crests, clean QR/Join UI.
  - Live Room + Big Screen Board: Create room → verify QR & 6-char code → toggle **Big Screen Board** (`?board=1`) → verify full-bleed `16:9` layout, stadium backdrop, QR corner pill, host bar.
  - Check **0 JS errors**, **0 broken images**, **total asset transfer on boot `< 1 MB`** (down from `~330 MB`!).
  - Score **`≥ 90 / 100`** (strict player audit). Fix any visual/layout glitch found and re-verify.
- [ ] **Step 3: Stop preview server, commit any polish fixes, push to `origin/master`, and update walkthrough.**

---

## Self-Review Checklist
- **Spec coverage:** Assets §5.1 → Task 1; Modules §5.2 → Tasks 1–10; Live rooms / anti-snipe / late join / Big Screen §5.3 → Tasks 4, 6, 8, 9; Audio §5.4 → Task 7; Solo diff/pace/pause/rematch/reward §5.5 → Tasks 4, 8, 10; Dead code & honest leads §5.6 → Tasks 7, 8, 10; Vitest + E2E gate §7 → Tasks 1, 3–7, 10, 11.
- **No placeholders / TBDs:** Every task defines exact file paths, exported function signatures, exact numeric values from the spec, and checkable test assertions.
- **Type & name consistency:** `createAuctionState` / `openNextLot` / `placeBid` / `passLot` / `tickClock` / `resolveLot` / `backfillIncompleteSquads` / `simulateToEnd`, `reconcileClubLedger`, `submitLeagueLead`, `createRoomController`, `renderQrToCanvas`, `createRealtimeChannel` match across every task.
- **Review focus pinned:** All 5 high-risk failure modes mapped directly to Vitest assertions in Tasks 4, 6, and 7.
