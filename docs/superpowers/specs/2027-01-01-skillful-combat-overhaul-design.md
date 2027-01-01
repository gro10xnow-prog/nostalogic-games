# Goli Fighter: Skillful Combat Overhaul — Design Spec

**Date:** 2027-01-01
**Status:** Approved for planning (pending implementation plan sign-off)
**Approach:** Approach A — Centralized `COMBAT_CONFIG` + Pure Simulation First + Snapshot-Driven HUD/Skill Strip

---

## 1. Intent & Root-Cause Diagnosis

Playtesting revealed that matches configured for `99s` routinely end in **12–18 seconds**, and blindly repeating Special attacks (*"chokh bondho kore button tepa"*) can trap and defeat an opponent before real skill interactions happen. Codebase inspection identified five concrete causes:

1. **Glass-cannon HP vs. high damage (`~5–6 hits = KO`):** Roster `maxHp` is `96–112` (Boss `145`) while regular Specials deal `15–19 dmg`, EX Specials deal `21+`, and Ulti fires 3 overlapping orbs (`~39–45 dmg`).
2. **Zero-cost, zero-cooldown Special machine-gunning:** Regular `special` costs `0` Josh, has `0` cooldown, no active-projectile cap, and finishes in `18f` (`0.30s`) — allowing ~3 fireballs per second (`dir_special` is also zero-cost/zero-cooldown).
3. **Unavoidable knockdown + guard-crush loop:** Regular fireball hitboxes are `134×134 px` (`164×164 px` EX) against a `~156 px` jump apex, trigger `14f` Super Flash + `knockdown_arc` on every hit, and drain `1.4×` Guard Meter on block (`4` blocks = instant Guard Crush).
4. **No whiff punishment or ranged Parry reward:** Recovering in `12f` (`0.20s`) keeps spammers safe even on dodge, and Parrying a projectile from fullscreen only stuns the caster out of punish reach.
5. **Oversized melee hitboxes (`163–211 px` reach on a `960 px` stage):** Neutral spacing collapses into button trading with zero stale-move penalty for repeating one button.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **35–55s tense arcade rounds** on a **`60s` clock** (~12–16 clean hits / 3–4 full combos to KO).
- **Zero special-spam stunlocks:** shared cooldown, 1 active orb cap, jumpable projectile height, real punishable recovery, and lower guard drain on normal zoning blocks.
- **Full 4-pillar skill loop:** (1) Fakiri Parry (`12f`) **reflects** projectiles back faster & stronger, (2) **Goli Burst** combo escape (`33%` Josh while hit), (3) jumpable fireballs + anti-air Launchers + **`WHIFF PUNISH!`** / **`COUNTER HIT!`** bonus windows, (4) Grab beats blocking + **Stale-Move Decay** penalizes mashing.
- **Readable skill visibility:** Special cooldown bar under Josh + touch `SPEC★` cooldown fill + crisp live callouts + Match Over Skill Breakdown Strip (`Parries`, `Reflects`, `Whiff Punishes`, `Bursts`, `Max Combo`).
- **Beginner-accessible curve:** Easy 6-button controls for Dhaka mobile/PC players and streamers, while Stage 1–2 CPU scales gently (`0.65×` → `1.45×`) so players learn defense organically.

### Non-Goals
- Rewriting fighter sprite sheets, arenas, or sound assets.
- Changing the 6-button control layout or adding motion-input barriers (`QCF` / `DP`).
- Adding online netcode, ranked MMR matchmaking, or replay recording.

### Anti-Goals
- Cluttering the fight HUD or Victory screen on `390×844` mobile viewports.
- Making casual players feel locked out by frame-tight execution requirements.
- Breaking **"Rasta Clear!"** Bonus Mode pacing (Bonus Mode uses a faster `1.0s` cooldown so clearing 5 gridlock Teslas stays punchy).

---

## 3. Approaches Considered

| Approach | Summary | Trade-off | Decision |
|---|---|---|---|
| **A — Centralized `COMBAT_CONFIG` + Pure Simulation First** | Single declarative `COMBAT_CONFIG` in `data.js`, wired into `fighter.js`, `match-session.js`, and `ai.js`, surfaced strictly through `getSnapshot()` into HUD, touch controls, and Match Over Skill Strip. | Touches ~8 files cleanly; 1-line future tuning and full headless determinism tests. | **Selected** |
| **B — Inline Hotfix Tweaks Only** | Patch HP/damage numbers directly inside `fighter.js` / `ai.js` without shared config or HUD/Match-Over visibility. | Faster upfront, but players can't see cooldowns or skill stats, and future tuning drifts across files. | Rejected |

---

## 4. Approved Design Decisions (`COMBAT_CONFIG`)

| System | Key Values |
|---|---|
| **Round Clock** | `roundTimeSec: 60` (Bonus stays `45s`) |
| **HP Scale (`1.75×`, rounded nicely)** | `kader: 185`, `haji: 215`, `bagh: 175`, `jamuna: 175`, `baul: 170`, `rupa: 170`, `aparajita: 190`, `borobhai: 245`, `phatakeshto: 185`, `shesh_alam: 195`, `escobar: 195`, `baba_dewan: 195`, `game_baba: 180` (`jashim` hidden pool: `245`) |
| **Special Cooldown (Shared)** | `specialCooldownTicks: 132` (`2.2s` normal / Training), `bonusSpecialCooldownTicks: 60` (`1.0s` Bonus Mode) |
| **Projectile Cap & Sizing** | `maxActiveProjectilesPerFighter: 1` (non-Ulti); regular orb `radius: 34` (`68 px` tall, jumpable), `damage: 12`, `36f` total (`10f` startup + `26f` punishable recovery), **no** Super Flash / **no** `knockdown_arc`. EX (`33%` Josh) `radius: 44`, `damage: 17`, keeps Super Flash + knockdown. Ulti: `3 × 10` dmg, `radius: 64`. |
| **Projectile Clash** | Opposing non-Ulti projectiles overlapping mid-air destroy each other with sparks + `'⚡ CLASH!'` callout. |
| **Guard vs. Zoning** | Blocking regular projectile drains `0.7×` Guard (`guardDrainRegularProjMult: 0.7`) instead of `1.4×`. |
| **Fakiri Parry (`[R]`)** | `parryWindowF: 12` (`0.20s`), `parryTotalF: 14` whiff recovery; melee parry stuns attacker `24f` (`+20 Josh`, `'FAKIRI PARRY!'`). **Projectile Parry REFLECTS** orb: `vx *= -1.45` (capped `22 px/tick`), `damage *= 1.25`, flips `owner`, `+15 Josh`, `'✨ REFLECT!'` (max `4` reflects per orb to prevent infinite ping-pong). |
| **Goli Burst Escape** | Pressing `parry` while in `hit` or `knockdown_arc` with `josh >= 33` spends `33` Josh, resets to `idle`, grants `18f` invuln, pushes attacker back (`±13.5 vx`), emits `'💥 GOLI BURST!'` + radial shockwave ring. |
| **Footsies & Melee Reach (~18% tighter)** | `punch / air_punch: 132`, `kick / air_kick / sweep: 172`, `launcher / dir_special: 162`, `grab: 112` (grab distance check scaled to match). |
| **Stale-Move Decay** | Track last 3 attack keys per fighter within `staleWindowTicks: 240` (`4.0s`). On 3rd+ consecutive identical move: `damage *= 0.60`, downgrade heavy stagger to light flinch, dim hit sparks, subtle `'STALE!'` floating tag. |
| **Counter-Hit & Whiff Punish** | Startup hit (`!hasDealtHit && active window or earlier`) → **`COUNTER HIT!`** (`1.20×` dmg, `+2` hitstop). Post-active recovery hit (`!hasDealtHit && past active window`) → **`WHIFF PUNISH!`** (`1.20×` dmg, `+6 Josh`, `+2` hitstop). |
| **CPU Difficulty Curve** | Respects `specialCooldown` & 1-orb cap; `difficultyScale = campaign ? Math.min(1.45, 0.55 + arcadeStageNum * 0.11 + (isBoss ? 0.15 : 0)) : (isBoss ? 1.2 : 0.9)`. |
| **HUD & Match Over Skill Strip** | `4px` cooldown bar beneath each fighter's Josh meter + `--cd-pct` fill/dim on touch `SPEC★` (`KeyH`). Match Over `#vicSkillStats` pill strip shows `Parries`, `Reflects`, `Whiff Punishes`, `Bursts`, `Max Combo`. |

---

## 5. Open Builder Calls
- Standard cooldown (`132f`) applies in `TRAINING` mode as well so players build authentic match muscle memory.
- `#vicSkillStats` shows **P1's stats** in `1P` / `ARCADE` / `TOURNAMENT`, and the **winner's stats** in `2P` (hidden in `BONUS` mode since Victory overlay does not show during Bonus).
- Existing tests asserting legacy constants (`parryWindow === 9`, `stateTimer === 20`) will read directly from `COMBAT_CONFIG`.
