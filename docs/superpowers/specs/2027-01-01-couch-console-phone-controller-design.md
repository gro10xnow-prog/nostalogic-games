# Goli Fighter — Phase A Design Spec: Couch Console & Wireless Phone Controller

**Date:** 2027-01-01
**Status:** Approved for planning (pending implementation plan sign-off)
**Approach:** Approach 1 — Zero-Dependency Native Supabase Realtime Phoenix WebSocket + Local Pure-JS QR Canvas Encoder

---

## 1. Intent & Player Experience

Turn any PC, laptop, or TV running `/goli-fighter/` into a **Dhaka Couch Console**:
- **Zero login, zero app install:** Players scan a giant QR code (or type a 4-letter Room Code) on their phone browser and immediately connect to **P1** (1P vs CPU / Arcade / Bonus) or **P1 + P2** (2P Couch Versus).
- **Full Console Control:** Phones navigate **both menus** (Title, Mode, Fighter Select, Arena Select, Rematch) **and live combat** — auto-switching between a **Couch Remote** and a **Forced-Landscape Arcade Fightstick** with live HP/Josh/`SPEC` cooldown telemetry and haptic vibration.
- **Plug-and-Play Hardware Gamepads:** USB/Bluetooth controllers (`navigator.getGamepads()`, Xbox/PS/Android standard mapping) work simultaneously with zero setup.
- **Keyboard Fallback Always Live:** Local keyboard never locks out, even while phones are paired.

---

## 2. Approaches Considered

| Approach | Summary | Trade-off | Decision |
|---|---|---|---|
| **1 — Native Phoenix WS + Pure-JS QR Canvas** | ~130-line pure-ESM WebSocket client speaking Supabase Realtime Broadcast (`wss://efknihcqfzcbgpksapyq.supabase.co/realtime/v1/websocket`) + compact pure-JS QR Version 1–6 `<canvas>` renderer. | ~4 KB total, zero external CDN dependencies on Bangladesh 4G, 100% unit-testable with mock WebSocket in Vitest. | **Selected** |
| **2 — CDN `@supabase/supabase-js` + External QR Image API** | Load full SDK + QR PNGs from third-party CDNs at runtime. | Adds external failure points, heavier mobile boot on 4G, harder offline testing. | Rejected |

---

## 3. Transport & Protocol (Supabase Realtime Broadcast)

- **Endpoint:** `wss://efknihcqfzcbgpksapyq.supabase.co/realtime/v1/websocket?apikey=<PUBLISHABLE_KEY>&vsn=1.0.0`
- **Channel Topic:** `realtime:goli-pad-<ROOM>` (4-char uppercase code excluding ambiguous `0`, `O`, `1`, `I`).
- **Channel Config:** `{ config: { broadcast: { self: false, ack: false } } }`
- **Keepalive & Recovery:** 25-second Phoenix `heartbeat` + jittered exponential reconnect (`400ms → 800ms → 1.6s → 3s` max).
- **Zero SQL migration needed:** Pure ephemeral Realtime Broadcast (no DB tables or RLS changes required).

### Message Events (`event: "broadcast"`, `payload.event`)
| Event | Direction | Payload | Purpose |
|---|---|---|---|
| `join` | Phone → Host | `{ clientToken, preferSlot? }` | Claim P1/P2 or reclaim existing slot after wake/reconnect |
| `slot_ack` | Host → Phone | `{ clientToken, slot, accepted, screen, mode, reason? }` | Confirm assigned slot (`1`/`2`) or room-full state |
| `switch_slot` | Phone → Host | `{ clientToken, targetSlot }` | Lobby 1-tap P1 ↔ P2 swap |
| `input_dir` | Phone → Host | `{ slot, clientToken, mask, seq, ts }` | Held 4-bit direction bitmask (`L=1, R=2, U=4, D=8`) |
| `input_action` | Phone → Host | `{ slot, clientToken, action, ts }` | Discrete combat action (`punch`, `kick`, `parry`, `grab`, `special`, `dir_special_fwd`, `dir_special_down`, `ulti`, `dash_left`, `dash_right`) |
| `menu_nav` | Phone → Host | `{ slot, clientToken, cmd }` | Menu navigation (`up`, `down`, `left`, `right`, `confirm`, `back`, `toggle_arena`, `bonus`) |
| `telemetry` | Host → Phones | `{ screen, matchState, mode, p1, p2, clock }` | ~10Hz compact sync (`name`, `hp`, `maxHp`, `josh`, `cdPct`, `roundsWon`) |
| `haptic` | Host → Phone | `{ slot, pattern }` | Instant vibration cue (`hit`, `heavy`, `parry`, `reflect`, `burst`, `ko`) |
| `ping` / `pong` | Bidirectional | `{ ts }` | Live RTT pill on phone controller |

---

## 4. Resilience & Safety Rules (Dhaka 4G / Lock-Screen)

1. **500ms Dead-Man Switch:** If a paired phone stops sending `input_dir` updates/keepalives for `> 500ms`, `InputHub` automatically clears that phone's held direction bitmask so fighters never walk endlessly into attacks.
2. **Instant Slot Reclaim:** Phone persists `clientToken` (plus room code) in `sessionStorage`. Reconnecting after a lock-screen or 4G blip sends `join` with the same `clientToken` and immediately reclaims the exact P1/P2 slot without kicking players.
3. **Non-Blocking Reconnect Indicator:** If no heartbeat/packet arrives for `> 1.5s`, the big screen shows a subtle `📱 P1 RECONNECTING…` pill (never pauses or blocks keyboard fallback).
4. **Screen Wake Lock:** Phone controller requests `navigator.wakeLock?.request('screen')` on join and re-requests on `visibilitychange`.

---

## 5. UI & Ergonomics

### Big Screen (`/goli-fighter/`)
- Prominent **`📱 CONNECT PHONE`** button on **Title** & **Mode Select** screens (usable across Arcade, 1P, 2P, and Bonus).
- **Pairing Modal (`#couchPairModal`):** Giant local-canvas QR code (`.../goli-fighter/controller/?room=XXXX`), bold spaced 4-letter Room Code, live `P1` / `P2` status cards (showing `CONNECTED` / `RECONNECTING` / `SCAN TO JOIN` + ping), `NEW ROOM` button, and `READY — PLAY!` button.
- Compact floating **Couch Status Pill** during menus/fights showing connected phone dots (`P1 ●`, `P2 ●`) and clickable to re-open the QR modal.

### Phone Controller (`/goli-fighter/controller/`)
- **Join Screen (if no `?room=` param or disconnected):** Clean dark-arcade 4-letter code entry + `CONNECT` button.
- **Auto-Switching Modes:**
  - **Menu Remote (`screen !== 'fight'` or Victory/Continue):** Large thumb `D-PAD`, glowing `CONFIRM` / `SELECT`, `BACK`, `SWAP P1/P2`, and quick `REMATCH` / `ROSTER` buttons.
  - **Forced-Landscape Arcade Fightstick (`screen === 'fight'`):** 8-way thumb D-pad (left, slide-to-steer + double-tap dash), ergonomic 6-button arc right (`PUNCH`, `KICK`, `SPECIAL` with live `--cd-pct` fill, `ULTI` pulsing gold when 3 bars full, `GRAB`, `PARRY`), compact top telemetry strip (`P1/P2` badge, fighter name, live HP bar, Josh bar, RTT ms), and gentle portrait-rotate overlay when held vertically.
