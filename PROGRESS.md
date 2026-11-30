# CARAPACE — Progress

**Status: complete.** All ten milestones are built, integrated, tuned and documented. No known blocking bugs.

Last updated: 2026-11-30 (post-playtest retune).

---

## Playtest retune (2026-11-30)

- Normal spawn budgets cut roughly 40%, with a final-22% taper, a 90-enemy concurrency ceiling and a 60-projectile enemy-shot ceiling.
- Shooter patterns and counts reduced; stacking spawners (grubs, termite nests, Fecund elites) and Aphid healing nerfed.
- 25% max-HP recovery between waves; Normal enemy damage ×0.70; lower enemy HP/damage scaling.
- Starters buffed (Thumbtack default for Clank, Thorn 14, Frost Dew 13 with pierce); Lumen's wave-6 stall fixed.
- Negative armour and melee Range now have their documented effects; settings, keybind backups and the All Stats sheet clarified.
- Final fixed-seed sample: 10 wins / 10 runs, all six base characters reaching wave 20. Full player-feedback QA is in `QA_REPORT.md`.

---

## Current state

| Area | State |
|---|---|
| Entry point | `index.html` runs over `file://`; classic script order |
| Engine | Fixed 60 Hz simulation, interpolated render, DPR scaling, letterbox, pause on blur, camera lead |
| Input | WASD + arrows, mouse, gamepad (radial deadzone), rebinding, dash, pause, menus |
| Combat | 6 weapon slots, auto-aim/manual aim, 30 weapons, tiers, merges, class sets |
| Enemies | 24 types, 4 elite modifiers, 2 three-phase bosses, grid separation, telegraphs |
| Waves | 20 authored + endless, 6 difficulties, modifiers, clear chain/vacuum |
| Meta | 12 characters, 85 items, 48 achievements, codex, daily, records, unlocks |
| UI | Title, select, shop, level-up, cache, pause, death, victory, collection, achievements, settings, credits, tutorial |
| Audio | Synthesized SFX, voice limits, compressor, generative music + intensity layer |
| Persistence | Profile/settings/run v3, corrupt-save safety, storage-unavailable notice |
| Performance | 320 enemies + 1,487 projectiles: 0.85 ms update + 5.72 ms draw at 1080p |
| Docs | DESIGN, README, PLAN, PROGRESS, CHECKLIST, BALANCE |

---

## Build log

### M0 — Concept and design
- Brainstormed Hive Heist, Porchlight, Gutter Run, Sporeling and CARAPACE.
- Chose CARAPACE; wrote `DESIGN.md` with the Molt, palette, file plan, formulas and risks.

### M1 — Engine and movement
- Wrote util/save/input/audio/gfx, fixed-step loop, scaling and camera.
- Tuned acceleration, deceleration, reversal, wall sliding, dash, squash/lean and dust.
- Added F3 overlay, seed input, menu navigation and gamepad support.

### M2 — Combat core
- Added pools, spatial hash, factories, player, weapons, projectiles, pickups, particles, decals.
- Implemented auto-aim, crits, armour, dodge, pierce, bounce, boomerang, lob, chain, cone, orbits, mines, turrets.
- Stress-tested 300+ enemies and 1,000+ projectiles; later optimized the draw path.

### M3 — Waves
- Added 20 wave definitions, budgets, mixes, elites, modifiers, timer, spawn telegraphs, intro banner, wave-clear chain and pickup vacuum.
- Added banking of uncollected crumbs and the double-payout next wave.

### M4 — Build and shop
- Added 28 level-up cards, four-card rolls, rerolls, shop offers, locks, sell, merge, price scaling, full-slot modal.
- Implemented shell layers/pips, Molt burst, SOFT window, Ecdysis, boss slams eating layers.
- Added stats panel and tooltips with formulas.

### M5 — Content
- 30 weapons, 85 items, 12 characters, 24 enemies, 4 elite modifiers, 2 bosses, 20 waves, 6 difficulties, 48 achievements.
- Added bestiary/codex, unlock conditions, daily challenge and endless mode.

### M6 — Juice
- Hit flash, knockback, hit-stop, trauma shake, damage numbers with merging, death particles/decals, pickup magnetism and rising ticks, muzzle flashes, trails, hurt vignette, low-HP pulse, level-up ring, wave banners, smooth UI numbers, hover/press states.

### M7 — Audio
- Synthesized weapon/hit/crit/death/pickup/hurt/dash/level/wave/shop/boss/explosion/heartbeat sounds.
- Per-sound pitch/volume variation, voice caps, compressor, generative music with menu/wave/boss intensity.

### M8 — UI and persistence
- All screens, tutorial hints with skip, settings (volumes, shake, effects, aim, DPS, UI scale, colourblind, speed, pause-on-blur, fullscreen, rebinding, reset).
- Profile stats, records, per-character bests and difficulty win markers, save/continue, corrupt-save handling.

### M9 — Balance
- Added headless bot with weapon-first shopping, kiting, projectile avoidance, dashing and melee closing.
- Lowered waves 3–6 budgets; made wave 4 a chaser breather; delayed first elites; tuned starters.
- Fixed boss stalls: boss targeting priority, no healer healing on bosses, anti-stall burrow to 270 units.
- Final sample: Clank W20, Scythe W20, Zip W20, Orb L20 (boss timeout), Lumen L2, Sting W20 → 4/6 wins. Details in `BALANCE.md`.

### M10 — QA and docs
- Syntax-checked every JS file; removed all placeholder strings.
- Drew every UI screen in the browser; fixed NaN death stats, double-formatted damage, victory column overlap, icon-label overlap, truncated shop items (now scrollable), full-slot merge value loss, and a crash when death/victory had no run.
- Verified wave clear → level-up → shop purchase; save snapshot + continue; tutorial toast.
- Verified both boss paths (phase 0→1→2, death, wave clear; wave 10 in 52 s with a strong build).
- Optimized rendering: batched enemy bullets (~23 ms → ~2 ms at 1,500 shots), cached small-bug art (enemies ~28 ms → ~3.3 ms at 320), cached common player shots.
- Wrote README, PLAN, PROGRESS, CHECKLIST, BALANCE; updated DESIGN formulas and counts.

---

## Verification log

| Check | Result |
|---|---|
| `node --check` every `.js` | Pass |
| TODO/FIXME/placeholder scan | None |
| All UI screens drawn in browser | Pass, no exceptions |
| Title → characters → weapon → wave 1 | Pass |
| Wave 1 combat (25 kills, 459 damage in smoke run) | Pass |
| Wave clear → level-up → shop purchase | Pass |
| Save at shop + Continue restores wave/HP/crumbs/offers | Pass (`wave 7, hp 50, crumbs 77, offers 4, weapons 6`) |
| Tutorial toast text | Pass (`MOVE with WASD or the arrow keys`) |
| Boss 10: phases 0→1→2, death, wave clear | Pass (52.3 s, 1 boss, 0 enemies left) |
| Boss 20: final boss killed in bot wins | Pass (Zip/Sting won at wave 20) |
| Full-slot merge | Pass (6 weapons stay, one tier rises, crumbs deducted, offer sold) |
| Stress: 320 enemies + 1,487 projectiles | 0.85 ms update + 5.72 ms draw |
| Stress: 1,500 enemy bullets | ~2.0 ms projectile draw |
| Save storage unavailable | Defensive try/catch + notice |
| Corrupt/old save | Shape-merged; no crash |

### Environment note

The browser preview tab reports `visibilityState: 'hidden'`, so `requestAnimationFrame` is frozen there. Testing therefore used the fixed simulation directly (`World.update(1/60)`), explicit `Gfx.begin` / `UI.begin` / `Game.draw` frames, and in-browser direct API calls. This is sufficient for logic, layout and frame-time checks, but not for judging game feel at 60 Hz in real time. A human should play a full run in a visible tab.

---

## Known issues

None known that block play. Non-blocking limitations are listed in `BALANCE.md` and at the end of `CHECKLIST.md`.

## If work resumes

1. Read `PLAN.md`, `PROGRESS.md` and `CHECKLIST.md`.
2. Run `node --check` over `js/**/*.js`.
3. Open `index.html` in a visible browser; play wave 1 and confirm movement/feel.
4. Use `?sim=6` for a fresh balance sample.
5. Remaining polish ideas: touch controls, online daily leaderboard, more boss attack patterns, per-weapon kill stats on the death screen.
