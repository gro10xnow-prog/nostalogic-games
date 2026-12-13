# Goli Fighter — 10-Phase Refactoring, Platform & Backend Integration Plan

**Target Repository:** `d:\Nostalogic Games`  
**Current Monolith:** `public/goli-fighter/index.html` (11,892 lines, 668,231 bytes)  
**Target Game Route:** `/goli-fighter/` (`public/goli-fighter/index.html`)  
**Pass Bar:** >= 90/100 overall AND >= 8.5/10 in every one of the 10 audit categories, with zero console/page errors and zero broken assets.

---

## File Ownership Boundaries

| Agent / Role | Owned Paths | Forbidden Paths |
|---|---|---|
| `@game-dev` | `public/goli-fighter/**`, `public/cards/goli-fighter.*` | `src/**`, `vercel.json`, `public/sw.js`, `public/js/nostalogic-bridge.js`, `supabase/**` |
| `@platform-dev` | `src/**`, `vercel.json`, `public/sw.js`, `public/js/nostalogic-bridge.js` | `public/goli-fighter/**`, `public/cards/**`, `supabase/**` |
| `@docs-and-edge` | `docs/goli-fighter-10-phase-plan.md`, `supabase/schema_stage3_goli.sql`, `supabase/functions/goli-fighter-reward/**` | `public/**`, `src/**` |
| `@auditor` | Read-only verification across all routes, schema & build | Must NOT edit any files |

---

## Phase 1: Asset & Manifest Hygiene

### Findings from `public/goli-fighter/` Audit
1. **Unused Individual Sprite PNGs (~25 MB):**
   - `public/goli-fighter/sprites/*/` contains unused individual frame PNGs (`01-idle.png`, `idle.png`, etc.) alongside the compiled sprite sheets.
   - **Action:** Remove unused individual PNGs from `public/goli-fighter/sprites/*/` (or move them outside `public/`).
2. **`chunnu` Manifest & Smear Defect:**
   - `chunnu_manifest.json` lacks the `id` key and uses `01-idle.png`-style filenames rather than `idle.png` used by the other 10 manifests (currently masked by a fallback at line 10407).
   - `chunnu_sheet.png` has a baked-in smear artifact on the `special` frame, currently worked around by a hardcoded clip hack (`if (charId === 'kader' && frameKey === 'special') drawW = 344` at lines 5311–5313).
   - **Action:** Normalize `chunnu_manifest.json` (`id: "chunnu"` and standard frame keys), clean the `chunnu_sheet.png` special frame, and delete the `drawW = 344` clip hack and dead `GROUND_OFFSETS` table (all `0.00` at lines 5277–5284).
3. **Eager Asset Loading (~33.5 MB at Boot):**
   - `initFighterSprites()` (line 3990) eagerly loads all 11 sprite sheets (~28 MB) at startup, and `<head>` has 8 `<link rel="preload">` arena JPGs (~5.5 MB).
   - **Action:** Lazy-load only the selected fighters' sprite sheets and active arena JPG per match, showing a lightweight transition/loading state when needed.

---

## Phase 2: Monolith Modularization & Build Cleanup

1. **Eliminate Single-File Monolith & 11 Bolted-On Patches:**
   - Split `public/goli-fighter/index.html` (1,667 lines `<style>`, 746 lines HTML, 7,395-line main `<script>`, and 11 separate `<script>` patches at lines 9851–11890) into clean ES modules under `public/goli-fighter/`:
     - `styles/` (`tokens.css`, `screens.css`, `hud.css`)
     - `data/` (`characters.js`, `stages.js`, `sprites.js`)
     - `engine/` (`sound.js`, `fighter.js`, `ai.js`, `combat.js`, `renderer.js`, `loop.js`)
     - `ui/` (`screens.js`, `music.js`, `bridge-ui.js`)
   - Fold all valid fixes from the 11 appended `<script>` patches directly into their owning modules.
2. **Remove External Runtime Tailwind CDN:**
   - Replace `<script src="https://cdn.tailwindcss.com"></script>` (line 35) with local compiled CSS so boot does not depend on an external JS compiler.
   - Replace `window.onload` (line 9827) with `DOMContentLoaded` so the UI becomes interactive immediately without waiting for all preloaded media.
3. **Hub Navigation:**
   - Ensure a clear `<a href="/" target="_self" aria-label="Back to Nostalogic Games">` link is present on the title/menu header, matching `/baari-jai/` and other Nostalogic routes.

---

## Phase 3: Physics Determinism & Core Loop (`dt`)

1. **60fps-Normalized Delta-Time (`dt`) Stepping:**
   - Currently `gameLoop` (lines 9531–9793) ticks physics, `hitStopFrames--` (line 9573), `ultiFreezeTimer--` (line 9539), `superFlashTimer--` (line 9598), and `stateTimer--` (lines 9632, 9645, 9679, 9699) once per `requestAnimationFrame`, causing gameplay to run 2x–2.4x fast on 120Hz/144Hz displays.
   - **Action:** Compute `dt = Math.min((now - lastTime) / 1000, 0.05)` (clamped to `0.05s` to prevent tunneling on tab switch) and convert frame-based timers/velocities to time-based (`dt * 60` scale or seconds).
2. **Loop Lifecycle & Array Caps:**
   - Pause `gameLoop` whenever `#screen-fight` is inactive or `document.hidden` is `true`; reset `lastTime` on resume.
   - Enforce hard length caps on `particles`, `floatingTexts`, and `projectiles` arrays to prevent unbounded memory growth during long matches.

---

## Phase 4: Canvas Rendering Optimization

1. **Remove Per-Frame `ctx.filter` & `shadowBlur` Bottlenecks:**
   - `Fighter.draw()` (lines 5258–5275) applies `ctx.filter = 'drop-shadow(...) brightness(...)'` and `ctx.shadowBlur = 36` on every frame.
   - **Action:** Replace per-frame `ctx.filter` with pre-tinted/pre-glowed offscreen canvas caches or lightweight composite passes, and remove `ctx.shadowBlur` from hot sprite draws.
2. **Text & Flag Caching:**
   - Cache `drawFitText` (lines 6112–6120) measured font sizes per `(text, maxWidth)` key instead of looping `ctx.measureText()` every frame.
   - Cache `goli_reduced_shake` in memory (updated on toggle) instead of calling synchronous `localStorage.getItem('goli_reduced_shake')` per frame in `gameLoop` (lines 9577, 9772) and `addTrauma` (line 6124).
   - Cap canvas DPR at `2` (`Math.min(window.devicePixelRatio || 1, 2)`).

---

## Phase 5: Event-Driven UI (Eliminate 12 `setInterval` Pollers)

1. **Kill All 12 Polling Intervals:**
   - Remove `syncRecords` (700ms, L9882), `selectOverlayEl` (400ms, L10698), `playing-focus` (200ms, L10712), preview pollers (L10956, L10967), `syncArenaUI` (300ms, L11089), VS pollers (L11223), `syncStrip` (150ms, L11295), `syncVictory` (120ms, L11509, L11515), and `applyMusic` (300ms, L11888).
   - **Action:** Emit explicit state-change events/callbacks when `matchState`, `currentScreen`, `selectStep`, `musicEnabled`, or `records` mutate.
2. **Stop Resize Roster Thrash:**
   - Remove the `window` `resize`/`orientationchange` handler (lines 10618–10623) that calls `renderCharacterCards()` and rebuilds the entire `#screen-select` DOM; handle responsive layout via CSS Grid/Flexbox.

---

## Phase 6: Input, Accessibility & Mobile Polish

1. **Scoped Keyboard Handling:**
   - `window` `keydown` (lines 3438–3441) currently calls `e.preventDefault()` on `ArrowUp/Down/Left/Right/Space/Tab/Enter` across all screens and modals, breaking keyboard navigation.
   - **Action:** Only call `e.preventDefault()` when `#screen-fight` is active and no modal/dialog is open; support `Escape` to close modals first, then pause during active fights.
2. **Safe `localStorage` Wrapper:**
   - Wrap all `localStorage` reads/writes (lines 3413–3426, 6124, 9443–9453, 9577, 9772, 9871–9872) in a shared `safeStorage` helper with `try/catch` so sandboxed/private browsers never throw `SecurityError`.
3. **Accessibility & Responsive Viewport:**
   - Ensure all interactive controls meet `>= 44px` touch targets with visible `:focus-visible` outlines.
   - Add `aria-live="polite"` regions for round announcements, KO/victory banners, and reward toasts.
   - Respect `@media (prefers-reduced-motion: reduce)` alongside the in-game `goli_reduced_shake` toggle.
   - Verify clean layout on both `375px` mobile (touch D-pad/action buttons) and `1280px` desktop with zero horizontal overflow.

---

## Phase 7: Nostalogic Bridge & One Wallet Wiring

1. **Load `/js/nostalogic-bridge.js`:**
   - Include `<script src="/js/nostalogic-bridge.js"></script>` in `public/goli-fighter/index.html`.
   - Display a compact header pill showing **Nostalogic One Wallet** (signed-in player + Won balance) or **Guest (On-Device)** status.
2. **Match Reward & Leaderboard Submission:**
   - On `ARCADE_ENDING` (line 9717) and `MATCH_OVER` (line 9731), compute deterministic `match_key` (e.g., `goli_${mode}_s${stage}_${timestamp}_${nonce}`) and submit rewards via the `goli-fighter-reward` Edge Function (with `NostalogicBridge.claimReward('goli-fighter', ...)` fallback if offline/legacy).
   - Post `GAME_READY` and `WALLET_DELTA` `window.parent.postMessage` lifecycle events when embedded.
3. **Platform Bridge Helpers (`@platform-dev`):**
   - Extend `public/js/nostalogic-bridge.js` with `getBalance()` (reading `player_wallet_balances`) and `spendCredits()` (calling `spend_credits` RPC) for future cosmetic/fighter unlocks, plus optional Realtime broadcast helpers for 6-letter room sync.

---

## Phase 8: Supabase Schema & Edge Functions

1. **Stage 3 Migration (`supabase/schema_stage3_goli.sql`):**
   - **`goli_leaderboard` table:** Global arcade scores, `best_street_rank`, `arcade_clears`, and `matches_won` with `anon, authenticated` public `select` RLS and `authenticated` `insert`/`update` RLS scoped to `auth.uid() = player_id`.
   - **`room_players` RLS cleanup:** Add `update` and `delete` policies allowing players (`auth.uid() = player_id`) and room hosts (`rooms.host_id = auth.uid()`) to update readiness or leave/kick slots cleanly.
   - **`spend_credits` RPC:** Idempotent `security definer` function keyed on `p_spend_key`, locking the player row `for update`, verifying `total_credits >= p_cost`, and deducting in strict **Won -> Bonus -> Purchased** order.
2. **Reward Verification Edge Function (`supabase/functions/goli-fighter-reward/index.ts`):**
   - Validates Supabase JWT via `Authorization: Bearer <token>`.
   - Enforces `0..100` credit bounds, valid `mode` (`arcade`, `vs`, `2p`, `daily`), `stage` (`1..10`), and `score` sanity checks.
   - Enforces per-player rate limiting (cooldown between claims + 24h credit cap) using `match_results`.
   - Idempotently writes `match_results`, mints `won` credits in `wallet_ledger`, and upserts `goli_leaderboard`, with full CORS preflight support.

---

## Phase 9: PWA Offline Caching & Performance

1. **Register Manifest & Service Worker in Goli Fighter:**
   - Add `<link rel="manifest" href="/manifest.webmanifest">` and register `/sw.js` in `public/goli-fighter/index.html`.
2. **Upgrade `public/sw.js` Runtime Caching (`@platform-dev`):**
   - Currently `public/sw.js` only precaches `['/', '/manifest.webmanifest', '/favicon.svg']` and never calls `cache.put()` on runtime fetches.
   - **Action:** Add runtime stale-while-revalidate / cache-first caching for `/goli-fighter/sprites/*`, `/goli-fighter/assets/arenas/*`, and `/goli-fighter/music/*` (with versioned cache-name cleanup on `activate`) so repeat sessions load near-instantly and work offline.

---

## Phase 10: QA Audit & Sign-off (`@auditor`)

`@auditor` will verify the built application (`npm run lint`, `npm run build`, and live `vite preview`) on **desktop (1280px)** and **mobile (375px)** across all 10 categories (10 pts each = 100 pts):
1. Asset & Manifest Hygiene
2. Modularity & Build Health
3. Physics Determinism (60Hz / 120Hz / 144Hz)
4. Canvas & Frame-Time Performance
5. Event-Driven UI (zero active polling intervals)
6. Input, Accessibility & Mobile UX
7. Nostalogic Bridge & One Wallet Wiring
8. Supabase Schema, RLS & Edge Function Verification
9. PWA Offline & Cache Behavior
10. Production Readiness (zero console errors, zero 404s)

**Sign-off Bar:** Overall >= 90/100, every category >= 8.5/10, zero console/page errors, zero 404s.
