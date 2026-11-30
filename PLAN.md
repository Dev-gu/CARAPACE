# CARAPACE — Build Plan

## Goal

Ship a complete, polished, bug-themed arena-survival roguelite that runs by double-clicking `index.html`, with zero external assets. It must have perfect WASD movement, automatic weapons, timed waves, a between-wave shop, the Molt twist, 12 characters, 30 weapons, 85 items, 26 enemies, 20 waves, two bosses, six difficulties, 48 achievements, synthesized audio, full UI and persistence — and it must hold 60 FPS with 300+ enemies and 1,000+ projectiles.

The full requirement audit is in `CHECKLIST.md`; the formulas and measured balance results are in `BALANCE.md`; the design and architecture are in `DESIGN.md`.

---

## Milestones

| # | Milestone | Status |
|---|---|---|
| M0 | Five concepts, chosen concept, Design & Architecture Document | **Done** — `DESIGN.md` |
| M1 | Fixed-timestep loop, 1920×1080 scaling/letterbox, input (keyboard/mouse/gamepad), camera, debug overlay, movement feel | **Done** |
| M2 | Pools, spatial hash, enemies, collision, 3+ weapons, crumbs, stress test | **Done** — stress frame measured |
| M3 | Wave timer, budgets, spawn telegraphs, wave-clear chain/vacuum | **Done** |
| M4 | Level-ups, shop, items, weapon merging, stats panel, the Molt | **Done** |
| M5 | All characters, weapons, items, enemies, elites, 20 waves, both bosses | **Done** |
| M6 | Juice: flashes, knockback, hit-stop, shake, numbers, decals, pickups, banners, UI feedback | **Done** |
| M7 | Synthesized SFX, voice limiting, compressor, generative music and intensity layer | **Done** |
| M8 | All screens, tutorial, settings, collection, achievements, saving, daily, endless | **Done** |
| M9 | Headless bot, survival tuning, boss anti-stall, economy tuning | **Done** — see `BALANCE.md` |
| M10 | Full QA against the brief, edge cases, performance, visual pass, docs | **Done** |

### M1 acceptance notes

- Move vector from all held keys, opposite keys cancel, normalised diagonals.
- Acceleration 3750 u/s²; stop 5000 u/s²; reversal ×2.2. Full speed in ~0.08 s, stop in ~0.06 s.
- Per-axis wall resolution, no enemy blocking, keys cleared on blur, gamepad radial deadzone 0.2.
- Squash/lean/dust, dash with i-frames and afterimages.

### M2 acceptance notes

- Fixed pools: 700 enemies, 3,200 projectiles, 1,500 particles, 520 pickups, 110 texts, 64 decals, 90 clouds, 20 turrets, 40 orbs/mines, 140 markers, 100 FX.
- Spatial hash cell 96, rebuilt each step; nearest-target search and separation.
- 320 enemies + 1,487 projectiles: 0.85 ms update + 5.72 ms draw at 1920×1080 in the local browser.

### M5 acceptance notes

- 30 weapons (8 melee / 9 ranged / 7 elemental / 6 support).
- 85 items (28/27/20/10 by rarity), 20 achievement-unlocked.
- 26 bestiary entries: 24 enemies + 2 three-phase bosses, 4 elite modifiers.
- 12 characters, 6 unlocked at start.
- 20 waves plus endless, 6 difficulties, 48 achievements.

### M9 acceptance notes

- Bot shops once per wave, prioritises weapons, kites, dodges projectiles, dashes when surrounded, and closes distance with melee builds.
- Bosses are prioritised by weapons when in range; healers cannot heal bosses; bosses burrow toward the player if they stay too far for 2.2 s.
- Post-playtest fixed-seed sample: **10 wins / 10 runs**, all six base characters reaching wave 20. See `BALANCE.md`.

### M10 acceptance notes

- `node --check` on every JS file; zero TODO/FIXME/placeholder strings.
- All UI screens drawn in-browser without exceptions.
- Wave clear → level-up → shop → save/continue exercised.
- Both bosses phase through 0 → 1 → 2 and die; wave clears.
- Stress measurements after projectile batching and small-enemy sprite caches.

---

## Architecture in one screen

```
data/*.js  →  Build.compute  →  stats + specials
                  ↓
Input → Player → Weapons → Projectiles → SpatialGrid → Enemies
          ↑                                  ↓
          └──────── Pickups ← Kills ←────────┘
                  ↓
        Molt / Ecdysis → WaveDirector → Level-ups → Shop → next wave
                  ↓
        Save (profile/settings/run)
```

- `World` owns exactly one wave, rebuilt from the persistent `run` object at wave start.
- `run` is the durable run state (weapons, items, crumbs, HP, seed, stats, offers, locks).
- Level-up, cache and shop are separate screens, not world states.
- The world snapshot is written to localStorage at the start of every shop.
- All content is data; engine code never hard-codes a weapon/item/enemy list.

---

## Risks and mitigations

| Risk | Mitigation | Result |
|---|---|---|
| `file://` blocks ES modules | Classic scripts with a fixed order; no fetch | Runs by double-click |
| 300+ enemies/1,000+ projectiles too slow | Pools, grid, culling, cached small-bug art, batched enemy bullets, cached shot sprites | 6.6 ms measured stress frame |
| Molt trivialises damage | Regrow is kill-gated, SOFT is punishing, boss slams eat layers | Playable risk/reward |
| Boss fights stall behind add walls | Weapons prioritise bosses in range; healers cannot heal bosses; anti-stall burrow | Both bosses phase and die |
| UI screens half-finished | Vertical slices; every screen drawn and smoke-tested | All screens render |
| Save corruption | Versioned keys, shape-merge, try/catch, notices | Defensive load |
| Item specials sprawl | Central `specials` flags in `Build.compute` / `World`, documented | 85 items share hooks |
| Run snowballs out of control | Wave budgets, prices, reroll costs, boss HP multipliers, bot tuning | 4/6 bot wins |
| Readability in chaos | Single danger colour + diamond shape, player glow, shell ring, outlines, reduced-FX mode | Verified in close-up |

---

## Decisions log

1. **CARAPACE** chosen over Hive Heist, Porchlight, Gutter Run and Sporeling because molting makes theme and mechanic the same idea.
2. **1920×1080 logical resolution**, letterboxed, DPR-aware, because it gives stable composition and crisp vector art at any window size.
3. **Classic scripts** because ES modules do not load from `file://`; one global scope is acceptable for a self-contained game.
4. **One World per wave**, rebuilt from `run`, because it makes wave transitions, saves and shop phases deterministic and cheap.
5. **Fixed pools** for every frequently spawned entity; no per-frame entity allocation.
6. **Spatial hash cell 96**; nearest-target expands ring by ring; separation samples a bounded neighbour count.
7. **Damage** = `(weapon damage × tier multiplier + flat) × (1 + damage% + tag%) × (1 + class%)`; tiers 1/1.6/2.4/3.6.
8. **Armour** = `armor / (armor + 55)`, capped 70%; **dodge** capped 60%.
9. **Enemy HP** = `base × (1 + 0.14(w−1) + 0.012(w−1)²) × danger HP`; boss HP = `base × bossHpMul × (1 + 0.15(w−1))` with 3.0/3.8.
10. **Enemy damage** = `base × (1 + 0.045(w−1)) × danger damage`; Normal uses ×0.70.
11. **XP** = `10 + 6L + 1.9L^1.4`; kills give 0.7 XP, crumbs give 0.5 × value. Runs start with 18 crumbs.
12. **Prices** = `base × 1.08 × (1 + 0.08(w−1)) × rarity`; reroll = `(8 + 6r) × (1 + 0.05(w−1))`.
13. **Normal is the tutorial difficulty**; five Danger tiers add HP, damage, speed, crumbs and luck, unlocked by wins.
14. **Boss anti-stall** teleports a boss that stays >820 units away for 2.2 s to 270 units from the player, with a ring and banner.
15. **Healers do not heal bosses**; without this, a few Aphid Nurses out-sustained whole builds and stalled wave 10.
16. **Weapons prioritise the boss** when it is inside their range; previously a screen of adds meant the boss was never targeted.
17. **Small enemies (r ≤ 14)** use a cached copy of their exact vector art, rotated toward movement, to keep swarms cheap.
18. **Enemy bullets are batched** into halo/body/highlight paths; player shots use cached sprites. This cut projectile draw cost from ~23 ms to ~2 ms at 1,500 shots.
19. **Tutorial hints are first-run only**, with a **SKIP HINTS** button; the choice is persisted.
20. **Balance is tuned with a headless bot**, but human feel remains the priority; melee builds get a closing behaviour in the bot so simulations are not biased against them.
21. **Full-slot weapon purchases** open a merge/replace modal; merging consumes the new copy and upgrades one owned copy, preserving the rest of the loadout.
22. **No external services, assets or dependencies**; the game is fully offline and self-contained.

---

## Known limitations

See the final section of `BALANCE.md` and `CHECKLIST.md`. The main ones are: no touch/mobile controls (desktop keyboard/gamepad target), daily challenge has no online leaderboard, and the preview environment's hidden tab prevents a true hardware FPS reading — the stress result is a canvas frame-time measurement instead.
