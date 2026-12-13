# Baari Jai! The Great Dhaka Run — 10-Phase Development & Integration Plan

**Target Repository:** `d:\Nostalogic Games`  
**Source Prototype:** `c:\Users\Hp\Downloads\Telegram Desktop\baari-jai-the-great-dhaka-run (1).html` (2,582 lines)  
**Target Game Route:** `/baari-jai/` (`public/baari-jai/index.html`)  
**Card Asset:** `/cards/baari-jai.webp` (or `/cards/baari-jai.jpg`)  
**Pass Bar:** >= 90/100 overall AND >= 8.5/10 in every one of the 10 audit categories, with zero console/page errors and zero broken assets.

---

## File Ownership Boundaries

| Agent | Owned Paths | Forbidden Paths |
|---|---|---|
| `@game-dev` | `public/baari-jai/**`, `public/cards/baari-jai.*` | `src/**`, `vercel.json`, `public/sw.js`, `public/js/nostalogic-bridge.js` |
| `@platform-dev` | `src/**`, `vercel.json`, `public/sw.js` | `public/baari-jai/**`, `public/cards/**` |
| `@auditor` | Read-only verification across all routes & build | Must NOT edit any files |

---

## Phase 1: Source HTML Audit & Asset Inventory

### Findings from `baari-jai-the-great-dhaka-run (1).html` (2,582 lines)
1. **Duplicated 1.17 MB Base64 WebP Image (4x):**
   - The exact same `data:image/webp;base64,...` hero artwork is embedded inline 4 times:
     - Line 410 (`#screenHome .hero-art img`)
     - Line 579 (`#panelShare .share-card img`)
     - Line 614 (`#panelAbout .game-card-fig img`)
     - Line 2562 (`downloadCardBtn` `img.src`)
   - **Action:** Extract the base64 WebP payload once into `public/baari-jai/hero.webp` (and copy/convert for `public/cards/baari-jai.webp` or `.jpg`), replacing all 4 inline data URIs with `/baari-jai/hero.webp`. This cuts HTML size from ~4.8 MB to ~115 KB.
2. **External Dependencies:**
   - Google Fonts (`Baloo Da 2`, `Hind Siliguri`) via `https://fonts.googleapis.com` with `system-ui, sans-serif` fallback.
   - All UI icons use inline `<svg><defs><symbol id="i-*">` sprites (zero external icon/image URLs).
   - Zero external audio files (100% WebAudio synthesis).
3. **Hardcoded External Hub Links:**
   - Line 360: `<a class="back-link" href="https://nostalogic-games.vercel.app/" target="_blank" rel="noopener">` -> Must be changed to `href="/"` with `target="_self"` (no `target="_blank"`), matching all other Nostalogic games.
   - Line 747: `PLATFORM_CONFIG.shareBaseUrl` -> Update to `window.location.origin + "/baari-jai/"` (fallback `"https://nostalogic-games.vercel.app/baari-jai/"`) so challenge links resolve to the live game route in both preview and production.
4. **Input & Timer Bugs Identified:**
   - **Keyboard `preventDefault()` leak (line 1816):** `e.preventDefault()` on `ArrowUp`/`w`/`Space` runs even when on menus/panels. Guard so `preventDefault()` only runs when `G.playing && !G.paused`.
   - **Dual `Escape` key listeners (lines 1292 & 1818):** Both `openPanel(null)` and `togglePause` listen to `Escape`. Unify so `Escape` closes an open `.panel` first, and only toggles pause if no panel is open and `G.playing` is true.
   - **Audio bark timeout during pause (lines 1684-1685, 1901):** `setTimeout` checks `if(G.playing)` but not `!G.paused`. Guard with `if(G.playing && !G.paused)`.

---

## Phase 2: Nostalogic Hub & Route Integration

### Platform-Side (`@platform-dev`)
1. **`src/data/games.ts`:**
   - Export `export const BAARI_JAI_URL = '/baari-jai/'`.
   - Append entry `13` to `GAMES_SLATE`:
     - `id: 'baari-jai'`
     - `indexLabel: '13'`
     - `title: 'BAARI JAI! THE GREAT DHAKA RUN'`
     - `status: 'LIVE'`
     - `statusTone: 'live'`
     - `description: 'Rafi has the jewel-topped tiffin — Boro Khalu wants it back. Sprint Dhaka zones, dodge rickshaws, and earn Won credits.'`
     - `playUrl: BAARI_JAI_URL`
     - `launchTarget: '_self'`
     - `imageUrl: '/cards/baari-jai.webp'` (coordinate exact extension with `@game-dev`).
2. **`vercel.json`:**
   - Add 308 trailing-slash redirect:
     `{ "source": "/baari-jai", "destination": "/baari-jai/", "statusCode": 308 }`
3. **`public/sw.js`:**
   - Current network-first strategy for same-origin GETs already supports `/baari-jai/` without modification. Verify no stale cache conflicts.

### Game-Side (`@game-dev`)
1. Place game at `public/baari-jai/index.html`.
2. Ensure `<a class="back-link" href="/" aria-label="Back to Nostalogic Games">` navigates cleanly back to `/` in the same tab.

---

## Phase 3: One Wallet & Auth Bridge

### Integration Contract (`/js/nostalogic-bridge.js`)
1. Include `<script src="/js/nostalogic-bridge.js"></script>` before the closing `</body>` (or before boot).
2. **`window.NostalogicBridge` API:**
   - `getSession()` -> Returns Supabase session object (`{ access_token, user: { id, email } }`) if signed in on the Nostalogic hub, or `null` if guest.
   - `claimReward(gameId, credits, matchKey, roomCode, summary)` -> Calls Supabase RPC `claim_match_reward` with:
     - `p_game_id`: `'baari-jai'`
     - `p_credits`: integer Won credits earned
     - `p_match_key`: deterministic/unique idempotency key (e.g., `baari_jai_daily_${todayKey}` for Daily Dhaka, `baari_jai_mission_${missionId}` for Missions)
     - `p_room_code`: `null`
     - `p_summary`: `{ label, mode, dist, score }`
3. **Game-Side Bridge Wiring (`@game-dev`):**
   - Replace/augment `WalletAdapter` and `AccountAdapter` so they read `window.NostalogicBridge.getSession()` instead of calling non-existent `/wallet/balance` or `/account/me` endpoints.
   - Keep `FEATURE_FLAGS` for unbuilt server features (`liveLeaderboard`, `liveGhost`, `ghostRooms`, `privateRooms`, `analyticsLive`) set to `false` so zero 404 network calls occur.
   - **Won Credit Sync:** When `earnWon(n, label, matchKey)` fires (Daily Dhaka `+15 Won`, Missions `+10` to `+15 Won`), update local `S.wallet.won` immediately AND if `NostalogicBridge.getSession()` is active, call `NostalogicBridge.claimReward('baari-jai', n, matchKey, null, { label })` asynchronously with `.catch()` fallback so guest/offline play never fails.
   - **UI Indicator:** In `#panelWallet` and `#walletPill`, clearly reflect whether the player is connected to **Nostalogic One Wallet** (signed-in email/session) or playing in **Guest (On-Device)** mode.

---

## Phase 4: Core Gameplay & Physics Polish

1. **3-Lane Switching & Physics:** Smooth `G.laneX` interpolation (`dt*11`), jump velocity `980 + sandal*18` with `GRAV=2600`, fast-fall on slide (`vy=-1600`), `0.55s` slide duration.
2. **Hitboxes & Fairness Invariants:**
   - Blockers (`rickshaw`, `van`): full-lane block.
   - Jumpables (`crate`, `puddle`, `drain`): cleared when `G.jumpY >= 52`; clip-stumble band `52..82`.
   - Slideables (`barrier`, `sign`): cleared when `G.sliding > 0` or `G.jumpY >= 30`; clip-stumble when slide started late (`G.sliding > 0.41`).
   - Full-road obstacles (`drain`, `sign`) enforced >= `520m` apart (`fullRoadMinGapM`) and never alternating immediately without recovery.
3. **Boro Khalu Chase System:**
   - `khaluGap` (`0..100`, starts at `92`) only decreases inside `applyStumble()` (`graze`, `clip`, `shield`).
   - First catch (`khaluGap <= 0`) triggers QTE-free shake-off struggle (`1.15s` at `0.45x` speed) and resets gap to `38`; second catch ends the run.
   - Clean running for `1.6s` recovers gap at `recoverBase` scaled by zone/speed.
4. **Power-Ups & Revive:**
   - Umbrella Shield (`1 + floor(umbrella/2)` hits), Magnet Bell (`8 + 2*level` sec), Sandal Boost (`4 + 1.5*level` sec).
   - Mishti Revive: 1 per run (disabled in Festival mode), paid in earned coins only (`max(20, 50 - charm*6)`), resets `khaluGap = 70` and `catches = 0`.
   - Verify `commitRun()` fires **once** at true run end (`G.committed` guard).

---

## Phase 5: Visuals, Key Art & Dhaka Zones

1. **Hero & Card Key Art:**
   - Use extracted `/baari-jai/hero.webp` in `#screenHome .hero-art`, `#panelShare .share-card`, `#panelAbout .game-card-fig`, and `#downloadCardBtn`.
   - Provide `/cards/baari-jai.webp` (or `.jpg`) for the hub `GameCard` (`aspect-[16/10]`, crisp `object-cover`).
2. **5 Dhaka Zones (400m cycle):**
   - Zone 1: Old Dhaka Lanes (`পুরান ঢাকা`) — warm sky, string lanterns.
   - Zone 2: Rickshaw Routes (`রিকশা রুট`) — bright sky, teal sidewalks.
   - Zone 3: Monsoon Drains (`বর্ষার ড্রেন`) — storm clouds, rain streaks.
   - Zone 4: Haat Bazaar (`হাট বাজার`) — striped awnings, market stalls.
   - Zone 5: River Ghat · Festival (`নদীর ঘাট`) — river wash, boat silhouettes, festival confetti.
3. **Reduced Motion:** Respect `@media (prefers-reduced-motion: reduce)` and `reducedMotion()` JS check (disables stage shake, dust particles, speed lines, CSS transitions).

---

## Phase 6: Audio & WebAudio/Voice Synthesis Polish

1. **WebAudio Architecture:**
   - Gain-staged buses (`sfxBus`, `musicBus`, `ambBus`) -> `masterGain` -> `DynamicsCompressorNode` -> `AC.destination` (prevents clipping at 100% volume).
   - Continuous zone ambience layers (`rainGain`, `crowdGain`, `riverGain`) crossfaded via `setTargetAtTime` on zone transitions.
2. **Volume, Mute & Mobile Unlock:**
   - Persist `sound`, `music`, `volume` (`0..1`), `muted` in `localStorage`.
   - Unlock `AudioContext` on first `pointerdown` and on `#playBtn` / `#musicBtn`.
   - Ensure Pause screen volume slider, Mute/Low/Full presets, and topbar Sound/Music toggles stay synchronized.
3. **Voice Captions:**
   - Every `voiceBark()` call displays `#voiceCaption` (`aria-live="polite"`) with Bangla script + transliteration + English gloss.

---

## Phase 7: UI/UX, Accessibility & Mobile/Desktop Responsiveness

1. **Viewport Fit (375px mobile & 1280px desktop):**
   - `.wrap` uses `100dvh` with `env(safe-area-inset-bottom)` padding; zero horizontal overflow (`overflow-x: hidden`).
   - Active play toggles `body.playing` to show HUD, Khalu meter, power chips, touch controls (`.touch-row`), and keyboard hints (`.kbd-hint`) without overlapping canvas action.
2. **Accessibility (ARIA & Keyboard):**
   - All buttons >= `44px` hit target with `:focus-visible` outline (`3px solid var(--sun)`).
   - `aria-label`, `aria-pressed` on toggles, `role="status"` / `aria-live="polite"` on toast, meter, and captions.
   - Fix `Escape` handling and `Space`/`Arrow` `preventDefault()` scoping (Phase 1).
   - Add `<thead>` / `<tbody>` to `#boardWrap` and price tables for semantic accessibility.

---

## Phase 8: Persistence, Missions, Shop & Progression

1. **`localStorage` Safety (`baarijai_v1`):**
   - Safe `JSON.parse` with `DEF` fallback and `saveVersion: 2` migration preserving existing coins, bests, unlocks, and wallet.
2. **Shop & Economy Integrity:**
   - Characters (`Rafi`, `Nusrat`, `Arif Mama`) and Cosmetics (`Golden Tiffin`, `Rickshaw Trail`, `Monsoon Umbrella Skin`) are strictly cosmetic (`baseSpeed = 9.2`, identical hitboxes/pickups).
   - Upgrades (`Magnet Bell+`, `Umbrella+`, `Sandal Boost+`, `Tiffin Charm`) are coins-only.
   - Credits spend in strict **Won -> Bonus -> Purchased** order.
3. **Missions & Daily Dhaka:**
   - 8 missions tracked in `S.stats`; Daily Dhaka (`600m`) requires completion on today's `Date.toDateString()` before `#claimDailyBtn` awards `+15 Won` (synced via `NostalogicBridge.claimReward` when signed in).

---

## Phase 9: Performance, Error Resilience & Build Hygiene

1. **Canvas & Memory Hygiene:**
   - DPR capped at `2` (`Math.min(window.devicePixelRatio||1, 2)`).
   - `dt` clamped to `0.05s` to prevent physics tunneling on tab switch.
   - Dust particles capped at `42`; obstacles/items culled at `z < -8`.
   - `stopMusic()` / `pause` cleanly halts timers when not playing.
2. **Build & Lint Verification (`@platform-dev`):**
   - Run `npm run lint` (`oxlint`) — must exit `0` with zero errors.
   - Run `npm run build` (`tsc -b && vite build`) — must exit `0` cleanly.
   - Zero console errors, zero uncaught exceptions, zero 404s.

---

## Phase 10: Brutal QA Audit & Sign-off (`@auditor`)

`@auditor` will evaluate the live built app (`vite preview` / dev server) on both **desktop (1280px)** and **mobile (375px)** across all 10 categories (10 pts each = 100 pts):
1. Platform & Hub Integration
2. One Wallet & Auth Integration
3. Asset Integrity
4. Core Gameplay & Controls
5. Visual Polish & Responsiveness
6. Audio & Feedback
7. Persistence & Progression
8. Accessibility
9. Code Quality & Build Health
10. Production Readiness

**Sign-off Bar:** Overall >= 90/100, every category >= 8.5/10, zero console/page errors, zero 404s.
