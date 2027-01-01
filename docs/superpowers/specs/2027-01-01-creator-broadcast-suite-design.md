# Goli Fighter — Phase B Design Spec: Creator & Tournament Broadcast Suite

**Date:** 2027-01-01
**Status:** Approved for planning (pending implementation plan sign-off)

---

## 1. Intent

Make **Goli Fighter: Dhaka Showdown** immediately streamable and clip-worthy for Bangladeshi creators (Ayman Sadiq, Tahsan, Dhaka streamers) and sponsor/tournament broadcasts (bKash, Inception Games) directly from any laptop or OBS Browser Source — zero third-party overlay software required.

---

## 2. Core Capabilities

1. **1-Click Stream / Broadcast Mode**
   - Accessible from Title (`#btnBroadcastTitle`), Mode Select (`#btnBroadcastMode`), `F9` hotkey, or a subtle hover-only top-right `#broadcastTogglePill` when Stream Mode is active (so streamers are never locked out).
   - Fully honors existing `?stream=1` plus OBS URL presets: `?p1name=&p2name=&ft=2|3&event=&preset=dhaka|bkash|inception|custom&cam=off|bl|br|tr&guide=0`.
2. **Live Series Scoreboard (`OFF / FT2 / FT3`)**
   - Custom P1/P2 creator tags (e.g., `AYMAN SADIQ` vs `TAHSAN`).
   - Automatically tracks match wins on `MATCH_OVER`, highlights **`SERIES CHAMPION!`** when target wins are reached, and offers `+1 / -1 / RESET` quick controls in the Broadcast Deck.
3. **Sponsor / Event Badge Slot**
   - Built-in color-themed text badge presets (`DHAKA SHOWDOWN`, `bKash SHOWDOWN`, `INCEPTION ESPORTS`, `CUSTOM`) plus free-text brand/channel label. Zero external trademark images bundled without consent.
4. **Webcam Corner Safe-Zone (`OFF / B-LEFT / B-RIGHT / T-RIGHT`)**
   - Automatically shifts Nadia's comms card (`#guideComms`) away from the chosen facecam corner so overlays never collide.
   - Optional dashed `16:9` alignment frame (`OBS CAM GUIDE`) for instant webcam placement in OBS.
   - Optional toggle to hide Nadia (`gf-hide-nadia`) for pure esports broadcasts.
5. **Upgraded 1200×630 PNG Victory Share Card (`share-card.js`)**
   - Embeds live **Skill Breakdown Stats** (`PARRIES · REFLECTS · WHIFF PUNISH · BURSTS · MAX COMBO`).
   - Displays custom creator tags, active `FT2/FT3` series score, and Event/Sponsor footer badge when enabled.

---

## 3. Non-Goals & Anti-Goals
- No backend tables, logins, or external streaming SDKs required.
- No bundled third-party brand logos (text-styled theme pills only).
- Never clutters normal non-stream gameplay or blocks touch controls on `390×844` mobile.
