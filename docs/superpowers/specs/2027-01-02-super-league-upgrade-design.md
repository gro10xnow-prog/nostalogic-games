# The Super League — Upgrade Design Spec (Goli Fighter Bar)

**Date:** 2027-01-02  
**Status:** Approved by user (2027-01-02)  
**Target:** `public/superleague/` (`https://nostalogic.games/superleague/`)

---

## 1. Intent & Why

The Super League is Nostalogic Games' flagship football fantasy auction (180 legends, 10 parody clubs, 2,000 pts purse, 9-round season, 3 `9:16` share posters). Today it falls far short of the engineering, performance, and game-feel bar set by **Goli Fighter: Dhaka Showdown v1.3.0**:

- **385.83 MB asset footprint** (214 uncompressed PNGs: 180 player renders at `1120×2240` = `326.65 MB`, 14 stadiums at `1920×1280` = `38.9 MB`, 10 coaches at `1280×1920` = `17.92 MB`, 10 crests at `400×400` = `2.07 MB`).
- **3,426-line IIFE monolith** (`public/superleague/app.js`) with **zero automated tests**, **zero audio/SFX**, hardcoded `.png` paths (`242` occurrences), and leftover demo hooks (`triggerDemoQuickClose`, `triggerDemoJumpBenchPhase`).
- **Room multiplayer is UI-only:** `CREATE A ROOM` and `JOIN A ROOM` call `NostalogicBridge.createRoom` / `joinRoom` to generate a room code, but there is **no real-time bid, timer, lobby, or season sync** across devices.
- **Dead surfaces:** `index.html` ships an inactive Studio Splash and an outdated internal shelf listing `SUPER CUP` and `LIVE AUCTION` as `"WARMING UP"`, even though both live at the main Nostalogic hub.
- **Lead/notify forms fake success on failure:** `/api/leads` (rewritten in `vercel.json` to `https://gro10x-ai.vercel.app/api/leads`) catches network/404 errors and displays `"LEAGUE REQUEST TRANSMITTED"` with a random `REF-SL-XXXXX` code.

The user plays The Super League **primarily with a group of friends bidding live against each other**, and **occasionally solo to pass time**. They want it brought up to Goli Fighter's **`90+/100`** standard with freedom to make bold structural improvements.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
1. **Slash asset weight by ~95–97%** (`385.83 MB` → **`≤ 15 MB`**) via smart resize + WebP conversion while keeping auction cards, Big Screen board, and `1080×1920` posters sharp.
2. **Real, zero-login live multiplayer rooms** where 2–10 friends join from their own phones using a 6-character room code or offline QR code, claim clubs in a live lobby, bid simultaneously with atomic host-authoritative arbitration, survive mobile network blips via reconnect snapshot resync, and watch the same synced 9-round season & champion verdict.
3. **Optional Big Screen Auctioneer Board (`?board=1` or toggle)** for laptop/TV play alongside phones: huge spotlight player render, stadium interior backdrop, coach avatars, gavel timer, live bid-war ticker, compact 10-club purse strip, and corner QR code.
4. **Crisp solo mode** against 9 bots with **3 difficulty tiers (`CHILL | RIVAL | RUTHLESS`)**, auction pace toggle (`STANDARD | TURBO`), Express Lane fast-forward, Pause menu, and instant rematch.
5. **Modular, Node-testable architecture** replacing the `3,426`-line monolith with focused ES modules and a comprehensive **Vitest suite** (`tests/superleague/`).
6. **Goli-level tactile game feel:** procedural Web Audio SFX engine (gavel, bid chirp, anti-snipe pulse, `SOLD!` slam, crowd roar, whistle, champion fanfare), visual bid-war drama, clean responsive Desktop (`1280×800`) + Mobile (`390×844`) layouts, and Service Worker caching (`public/sw.js`).
7. **Clean honesty on dead code & forms:** remove dead splash/internal shelf and demo hooks; stop faking server transmission when `/api/leads` fails.

### Non-Goals
- **No custom backend / Node server / paid WebSocket hosting.** Reuse Supabase Realtime Broadcast over Phoenix WebSocket (already proven in Goli Fighter).
- **No mandatory account login for joining friends.** Only optional One Wallet reward claiming & Supabase room-row persistence use an existing signed-in session.
- **No changes to the 180-player canon, 10 parody club identities, or 2,000 pts purse economy** (all core rules preserved & regression-tested).
- **No changes to other Nostalogic games** except optional shared utility extraction (or zero-risk reuse) of `realtime-channel.js` and `qr-canvas.js`.

### Anti-Goals
- **Never allow two phones to think they both won the same lot or drift on clock/purse.** Host is the single source of truth; clients optimistically show `"Sending bid..."` until `bid_accepted` / `bid_rejected` returns.
- **Never silently break existing `1080×1920` poster exports** when converting PNGs → WebP.
- **Never fake success UI when an HTTP request fails** (league inquiry form must distinguish live-sent vs saved-offline).
- **Never load all 180 player images eagerly on boot.** Lazy-load card thumbnails and preload only the active lot + next 3 on-deck lots.

---

## 3. Constraints

- **Repo stack:** Vanilla ES modules inside `public/superleague/`, built/served by Vite alongside the React hub, tested with Vitest (`npm test`), linted with oxlint (`npm run lint`).
- **Hosting:** Vercel with `vercel.json` (`/api/leads` rewrites to `https://gro10x-ai.vercel.app/api/leads`). Static files live under `public/superleague/`.
- **Zero new npm dependencies** for runtime multiplayer, QR generation, or audio.
- **Offline tooling available:** Python Pillow + `ffmpeg 9.0.2` are installed locally for batch WebP asset conversion.
- **Caching:** `public/sw.js` uses `staleWhileRevalidate` for game shell/JS/CSS and `cacheFirst` for immutable media assets; bump cache version on deploy.
- **Existing Supabase project:** `wss://efknihcqfzcbgpksapyq.supabase.co/realtime/v1/websocket` (publishable key already in `public/goli-fighter/js/realtime-channel.js` and `public/js/nostalogic-bridge.js`).

---

## 4. Approaches Considered

| Approach | Summary | Trade-offs | Verdict |
|---|---|---|---|
| **Option A — Full Modular Upgrade + Host-Authoritative Live Rooms** | Resize/convert all 214 PNGs → WebP (`~10 MB`), split `app.js` into testable ES modules, build real Supabase Realtime Broadcast rooms (`Phones + Optional Big Screen Board`), add procedural Web Audio, solo difficulty/pace, real Vitest suite, fix dead UI & forms, E2E certify `90+/100`. | Largest structured build up front, **but** prevents multiplayer bid race conditions, gives full unit-test coverage, and creates the clean template for remaining games. | **Picked by user** |
| **Option B — In-Place Patch on Monolith** | Convert PNGs → WebP and bolt realtime sync, audio, and Big Screen board directly onto the `3,426`-line IIFE `app.js`. | Faster initial patch, **but** live bid conflicts, timer drift, and reconnect snapshots inside one giant IIFE are brittle and impossible to unit-test properly. | Rejected |
| **Option C — Solo-Only Polish Pass** | Optimize assets and polish solo UI while leaving `CREATE/JOIN ROOM` unwired. | Fails the user's primary use case (*friends bidding live together*). | Rejected |

---

## 5. System Architecture

### 5.1 Asset Optimization Pipeline (`public/superleague/images/`)
Batch Python Pillow script (run once during build, output committed, oversized source PNGs removed from `public/superleague/images/`):

| Folder | Count | Current | Target Max Dimensions | Format / Quality | Expected Size |
|---|---|---|---|---|---|
| `player-renders/` | 180 | `1120×2240` PNG (`326.65 MB`) | `480×960` (preserve aspect) | WebP `q=82, method=6` | `~5–8 MB` |
| `stadiums/` | 14 | `1920×1280` PNG (`38.9 MB`) | `1280×853` | WebP `q=82, method=6` | `~1.8–2.5 MB` |
| `coaches/` | 10 | `1280×1920` PNG (`17.92 MB`) | `480×720` | WebP `q=82, method=6` | `~0.4–0.8 MB` |
| `club-crests/` | 10 | `400×400` RGBA PNG (`2.07 MB`) | `256×256` (preserve alpha) | WebP `q=90, method=6` | `~0.2–0.3 MB` |
| `nostalogic-logo.png` | 1 | PNG | Keep or convert to `256px` WebP | WebP `q=90` | `< 30 KB` |

- **Manifest & path cleanup:** Generate/maintain clean relative `.webp` paths in `config.js` / `data.js` (e.g. `./images/player-renders/<slug>.webp` instead of hardcoded root `/superleague/.../*.png`).
- **Preloading:** Preload only the **current lot + next 3 on-deck lots** via `new Image()` so bidding transitions feel instant with minimal bandwidth.
- **Caching:** Add `/superleague/images/(.*)` immutable `Cache-Control` header in `vercel.json`, and add `SUPERLEAGUE_CACHE_NAME` (`nostalogic-superleague-v1`) in `public/sw.js` (`cacheFirst` for `/superleague/images/`, `staleWhileRevalidate` for `/superleague/` shell/JS/CSS).

### 5.2 Module Layout (`public/superleague/js/`)
Keep pure game logic DOM-free so Vitest imports and tests every engine directly in Node:

```
public/superleague/
├── index.html                  # Clean semantic shell (splash & stale shelf removed)
├── styles.css                  # Design tokens + responsive Phone / Desktop / Big Screen Board CSS
├── data/players.js             # Canonical 180-player dataset (untouched stats/names, ESM export + legacy global shim avoided)
└── js/
    ├── main.js                 # Entry point, URL params (?room=, ?board=1), event wiring
    ├── config.js               # Clubs, coaches, stadiums (.webp), difficulty & pace presets, humour matrix
    ├── data.js                 # Player slug -> .webp resolver & preloadNextLots()
    ├── formation.js            # Pure tactical XI formation builder, legality checks & starter/bench swaps
    ├── purse-guard.js          # Pure max-allowed-bid calculation & minimum squad reserve math
    ├── auction-engine.js       # Pure state machine: queue, lot lifecycle, bid validation, anti-snipe, hard cap, bot AI, Express Lane, sim-to-end
    ├── season-engine.js        # Pure round-robin schedule, match sim, standings tiebreaks, Golden Boot, finish verdict
    ├── room-sync.js            # Host-authoritative Supabase Realtime Broadcast protocol (lobby, bids, snapshots, reconnect, host/client role)
    ├── sound.js                # Procedural Web Audio synthesizer (gavel, bid raise, anti-snipe, sold, crowd, whistle, fanfare) + mute state
    ├── poster-renderer.js      # 1080×1920 Canvas exporters (My Squad, Final Table, Champions Moment) using WebP renders
    ├── leads.js                # Honest lead/notify submission (/api/leads with res.ok check + local fallback queue/status)
    └── ui/
        ├── doors-lobby.js      # Three Doors, QR modal, live club-claiming lobby, ready toggles, Big Screen launcher
        ├── auction-view.js     # Phone bidding console + live ticker + squad modal + pause menu
        ├── board-view.js       # Dedicated Big Screen Auctioneer Board (?board=1 or toggle)
        ├── ledger-view.js      # Post-draft 10-club purse reconciliation + formation & swap agency
        ├── season-view.js      # 9-round spotlight match, simultaneous fixtures, standings, Golden Boot
        └── champion-view.js    # Verdict hero, 9:16 share studio, viral share, rematch, lead form
```

**Shared Real-Time & QR Utilities (builder decision: copy vs shared `public/js/`):**  
Move/place clean zero-dependency copies or shared ES modules `public/js/realtime-channel.js` and `public/js/qr-canvas.js` (keeping Goli Fighter's existing imports untouched or thin re-exports so Goli Fighter carries zero regression risk). *Builder call:* place canonical copies in `public/js/realtime-channel.js` and `public/js/qr-canvas.js` and import them from Super League; leave Goli Fighter untouched for now to preserve its certified `91/100` state.

### 5.3 Live Multiplayer Protocol (Host-Authoritative Supabase Realtime)
- **Channel topic:** `realtime:sl:<ROOM_CODE>` (6-char uppercase alphanumeric matching `NostalogicBridge` & existing room code format, alphabet excludes ambiguous `0/O/1/I`).
- **Identity without login:** Each browser tab generates/stores a persistent `clientToken` in `sessionStorage` (`sl_client_token_v1`) + `displayName` in `localStorage`. On reconnect, re-sending the same `clientToken` reclaims the player's exact club seat and manager identity.
- **Host authority:** The room creator is the authoritative referee. Only the host runs:
  - lot countdown timer & anti-snipe extensions (`lotHardCapSeconds = 35`)
  - bot appraisals & Express Lane checks
  - bid acceptance/rejection (validates club ownership, purse guard, `lotIndex`, `amount > currentBid`, human has not passed, increments `bidSeq`)
  - lot sale resolution, ledger swaps forwarded by club owner, and season match simulation
- **Message types (JSON broadcast envelopes `{ type, roomCode, seq, ts, payload }`):**
  - `join_request` (`clientToken`, `name`) → host sends `welcome_snapshot`
  - `claim_club` (`clientToken`, `clubId`, `stadium`) → host validates unclaimed, broadcasts `lobby_state`
  - `toggle_ready` (`clientToken`, `ready`) → host updates `lobby_state`
  - `set_room_options` (host only: `pace`, `botDifficulty`) → broadcasts `lobby_state`
  - `start_auction` (host only) → fills remaining unclaimed clubs with bots (`Bot Carlo`, etc.), broadcasts `auction_state`
  - `place_bid` (`clientToken`, `clubId`, `lotIndex`, `amount`) → host validates atomically, broadcasts `bid_accepted` (with new `currentBid`, `bidderId`, `timer`, `antiSnipe`, `bidSeq`, `logEntry`) or sends `bid_rejected` (`clientToken`, `reason`)
  - `pass_lot` (`clientToken`, `clubId`, `lotIndex`) → host marks passed, checks Express Lane / all-passed, broadcasts `lot_update`
  - `request_swap` (`clientToken`, `clubId`, `starterName`, `benchName`) / `request_formation` → host validates legality, broadcasts `ledger_state`
  - `state_snapshot` (host sends on join, reconnect, every lot transition, and round advance; clients ignore older `seq`)
  - `season_round` / `season_complete` (host broadcasts identical simulated match outcomes so every friend sees the exact same table & Golden Boot)
  - `rematch` (host resets draft keeping lobby seats!)
  - `host_pause` (`paused`) — host can pause/resume live rooms for bathroom/tea breaks
  - `presence_ping` / `presence_pong` — live connected dot per human manager + offline badge if silent `> 8s` (their club temporarily auto-passes until they return rather than stalling the room)
- **Lot Clock & Anti-Snipe Rule (resolved vs legacy `app.js`):**
  - `STANDARD` pace: opens at `12s` (`18s` marquee `OVR ≥ 90`, `8s` bench phase). Each accepted bid resets timer to `max(timer, 8s)` (capped at `8` resets for marquee / `4` standard, `35s` hard cap); **if the bid landed with `≤ 4s` left**, `antiSnipe: true` fires the `ANTI-SNIPE` banner & chime.
  - `TURBO` pace: opens at `7s` (`10s` marquee `OVR ≥ 90`, `5s` bench phase). Each accepted bid resets timer to `max(timer, 5s)`; **if the bid landed with `≤ 3s` left**, `antiSnipe: true` fires.
  - When no bids remain and timer hits `≤ 3s`, `GOING ONCE...` tick plays.
- **Unsold Lots & 15-Man Legal Squad Invariant:** When a lot receives no bids, it logs `"UNSOLD"` and is NOT infinitely re-queued (preventing stalled friend rooms). If the 180-player queue exhausts before all 10 clubs reach 15 players, an automatic **end-of-draft safety backfill pass** (same logic as `simulateAuctionToEnd()`) fills remaining open slots at base price so every club finishes with a legal 15-man squad.
- **Host Progression Authority & Minimum Players:** Host may start with `1–10` humans (bots backfill unclaimed clubs up to 10). Only the host can trigger `PAUSE`, `SIM LOT`, `SIM TO END OF DRAFT`, `KICKOFF` (Ledger → Season), `SIM TO NEXT ROUND`, `AUTO-SIM SEASON`, and `REMATCH`. Guests control **their own** club's bids, passes, preferred formation, and starter/bench swaps (`request_swap` / `request_formation`). On Ledger/Season screens, guests see live synced state with a subtle `"Waiting for host..."` status pill instead of dead progression buttons.
- **Join Deep Link & Late Joiners:** `https://<origin>/superleague/?room=K7X2QD` auto-opens Join. Brand-new `clientToken`s joining after `start_auction` are admitted as **read-only spectators** (`"Auction in progress — watching live"`) without taking a club slot; returning `clientToken`s reclaim their exact original seat.
- **Big Screen Board (`?board=1`):**
  - *Host's own tab* toggling **📺 BIG SCREEN BOARD** keeps the host referee engine running and shows the bottom host bar (`PAUSE`, `TURBO/STD`, `SIM LOT`, `EXIT BOARD`).
  - *Separate tab / TV / guest* opening `?room=K7X2QD&board=1` joins as a **seatless read-only Big Screen spectator** (consumes 0 club slots, hides host controls, shows full TV auctioneer view + QR code `SCAN TO BID`).
  - Left: giant spotlight player render, OVR badge, prime club/country/foot, on-deck strip.
  - Center: stadium interior atmospheric backdrop, gavel countdown ring (pulses red during `GOING ONCE` / `ANTI-SNIPE`), current highest bid + leading club crest & coach avatar.
  - Right: live bid-war ticker + compact 10-club purse/squad strip + QR code corner pill.

### 5.4 Audio Engine (`sound.js`)
Zero external audio downloads — synthesized on demand with Web Audio API (unlocked on first user click/tap):
- `gavel_tap` — wooden knock on new lot opening
- `bid_raise` — short ascending tone scaled by `lotBidsCount` (builds bidding-war tension)
- `anti_snipe` — sharp double-beep alarm when a late bid triggers `antiSnipe: true` (`≤ 4s` left in Standard / `≤ 3s` in Turbo)
- `going_once` — tense low tick for last 3 seconds
- `sold` — crisp gavel slam + brief crowd swell (louder for `OVR ≥ 90` or `price ≥ 250`)
- `unsold` — muted descending dull thud
- `whistle` — referee whistle on kickoff / full-time
- `goal` — subtle stadium pop on spotlight match updates
- `champion` — celebratory triad fanfare on trophy screen
- Mute toggle persisted in `localStorage` (`sl_muted_v1`).

### 5.5 Solo Mode, Pacing & Game-Feel Polish
- **Difficulty Toggle (`CHILL | RIVAL | RUTHLESS`):** Visible on Lobby / Doors setup, persisted in `localStorage` (`sl_bot_difficulty_v1`). Controls bot valuation ceilings, aggression on `OVR ≥ 90` stars, and snipe probability.
- **Pace Toggle (`STANDARD 12s/8s | TURBO 7s/5s`):** Speeds up solo drafts or hype rapid-fire friend nights.
- **Pause Overlay (`Esc` / `MENU`):** Works cleanly in solo and host-controlled live rooms (`position: fixed; inset: 0`).
- **Rematch Flow:** `Enter` / `Space` or prominent `START REMATCH ↺` button; in live rooms, keeps everyone's lobby connection alive so the group immediately starts draft #2.
- **Reward Bridge:** Keep `NostalogicBridge.claimReward('superleague', ...)` on season completion when signed in, forwarding the live `roomCode` if in room mode.

### 5.6 Cleanup & Bug Fixes
- **Remove dead markup:** Delete unused `#screen-splash`, stale `#screen-shelf` (`SUPER CUP` / `LIVE AUCTION` "WARMING UP"), and the orphaned `#modal-notify-overlay` (+ `handleModalNotifySubmit`) from `public/superleague/index.html`.
- **Remove demo leftover code:** Delete `triggerDemoQuickClose` and `triggerDemoJumpBenchPhase`.
- **Honest League Inquiry Form (`leads.js`):** Keep `POST /api/leads` (backed by `vercel.json` rewrite in production). Check `res.ok`:
  - If `res.ok`, show `LEAGUE REQUEST TRANSMITTED` with ref code.
  - If non-2xx or network error (e.g., offline), save request locally in `localStorage` (`sl_pending_leads_v1`) and display `"Saved locally — couldn't reach server right now. Screenshot/share ref code on WhatsApp."` (zero silent fake success!).
- **Fix Mobile Ergonomics (`390×844`):**
  - Sticky bottom bidding dock (`+20`, `+50`, `+100`, `PASS`, `SQUAD`) so players never scroll away from bid buttons while inspecting the lot card or live ticker.
  - Prevent `100vh` mobile browser chrome clipping (`100dvh` + `safe-area-inset-bottom`).
  - Zero horizontal overflow at `390×844`.
- **Eliminate hardcoded `/superleague/.../*.png` paths** everywhere.

---

## 6. Builder Calls (For Review)
1. **Copy vs relocate Goli Fighter realtime/QR files:** Placing clean canonical copies in `public/js/realtime-channel.js` and `public/js/qr-canvas.js` leaves Goli Fighter completely untouched and regression-free.
2. **Host-disconnect handling:** In V1 of live rooms, if the host tab closes/refreshes, clients see a clear `"Host disconnected — waiting to reconnect..."` overlay with a **`"Continue Solo"`** escape button after 12s that forks the latest snapshot into a local solo bot game (full host migration across guests is deferred to keep protocol simple & rock-solid).
3. **Poster rendering with WebP:** `poster-renderer.js` loads the converted `.webp` portraits/crests cleanly via `new Image()` (all modern browsers support WebP on `<canvas>`) so `1080×1920` exports stay fast and crisp.
4. **BroadcastChannel fallback for local multi-tab testing:** When `?local=1` is passed (or during offline local dev), optionally use `BroadcastChannel`? *No* — keep single transport (Supabase Realtime Broadcast) so tests and prod run the exact same wire format, and inject a fake channel factory in Vitest.

---

## 7. Verification & Acceptance Gate

1. **Asset budget check:** Total `public/superleague/` size **`≤ 15 MB`** (down from `385.83 MB`), zero leftover `.png` duplicates in `player-renders/`, `stadiums/`, `coaches/`, `club-crests/`.
2. **Vitest suite (`tests/superleague/`):**
   - `asset-manifest.test.js` — every player/club/coach/stadium resolves to an existing `.webp` file.
   - `formation-and-purse.test.js` — P0-1 XI legality, bench segregation, swap validation, P0-2 exact `2,000 pts` purse reconciliation, purse guard reserve math.
   - `auction-engine.test.js` — strict bid increments, anti-snipe extensions & 35s hard cap, bot difficulty scaling (`CHILL < RIVAL < RUTHLESS`), pace presets, Express Lane, sim-to-end fills all 10 clubs with legal 15-man squads.
   - `room-sync.test.js` — simulated host + 2 guest clients + seatless `?board=1` spectator via in-memory fake channel: club claiming, bot backfill (including 1 human + 9 bots), simultaneous conflicting bids arbitrated atomically (`bidSeq`), rejected stale/illegal bid, anti-snipe broadcast, guest disconnect/reconnect `state_snapshot` resync, late-joiner read-only spectator mode, `host_pause`, host-only progression gating, rematch preserving seats.
   - `season-engine.test.js` — 9-round round-robin completeness (every club plays 9 unique opponents), deterministic seeded outcomes, standings sort + tiebreak, Golden Boot leader, Champion finish humour.
   - `leads.test.js` — `res.ok` transmitted vs HTTP 500/network offline honest fallback.
3. **Repo gate:** `npm test` green, `npm run lint` `0` errors, `npm run build` clean.
4. **Live Browser E2E Audit (`vite preview` + real Chromium):**
   - Desktop `1280×800`: Doors → Solo lobby → `RUTHLESS` + `TURBO` → live auction lot + bidding + sound toggle + pause → Ledger swap → 9-round season → Champion screen + `9:16` poster export + rematch.
   - Mobile `390×844`: verify sticky bid dock, zero horizontal overflow, legible cards, QR/Join input usability.
   - **Live Room E2E (2 browser contexts/tabs):** Host creates room → opens Big Screen board view (`?board=1`) → Guest joins via `?room=CODE` → claims club → Host starts auction → Guest bids & sees real-time host confirmation + timer sync.
   - `0` console errors, `0` failed network requests, blind player audit score **`≥ 90 / 100`**.
