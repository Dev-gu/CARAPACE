# CARAPACE

**A beetle knight. A hoard of crumbs. An entire ecosystem that wants both.**

**[Play CARAPACE in your browser](https://dev-gu.github.io/CARAPACE/)** — no download or install.

CARAPACE is a bug-themed, top-down arena-survival roguelite in the shape of *Brotato* and *Vampire Survivors*. You are a stag-beetle knight defending the Underboard — the wet crawlspace beneath a porch — from twenty waves of invasive bugs. Move with WASD, let your scavenged-junk weapons fire automatically, collect crumbs, and build an increasingly ridiculous loadout in the shop between waves.

The signature twist is **the Molt**. Your shell is a ring of chitin plates that absorbs hits, though a quarter of each impact chips through. When a layer breaks it detonates outward, then leaves you **SOFT** for 2.5 seconds: +25% move speed and +20% damage taken. Kills refill the Ecdysis meter and regrow your armour. Defence becomes a risk window, and many items are built around exploiting it.

Everything is drawn in code: bold flat vector shapes, thick ink outlines, sticker-style shadows and highlights. There are no images, fonts, audio files, libraries, CDNs or build steps.

### Relic abilities

Rare shop offers can contain one of **26 relic abilities**. A run holds one ability of each rarity — Epic, Legendary and Mythic — and each is deliberately scarce, with Mythic offers especially rare until Luck rises. Active abilities auto-trigger in combat, while passive relics apply their stats while owned. They are tuned to be run-defining: lightning chains, gravity wells, meteor showers, frost novas, wasp sentries, solar flares, a screen-wide eclipse, and a devouring maw. Your current active abilities and cooldowns appear on the HUD and in the pause/build panel.

The twenty new relics: **Epic** — Ember Nest, Frost Bloom, Thorn Halo, Static Lash, Wasp Salvo, Mire Bloom, Second Wind, Hunter's Mark, Molt Engine, Blood Scent. **Legendary** — Meteor Shower, Absolute Zero, Sanguine Feast, Hive Matriarch, Gravity Well, Diamond Carapace. **Mythic** — Solar Flare, Black Hole, Phoenix Heart, Apex Predator.

---

## Run it

**Play online:** [dev-gu.github.io/CARAPACE](https://dev-gu.github.io/CARAPACE/) in any modern desktop browser. Nothing to install.

**Play locally:**

1. Double-click **`index.html`**.
2. That's it. It runs from `file://` in a modern desktop browser (Chrome, Edge, Firefox, Safari).

There is no server, no npm install and no build. The scripts are classic `<script>` tags in a fixed load order because browsers block ES modules loaded from `file://`.

Audio starts after your first click, following browser autoplay rules.

---

## Controls

| Action | Keyboard / mouse | Gamepad |
|---|---|---|
| Move | **WASD** or **arrow keys** | Left stick / D-pad |
| Dash | **Space** (short burst, i-frames) | RB or RT |
| Pause | **Esc** or **P** | Start |
| Confirm | **Enter** / click | A |
| Back | **Esc** / **Backspace** | B |
| Aim | Automatic by default; optional mouse aim in Settings | Automatic |
| Debug overlay | **F3** | — |
| Skip tutorial hints | **SKIP HINTS** button on the hint card, or turn hints off in Settings | — |

Menus support mouse, keyboard and gamepad. All gameplay keys are rebindable in **Settings → Controls** (select a binding, press the new key). Diagonals are normalised, opposite keys cancel, acceleration reaches full speed in about 0.08 s and stops in about 0.06 s, and reversing uses a sharper acceleration. Walls are resolved per axis so you slide instead of sticking. Enemies never block movement, so you cannot be trapped in a corner.

Arena boundaries are visible; the camera leads slightly in your movement direction and is clamped to the arena.

---

## The loop

1. **Pick a bug** and a starting weapon (12 characters, 6 unlocked from the start).
2. **Survive a timed wave.** Weapons aim and fire themselves. Enemies telegraph spawns and dangerous attacks.
3. **Collect crumbs** — they are both currency and XP. Uncollected crumbs are banked and pay double next wave.
4. **Level up.** Each level queues a choice of 4 stat cards after the wave; rerolls cost crumbs.
5. **Shop.** Four offers, reroll, lock offers for later, sell or merge duplicate weapons. All six slots full? The shop offers a merge or a replacement instead of failing silently. Rarely, an offer is an Epic, Legendary or Mythic relic ability.
6. **Repeat for 20 waves**, with a boss at wave 10 and the final boss at wave 20. You recover 4% of max HP between waves while you spend. Win to unlock **Endless** mode and higher **Danger** tiers. Normal is now a hard baseline; Danger I–V escalate from there.

Death is permanent within a run, but the profile keeps unlocks, records, best waves and achievements. The run is snapshotted at every shop so **Continue** works after quitting.

### The Molt, in one paragraph

Shell layers start at 3 pips and cap at 6; each absorbed hit lets 25% of the damage chip through to your health. A broken layer fires a damaging burst and grants brief invulnerability, then you are SOFT for 2.5 s (+25% speed, +20% damage taken). Kills fill Ecdysis; a full meter regrows a layer or refills pips. Items and two weapons interact directly with shells, bursts, Ecdysis and the SOFT window.

---

## What's in the box

| Content | Count |
|---|---|
| Playable bugs | **12** (6 start, 6 achievement unlocks) |
| Weapons | **30** — 8 melee, 9 ranged, 7 elemental, 6 support/odd |
| Items | **85** — 28 common, 27 uncommon, 20 rare, 10 legendary; 20 are unlockable |
| Relic abilities | **26** — 12 Epic, 8 Legendary, 6 Mythic; rare shop drops, one per rarity slot |
| Bestiary entries | **26** — 24 regular enemies + 2 bosses |
| Enemy behaviours | Chasers, swarmers, chargers, shooters (single/spread/rings), splitters, exploders, spawner nests, healers, tanks, burrowers, erratic, bosses |
| Elite modifiers | 4 — Frenzied, Plated, Fecund, Leeching, each with a crown, aura and guaranteed cache |
| Waves | **20** authored waves (20 s → 90 s), then endless scaling |
| Bosses | The Grub Mother (wave 10) and The Molted King (wave 20), 3 phases each |
| Difficulties | **6** — Normal + Danger I–V, unlocked by wins |
| Achievements | **48**, with progress tracking and unlock rewards |
| Level-up cards | **28** stat upgrades, rarity-weighted by Luck |
| Daily challenge | Date-seeded run with a fixed character and modifier |

### Systems

- **Weapons** — six slots in a ring around the hero; each aims and fires independently. Tiers 1–4 (grey/blue/purple/red). Two identical copies combine into the next tier. Class tags (melee/ranged/elemental/support) grant set bonuses at 2/4/6.
- **Relic abilities** — 26 rare, run-defining relics across Epic/Legendary/Mythic, active and passive. One slot per rarity; active damage scales with Damage% and Elemental%, passives flow through the normal stat system. The HUD shows each owned active ability and its cooldown.
- **Stats** — Max HP, regen (capped at 1.2 HP/s), life steal (healing capped at 2 HP/s), damage %, melee/ranged/elemental damage, attack speed, crit, range, armour (diminishing returns; negative armour adds damage taken, bounded at the −40 floor), dodge (60% cap), move speed, luck, harvest, pickup range, shell layers/pips (pips capped at 6), Ecdysis. Every stat has a tooltip with its formula, and the shop's All Stats sheet explains how the numbers stack.
- **Enemies** — separation steering keeps crowds organic; spawns are telegraphed and never land on the player. Elites drop caches. Bosses have intro name cards, a boss bar, three phases and telegraphed bullet rings, charges, summons and hazards.
- **Pickups** — crumbs magnetise and tick upward in pitch, dewdrops heal, caches give a free item choice at wave end. The wave-clear chain-pops every remaining bug and vacuums pickups to you.
- **Arena** — a 2,600 × 1,800 board under a porch, with planks, puddles, moss, a bare bulb and a hoard. Offscreen arrows mark elites, bosses and dangerous shooters.
- **Meta** — profile stats, per-character best wave and win markers per difficulty, favourite weapon by damage, collection codex (bugs, weapons, items, abilities, swarm, achievements), daily challenge, unlock notifications.

---

## Saving

Three versioned localStorage keys:

- `carapace.profile.v3` — unlocks, achievements, records, best waves, daily result
- `carapace.settings.v3` — volumes, shake, effects, manual aim, DPS meter, UI scale, colourblind, game speed, pause-on-blur, fullscreen, key bindings
- `carapace.run.v3` — run snapshot written at each shop (wave, HP, crumbs, items, weapons, offers, locks, seed, difficulty, stats)

Saves are shape-merged onto defaults, so old or partial data keeps working. Corrupt JSON, private mode and disabled storage are caught; the game still runs and shows a small notice that progress will not save.

---

## Accessibility

- Colourblind-safe mode: enemy projectiles gain a white cross in addition to their crimson diamond shape.
- Reduce effects: fewer particles, shorter trails, no full-screen flashes.
- Screen shake off, plus intensity slider.
- Damage numbers off, DPS meter on/off.
- Adjustable UI scale (80–120%), game speed presets (Relaxed 75% / Normal 100%).
- Pause on focus loss (on by default), fullscreen toggle, rebindable keys with backup bindings preserved (for example W and ↑ stay available together).
- All gameplay text uses a bold system font stack with outlines; the player has a shell ring and a danger-coloured SOFT aura.

---

## Debug and balance tools

- **F3** — FPS, frame time, simulation/draw time and live pool counts.
- **`index.html?sim=6`** — runs six headless bot runs (one per starting character), logs per-wave survival and a summary to the console, and paints the result table on screen. Use a larger `N` for more samples.
- **Seed field** on the character screen — type any text for a deterministic run; leave blank for a random seed.
- The daily challenge uses the date as its seed.

Determinism uses separate seeded streams: spawning, loot/shop, visual FX and simulation.

---

## File structure

```
index.html                 canvas, CSS, classic script load order
DESIGN.md                  concept, formulas, palette, architecture
README.md                  this file
PLAN.md                    milestones, risks, decisions log
PROGRESS.md                build status and verification log
CHECKLIST.md               requirement-by-requirement audit
BALANCE.md                 formulas, simulation results, tuning notes

js/core/util.js            math, easing, mulberry32 RNG, colours, formatting
js/core/save.js            versioned profile/settings/run persistence
js/core/input.js           keyboard held-state, mouse, gamepad, rebinding
js/core/audio.js           synthesized SFX, voice limiting, compressor, music
js/core/gfx.js             DPR scaling/letterbox, camera, shake, vector helpers, caches

js/data/weapons.js         30 weapons and their attack descriptors
js/data/items.js           85 items, unlocks, special flags
js/data/abilities.js        26 rare Epic/Legendary/Mythic relic abilities
js/data/characters.js      12 characters, looks, bonuses, unlock conditions
js/data/enemies.js         24 enemies, 2 bosses, 4 elite modifiers
js/data/waves.js           20 waves, modifiers, endless scaling, 6 difficulties
js/data/content.js         stat definitions, achievements, level-up cards, tutorial, tips

js/game/pool.js            fixed-capacity pools
js/game/grid.js            spatial hash for targets, collisions, separation
js/game/build.js           stat aggregation, damage/armour/dodge, pricing, shop rolls
js/game/entities.js        pool factories for player, enemies, shots, pickups, FX
js/game/world.js           fixed-step simulation, waves, bosses, combat, bot
js/game/drawworld.js       all world rendering and culling

js/ui/widgets.js           immediate-mode buttons, panels, bars, tooltips, icons
js/ui/hud.js               HUD, banners, boss bar, offscreen markers, hints
js/ui/screens.js           title, select, shop, level-up, pause, death, victory,
                           collection, achievements, settings, credits
js/main.js                 state machine, run lifecycle, loop, debug, simulation
```

### Draw order

background → decals → ground effects → telegraphs → pickups → enemies → player → projectiles → particles → FX → damage text → screen effects → HUD/UI.

---

## Adding content

All content is data. Add an object to the relevant array; the lookup maps are rebuilt at the bottom of each data file.

### A weapon

```js
{
  id: 'my_weapon', name: 'My Weapon', cls: 'ranged', tags: ['ranged', 'fast'],
  dmg: 9, cd: 0.6, range: 620, knock: 30, critMul: 1.9,
  scale: { ranged: 1 },                       // stat scaling
  attack: { kind: 'shot', count: 1, speed: 1000, size: 7, life: 0.9, pierce: 1 },
  price: 30, color: '#8fb6c6', art: 'rifle', sfx: 'shot', icon: 'needle',
  desc: 'One line explaining the exact numbers.',
  flavor: 'One line of deadpan bug humour.',
  unlock: null,                                // or an achievement id
}
```

Attack kinds used by the engine: `swing`, `thrust`, `spin`, `shot`, `spread`, `pierce`, `boomerang`, `lob`, `chain`, `cone`, `beam`, `orbit`, `mine`, `turret`, `heal`, `shield`, `nova`.

### An item

```js
{
  id: 'my_item', name: 'My Item', rarity: 'rare', max: 2, price: 40,
  mods: { hp: 10, dmgPct: 0.12, speedPct: -0.04 },   // permanent stat mods
  special: { softCrit: 0.15 },                      // optional unique flag
  icon: 'heart', color: '#ff4d5e',
  desc: '+10 Max HP, +12% Damage, −4% Move Speed.',
  flavor: 'Why would you carry this? It is warm.',
  unlock: null,                                     // or achievement id
}
```

Common `mods`: `hp`, `regen`, `lifesteal`, `dmgPct`, `meleePct`, `rangedPct`, `elemPct`, `atkSpeed`, `crit`, `critMult`, `range`, `armor`, `dodge`, `speedPct`, `luck`, `harvest`, `pickup`, `xpGain`, `shells`, `pips`, `ecdysis`.
Special flags live in `Build.compute` and `World` (`bounce`, `pierce`, `homing`, `everyNthHuge`, `noHeal`, `thorns`, `revive`, `softCrit`, `softDmg`, …). Search the engine for the flag name; unknown flags are ignored safely.

### An enemy

```js
{
  id: 'my_bug', name: 'My Bug', hp: 30, speed: 90, dmg: 7, r: 14,
  crumbs: [1, 2], behavior: 'chaser', firstWave: 5,
  color: '#8a5a3c', accent: '#d9a066', shape: 'ant',
  desc: 'Bestiary flavour line.',
}
```

Behaviours: `chaser`, `swarmer`, `charger`, `shooter`, `burrower`, `splitter`, `exploder`, `spawner`, `healer`, `tank`, `erratic`, `boss`.
Bosses add `boss: true`, `bossHpMul`, `bossName`, and phase configuration used by `updateBoss`.

### A wave

```js
{
  n: 21, duration: 90, budget: [5.5, 7.5], elite: 0.14,
  mod: 'rain',                                  // WAVE_MODS key or null
  mix: [{ id: 'mite', w: 3 }, { id: 'hornet', w: 2 }],
  boss: null,                                   // enemy id for boss waves
}
```

`budget` is spawns per second at wave start and end. Elites roll at `elite` chance after wave 3. `mod` can be `armored`, `swarm`, `frenzy`, `rain`, `elite` or `greed`.

### An achievement

Add to `ACHIEVEMENTS` in `js/data/content.js` with an `id`, `name`, `desc`, `goal`, `cat` and a `get(profile, run)` function. Point a character, weapon or item `unlock` at that id.

---

## Verification summary

- Every JavaScript file passes `node --check`.
- All screens (title, characters, weapon select, shop, level-up, cache, pause, death, victory, collection, achievements, settings, credits) were drawn in a browser without exceptions.
- Wave 1 combat, wave clear → level-up → shop purchase, save + continue, and the tutorial toast were exercised in-browser.
- Both bosses were exercised headlessly: phase 0 → 1 → 2 → death → wave clear. Wave 10 cleared in 52 s with a strong test build.
- Stress frame at 1920×1080: 320 enemies + 1,487 projectiles measured **0.85 ms simulation + 5.72 ms draw** in the local browser's canvas (software rasterisation). 1,500 enemy bullets batch in about 2 ms.
- Balance bot: 2 wins / 3 losses in 5 fixed-seed runs after the difficulty hardening and ability expansion. Seeds and full results are recorded in `BALANCE.md`.

The preview environment freezes `requestAnimationFrame` when its tab is hidden, so moment-to-moment feel was verified by stepping the fixed simulation and drawing frames directly, plus in-browser menu/flow smoke tests. A human should still play a full run to judge feel on their own hardware.

---

## Credits

Design, code, vector art and synthesized audio made for this project. No third-party assets, fonts, libraries or services. Dedicated to every beetle that has ever been rudely moved off a porch.
