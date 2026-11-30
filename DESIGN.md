# CARAPACE — Design & Architecture Document

*A skittering survival. Top-down arena roguelite. Bugs, crumbs, and one very stubborn beetle.*

---

## 1. Concept invention

### The five brainstormed concepts

| # | Title | Setting | Hero | Enemy theme | Drop | Weapon flavour | Tone | Palette | Twist |
|---|-------|---------|------|-------------|------|----------------|------|---------|-------|
| 1 | **CARAPACE** | The Underboard — the wet crawlspace under a porch at midnight, lit by one bulb | Beetle knights defending a crumb hoard | Invasive bugs pouring from the cracks | **Crumbs** | Junk-forged: thorn lances, tack guns, bottle-cap saws | Scrappy, warm, deadpan funny | Wet green, moss, amber, cream | **Molting**: your shell layers absorb hits; each one you lose bursts outward and leaves you soft and fast |
| 2 | **HIVE HEIST** | Inside a vaulted wasp hive | A bee thief stealing royal jelly | Guard wasps and drones | Royal jelly | Stingers and wax bombs | Frantic, greedy | Honey gold, black, cream | The honeycomb floor heats up; you must keep moving or cook |
| 3 | **PORCHLIGHT** | A porch lamp on a summer night | A moth who thinks it's a knight | Light-drunk moths, beetles, spiders | Lamp dust | Glow beams and wing gusts | Dreamy, eerie-cute | Indigo, warm white, lilac | Your lantern is the only lit area; weapons only fire inside it |
| 4 | **GUTTER RUN** | A rain gutter in a storm | A water strider | Floating junk and leeches | Rain beads | Water jets and whirlpools | Rushing, playful | Slate blue, silver, rust | The current pushes everything; you surf it |
| 5 | **SPORELING** | A rotting log | A fungus-infected ant | Spore-blown insects | Spore puffs | Mushroom caps and mycotoxin | Creepy-cute | Rot purple, bone, lime | Infection spreads; enemies you kill rise as allies, then turn on you |

### Chosen concept: **CARAPACE**

CARAPACE wins because the theme and the twist are the same idea. Moulting is a real, weird, instantly-legible bug thing; drawn as a ring of chitin plates around the hero, every hit the player takes becomes a visible, tactile event with a burst and a risk/reward window. The roster (stag beetle, mantis, fly, pillbug, moth, wasp) gives six silhouettes that read instantly at 1080p, and the palette — wet green darkness versus a warm orange hero — makes the player the most readable object on screen without any UI at all.

### The world

- **Setting:** *The Underboard*. A rain-wet crawlspace under a porch. Mossy planks, puddles, a bare bulb, a spilled jar of crumbs. Every wave is another shift defending the hoard.
- **Hero:** a stag beetle knight in a bottle-cap helmet, one of twelve bug characters.
- **Enemies:** the invasive swarm — ants, roaches, weevils, ticks, grubs, hornets and worse, plus two enormous bosses.
- **Currency:** **Crumbs** (currency and XP — same pickup, different feelings).
- **Health drops:** **Dewdrops**. **Loot:** **Caches** (acorn-cap crates).
- **Weapons:** scavenged junk and bug anatomy — thorns, tacks, needles, matchsticks, acid glands, web spinners, mite turrets.
- **Tone:** scrappy and warm, deadpan funny, occasionally gross in a friendly way.
- **Pitch line:** *"A beetle knight, a hoard of crumbs, and an entire ecosystem that wants both."*

### Signature twist: **THE MOLT**

1. The hero wears **shell plates** — up to 3 layers, each with **3 pips** of absorption. A ring of glowing chitin segments is drawn around the player; pips are visible as plate cracks.
2. A hit that lands on a shelled player is fully absorbed (no HP loss, still knocks back and flashes). Boss slams remove a full layer at once.
3. When a layer **breaks**, it triggers **MOLT BURST**: a damaging, knocking-back shockwave, a burst of shell particles, and 0.5s of invulnerability.
4. For **2.5s afterwards the player is SOFT**: +25% move speed and +20% damage taken. This is the risk window — and the reward window for builds that want it.
5. **Ecdysis**: kills fill a meter. When it fills, one shell layer regrows (or, at max shells, refills a layer's pips / pays 3 crumbs).

**Why it interacts with builds:** shells are defence that converts into offence; soft is a deliberate vulnerability that pays off with items ("+30% crit while soft", "+damage while soft"), and ecdysis speed turns killing into armour. Eight+ items and two weapons interact with it directly (listed in §6.3).

---

## 2. Systems map

```
                     ┌───────────────┐
   data/*.js  ─────► │  BUILD        │◄──── items, weapon tiers, character
 (content)           │  (stats)      │
                     └──────┬────────┘
                            ▼
  Input ──► PLAYER ──► WEAPONS ──► PROJECTILES ──► GRID ──► ENEMIES
             │  ▲                    │                        │
             │  └──── pickups ◄──────┴──── kills ─────────────┘
             ▼
        MOLT / ECDYSIS ──► WAVE DIRECTOR ──► level ups ──► SHOP ──► next wave
             │                    │                         │
             └──── save/load ─────┴──── achievements ────────┘
```

- **Build** turns character + items + weapon tiers into a flat stat block (recomputed only when the build changes, never per frame).
- **World** owns one run: player, pools, grid, spawn director, boss state, camera, effects.
- **Screens** own meta UI and shop/level-up choices; they read and mutate the run object.
- **Save** persists profile/settings and snapshots the run at every shop.

## 3. File structure and responsibilities

| File | Responsibility |
|------|----------------|
| `index.html` | Canvas, boot order, inline CSS. Works over `file://`. |
| `js/core/util.js` | Math helpers, easing, seeded PRNG (mulberry32), colour helpers, formatting. |
| `js/core/save.js` | Versioned localStorage: profile, settings, run snapshot, corrupt-save safety. |
| `js/core/input.js` | Keyboard held-state, mouse, gamepad (radial deadzone), rebinding, edge events. |
| `js/core/audio.js` | Web Audio synth SFX, voice limiting, compressor, generative music. |
| `js/core/gfx.js` | Canvas sizing/letterbox/DPR, sticker-art primitives, camera, shake, offscreen caches. |
| `js/data/weapons.js` | All 30 weapons: stats, scaling, attack descriptors, art and sound ids. |
| `js/data/items.js` | All 85 items: rarity, mods, special flags, icons, flavour. |
| `js/data/characters.js` | 12 characters: stats, bonuses/drawbacks, unlock conditions, art. |
| `js/data/enemies.js` | 24 enemy archetypes + 2 bosses + elite modifiers. |
| `js/data/waves.js` | 20 waves, endless scaling, 6 difficulty tiers, modifiers. |
| `js/data/content.js` | Stat definitions/tooltips, achievements, tutorial, credits, tips. |
| `js/game/pool.js` | Fixed-capacity object pools; no hot-loop allocation. |
| `js/game/grid.js` | Spatial hash for targeting, collisions, separation. |
| `js/game/build.js` | Stat aggregation, damage/armour/dodge formulas, shop pricing, weapon tier maths. |
| `js/game/entities.js` | Pools and factories for player, enemies, projectiles, pickups, particles, texts, hazards, turrets. |
| `js/game/world.js` | Fixed-step simulation: movement, weapons, enemies, waves, bosses, collisions, shop hand-off. |
| `js/game/drawworld.js` | All world rendering (background, decals, enemies, player, projectiles, particles). |
| `js/ui/widgets.js` | Immediate-mode buttons, panels, bars, tooltips, icons, count-up numbers. |
| `js/ui/hud.js` | In-wave HUD, banners, boss bar, offscreen indicators. |
| `js/ui/screens.js` | Title, characters, weapon select, shop, level-up, pause, death, victory, collection, settings, achievements, credits. |
| `js/main.js` | Game state machine, run lifecycle, loop, debug overlay, headless sim (`?sim=N`). |

Classic `<script>` tags in load order (not ES modules) are required so the game runs by double-clicking `index.html` under `file://` — browsers block module fetches from the file origin. All files share one global scope, and everything content-shaped lives in `data/`.

## 4. Data formats

```js
// weapon
{ id, name, tier:1, cls:'melee'|'ranged'|'elemental'|'support', tags:['melee'],
  dmg:9, cd:0.85, range:300, knock:80, critMul:2, scaling:{melee:1.0},
  attack:{kind:'thrust', w:44, count:1, spread:0, speed:0, projectiles:1},
  price:22, color:'#e8d5a3', sfx:'thrust', desc, flavor }

// item
{ id, name, rarity:'common'|'uncommon'|'rare'|'legendary', max:4,
  mods:{hp:8, regen:0.5, dmgPct:0.1}, special:{...}, price:16,
  icon:'heart', color:'#..', desc, flavor }

// character
{ id, name, species, hp, regen, speed, luck, harvest, startWeapon,
  bonuses:[{label}], drawbacks:[], special:{...}, unlock:null|'ach_id', look:{...} }

// enemy
{ id, name, hp, speed, dmg, r, crumbs:[lo,hi], behavior:'chaser',
  firstWave, cols:[color,accent], shape:'ant', desc }

// wave
{ n, duration, budget:[start,end], mix:[{id, w}], elite:0.05, mod:'rain'|null }
```

## 5. Formulas (single source of truth)

- **Move speed** = `300 * (1 + speedPct)`, clamped `[120, 620]`. Acceleration `3750 u/s²` (0.08s to full), deceleration `5000` (0.06s), reversing accel `×2.2`.
- **Weapon damage** = `w.dmg * tierMul[tier] * (1 + dmgPct + Σ(statPct[k] * scale[k]) + setBonus[cls])`.
  `tierMul = [1, 1.6, 2.4, 3.6]`. Per-weapon `scale` mixes class stats (e.g. `{elem: 0.9, ranged: 0.3}`); set bonuses at 2/4/6 add into the same multiplier. Cooldown = `max(0.06, cd / ((1 + atkSpeed) * (1 + 0.04*(tier-1))))`.
- **Crit** = `chance = critPct` (cap 90%), damage `× (weapon.critMul + critMult)`. Crits create hit-stop and splash if the item is held.
- **Armour** = `reduction = armor / (armor + 55)`, capped at 70%. Negative armour adds damage taken on a bounded linear curve (`1 + min(0.80, −armor/55)`), so the −40 floor is about +73%.
- **Dodge** = `min(0.60, dodgePct)`; rolled per incoming hit; dodged hits still consume no shell.
- **Enemy HP** (wave `w`, danger `d`): `base * (1 + 0.14*(w-1) + 0.012*(w-1)^2) * d.hp`; bosses instead use `base * bossHpMul * (1 + 0.15*(w-1)) * d.hp` with `bossHpMul` 3.0 (Grub Mother) and 3.8 (Molted King).
- **Enemy damage** = `base * (1 + 0.045*(w-1)) * d.dmg`. Normal uses `d.dmg = 0.70`.
- **XP curve**: `need(level) = 10 + 6*level + 1.9*level^1.4`. A kill gives 0.7 XP; each crumb gives `0.5 × value` XP.
- **Shop price** = `round(base * 1.08 * (1 + 0.08*(wave-1)) * rarityMul * (1 - discount))`; rarityMul `{common:1, uncommon:1.25, rare:1.6, legendary:2.2}`. Reroll = `(8 + 6*rerolls) * (1 + 0.05*(wave-1))`.
- **Rarity weights** = `common 60, uncommon 26, rare 11, legendary 3` shifted by luck: `common -= luck*1.15`, `rare += luck*0.55`, `legendary += luck*0.32` (common floor 10).
- **Crumbs per kill** = `rand(lo,hi) * (1 + harvest/100) * dangerMult`, doubled while banked bonus remains. Crumbs pay 0.5 XP per value. Runs start with 18 crumbs.
- **Ecdysis**: `+7` per normal kill, `+22` per elite, `+50` per boss; 100 fills.
- **Contact damage** cooldown per enemy `0.7s`; player i-frames `0.7s`, shell absorption i-frames `0.6s`; all characters start with 4 pips per shell (Moltra 5).
- **Wave end** recovers 25% max HP (minimum 5) before level-up/shop; leftover crumbs are banked, and next wave each crumb pays 2 until the bank is spent.
- **Director safety valves**: at most `min(90, 28 + 3×wave)` live enemies plus queued markers, and at most `min(60, 28 + 1.5×wave)` enemy projectiles. Spawn rate tapers to 30% of its end rate over the final 22% of a wave.

## 6. Content plan

- **30 weapons** — melee 8, ranged 9, elemental 7, support 6. Tiers 1–4; combine two identical tier copies into the next tier.
- **85 items** — common/uncommon/rare/legendary, with ~30 distinct special mechanics (bouncing shots, every-5th-shot huge, no-healing glass cannon, on-kill bursts, shell economy, soft-window crits, permanent orbit blade or turret, dash blasts, lifesteal, thorns, boss damage, revive, etc.).
- **12 characters** — 6 start, 6 unlockable, covering balanced, bruiser, spam, tank-regen, luck/gamble, glass cannon, molt specialist and more.
- **24 regular enemies + 4 elite modifiers + 2 bosses** (26 bestiary entries; bosses have 3 phases each with telegraphed patterns).
- **20 waves** (20s → 90s), endless mode after wave 20, 6 difficulty tiers.
- **48 achievements**, collection codex, daily challenge.

### Twist-interacting content (required 8+)

Weapons: **Chitin Splitter** (melee arc that scales with missing shells), **Molt Mortar** (lobs a shell that explodes).
Items: **Spare Carapace** (+1 shell), **Thicker Plates** (+1 pip), **Fast Ecdysis** (+35% meter), **Brittle Bloom** (+70% molt burst), **Soft Silk** (+30% crit while soft), **Second Skin** (molt heals 8), **Shedding Powder** (burst leaves a slowing cloud), **Naked Aggression** (+35% damage while a shell is broken, −1 max shell), **Cracked Varnish** (each broken shell this wave +6% damage).

## 7. Palette (18 colours)

| Name | Hex | Use |
|------|-----|-----|
| ink | `#141220` | outlines, text shadow |
| ink2 | `#221d2e` | panels |
| night0 | `#1d2a28` | outer background |
| night1 | `#25332f` | arena floor |
| night2 | `#2e3f38` | floor pattern |
| board | `#3b4d42` | planks |
| moss | `#5c7a52` | decoration |
| mossLt | `#7fa06a` | highlights |
| cream | `#f4ecd8` | text |
| creamDim | `#c9c0a8` | secondary text |
| crumb | `#f6c453` | currency, gold |
| crumbDk | `#b07f27` | currency shade |
| hero | `#f0873f` | player shell |
| heroLt | `#ffb877` | player highlight |
| danger | `#ff4d5e` | enemy projectiles, danger |
| dangerDk | `#9e2038` | danger shade |
| dew | `#7fe0c0` | healing |
| acid | `#b6e33a` | toxic |
| violet | `#a97bd6` | rare |
| gold | `#ffd76a` | legendary |

Background is deliberately desaturated and low contrast; the hero is the only warm saturated orange mass; enemy bullets are the only pure crimson and are diamond-shaped in colourblind mode.

## 8. Performance strategy

- Fixed 60Hz step, max 5 steps per frame, interpolated render with `px/py` on all moving entities.
- Fixed-capacity pools: 700 enemies, 3200 projectiles, 1500 particles, 520 pickups, 110 floating texts, 64 decals, 90 clouds, 20 turrets, 40 orbs/mines/markers plus dedicated FX pools.
- Spatial hash rebuilt every step (cell 96) with reused arrays; nearest-target search expands ring by ring; separation samples at most 6 neighbours.
- Weapon cooldowns count down; no per-frame stat recomputation, no array allocation, no closures created in the hot loop.
- Draw culling by camera bounds; decals drawn to an offscreen floor canvas; heavy shapes (logos, icons) cached.
- Batched passes by layer and by colour group where possible; particles are pre-coloured circles drawn in tight loops.
- Hard caps on particle emission when `reduceFx`, and projectile visual trails are limited to 1 per 4th projectile when counts exceed 800.
- Debug overlay (F3): FPS, step ms, draw ms, counts of every pool, grid usage.
- **Measured stress frame** (1920×1080, local browser): 320 enemies + 1,487 projectiles = 0.85 ms simulation + 5.72 ms draw. 1,500 enemy bullets are batched into four paths in ~2 ms; small swarm bodies and common shot shapes are cached sprites. This leaves most of the 16.7 ms frame for effects.
- Tiny swarm bugs use a cached copy of their exact vector art, rotated toward movement. Elite, boss and large bugs keep full per-frame art and animation.

## 9. Milestones

M0 concept + this doc · M1 loop/scaling/input/camera/debug + perfect movement · M2 enemies/grid/pools/combat/3 weapons/pickups + 300-enemy stress · M3 waves/timer/telegraphs/clear flow · M4 level-up/shop/items/combining/stats/twist · M5 all content · M6 juice · M7 audio · M8 UI/save/meta/tutorial · M9 balance sim · M10 QA audit.

## 10. Risks and mitigations

| Risk | Mitigation |
|------|-----------|
| Scope explodes; half-finished screens | Build vertical slices; every screen is functional before content grows. |
| Shell twist makes the game too easy | Regrow is kill-gated, soft window is punishing, boss slams eat layers. |
| 300+ enemies tank frame rate | Fixed pools + grid, culled draws, no allocation; verified with F3 stress. |
| Item specials become unmanageable | One central `applySpecials` hook per mechanic; every flag documented. |
| Save corrupts on version change | Versioned keys, shape-merge with defaults, try/catch, notice UI. |
| Combat unreadable in chaos | Player-only glow, danger-coloured enemy bullets, thick outlines, reduced particle counts. |
| `file://` restrictions | Classic scripts, no fetch, no modules, no external assets. |
