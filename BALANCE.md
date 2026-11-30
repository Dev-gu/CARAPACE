# CARAPACE — Balance Report

Normal is now the hard baseline: enemies hit hard, a quarter of every shell hit chips through, and recovery is capped so a run cannot simply refill to full. The bot proxy clears **2 of 5** fixed-seed runs. That is a spot sample, not a win-rate claim; the goal is a Normal curve that demands positioning and build choices rather than an automatic win. The Danger tiers escalate from there.

This report supersedes the previous forgiving-Normal pass. The earlier 10/10 sample was measured before the hardening changes and no longer describes the shipped game.

All numbers below are the values in the shipped data/engine, not early design targets.

---

## Core formulas

### Player

- **Move speed** = `clamp(300 × (1 + speedPct), 120, 620)` units/s.
- **Acceleration** = 3750 u/s²; **deceleration** = 5000 u/s²; reversing multiplies acceleration by 2.2. Full speed in ~0.08 s, stop in ~0.06 s.
- **Damage** = `weapon.dmg × tierMul × (1 + dmgPct + Σ(classPct × scale) + setBonus)`.
  - `tierMul = [1, 1.6, 2.4, 3.6]` for tiers 1–4.
  - `scale` is per weapon (e.g. `{ranged: 1}`, `{elem: 0.9, ranged: 0.3}`), so hybrid weapons benefit from both stats.
  - Class set bonuses at 2/4/6 weapons of one class add into the same multiplier.
- **Cooldown** = `max(0.06, weapon.cd / ((1 + atkSpeed) × (1 + 0.04 × (tier − 1))))`.
- **Crit** = `chance = clamp(critPct, 0, 0.90)`; damage `× (weapon.critMul + critMult)`.
- **Range** = `weapon.range + range`. This now extends melee thrust, swing, cone, slam and spin reach as well as targeting range.
- **Armour reduction** = `min(0.70, armor / (armor + 75))` for positive values. Negative armour adds damage taken on a linear curve, `1 + min(0.80, −armor / 55)`, so the −40 floor is about +73% rather than a 3.7× multiplier.
- **Dodge** = `clamp(dodgePct, 0, 0.60)`; a dodged hit deals no damage and consumes no shell pip.
- **Player i-frames** after a normal hit = 0.6 s; after a shell pip absorbs a hit = 0.5 s.
- **Shells**: 0–6 layers, base 3 pips each (capped at 6). A normal hit removes one pip. **25% of every shell-absorbed hit chips through to health**, so armour is mitigation, not immunity.
- **Molt burst**: damage and knockback in a ring; 0.6 s invulnerability; then **SOFT** for 2.5 s (+25% speed, +20% damage taken).
- **Between waves**: recover **4% of max HP** (minimum 2) before the level-up/shop screens. Recovery is deliberately limited so mistakes have to be repaired by play, not erased by the shop screen.
- **Recovery caps**: regen is capped at **1.2 HP/s**; life-steal healing is capped at **2 HP/s**. The percentage on the stat sheet remains truthful because the ceiling is on healing per second, not on the stat. Dewdrops and direct ability heals are separate and uncapped.
- **Ecdysis**: +7 per normal kill, +22 per elite, +50 per boss kill, multiplied by `(1 + ecdysis)`. At 100 the meter regrows a layer (or refills/pays crumbs at max shells).

### Enemies

- **HP** (wave `w`, danger `d`) = `base × (1 + 0.14(w−1) + 0.012(w−1)²) × d.hp`.
- **Boss HP** = `base × bossHpMul × (1 + 0.15(w−1)) × max(0.85, d.hp)`.
  - Grub Mother `bossHpMul` = 3.0 (760 base; 17 base contact damage).
  - Molted King `bossHpMul` = 3.8 (1,200 base; 22 base contact damage).
- **Contact damage** = `base × (1 + 0.06(w−1)) × d.dmg`. Enemy projectiles use a `1 + 0.055(w−1)` scale. Normal uses `d.dmg = 0.90`.
- **Boss attacks** use the same wave multiplier; ring, spit and shockwave counts were cut and all projectile attacks obey the enemy-shot ceiling.
- **Elites**: one of Frenzied (+50% speed), Plated (+60% HP), Fecund (splits into 2 mites), Leeching (steals HP from nearby bugs). Guaranteed cache. Elite chance starts at 2% on wave 5 and reaches 13% on wave 19; Bloodline adds 8%.
- **Spawn budget**: waves define `[start, end]` spawns/s; the rate lerps across the wave, then tapers to 30% of the end rate over the final 22% so the wave can be finished instead of peaking at the clear line.
- **Concurrency ceiling**: `min(90, 28 + 3 × wave)` live enemies plus queued spawn markers. This is a safety valve for slow clears, not the normal population.
- **Enemy shot ceiling**: `min(60, 28 + 1.5 × wave)` simultaneous enemy projectiles. Boss volleys still fill the screen briefly, but shooters cannot stack an unreadable wall.

### Economy and progression

- **XP curve**: `need(level) = round(10 + 6L + 1.9L^1.4)`.
- **XP income**: kills give 0.7 XP; crumbs give `0.5 × value` XP.
- **Starting crumbs**: 18 (22 on the daily challenge).
- **Crumb drop**: enemy `[lo, hi]` × harvest multiplier × danger crumb multiplier × wave modifier; banked crumbs pay double next wave.
- **Shop price** = `max(4, roundToEven(base × 1.08 × (1 + 0.08(w−1)) × rarityMul × (1 − discount)))`.
  - Rarity multiplier: common 1.0, uncommon 1.25, rare 1.6, legendary 2.2.
- **Reroll** = `round((8 + 6r) × (1 + 0.05(w−1)))`, where `r` is the number of rerolls this shop.
- **Rarity weights** at 0 Luck: common 60, uncommon 26, rare 11, legendary 3.
  - Each Luck adds +0.55 rare, +0.32 legendary and −1.15 common (common floor 10).

### Difficulty tiers

| Tier | HP | Damage | Speed | Crumbs | Luck | Unlock |
|---|---:|---:|---:|---:|---:|---|
| Normal | 1.00 | 0.90 | 1.00 | 1.00 | 0 | start |
| Danger I | 1.12 | 1.00 | 1.02 | 1.05 | 1 | 1 win |
| Danger II | 1.28 | 1.12 | 1.04 | 1.10 | 2 | 2 wins |
| Danger III | 1.48 | 1.28 | 1.07 | 1.16 | 3 | 3 wins |
| Danger IV | 1.70 | 1.45 | 1.10 | 1.22 | 4 | 5 wins |
| Danger V | 2.00 | 1.65 | 1.14 | 1.30 | 6 | 8 wins |

The Danger damage ladder is deliberately smooth. Normal is no longer a free tutorial: Danger I adds 11% damage over Normal, and Danger V adds 83%, alongside 12–100% more enemy HP.

### Waves

Wave 1 is 20 s with **1.05–1.35 spawns/s**. Duration rises to 60 s by wave 10 and 90 s by wave 20. Budgets rise from about 1.2/s to 3.1–4.0/s on Normal. Wave 10 is the Grub Mother; wave 20 is the Molted King. Modifiers appear from wave 7: Swarm Surge (+25% enemies), Frenzy, Acid Drip, Bloodline, Hardened (+20% HP), Crumbfall. Endless waves continue from 21 with gentler scaling budgets, elites and rotating modifiers.

Shooter mixes were thinned so most waves have one shooter archetype, not two at once. Grubs split into 2 maggots (was 3); Termite Nests spawn 1 mite every 4.2 s (was 2 every 2.8 s); Aphid Nurses heal 12 every 3.4 s (was 16 every 2.6 s). Hornets fire a 4-bolt ring every 3.8 s (was 8 every 2.4 s).

---

## Simulation method

- Run with `index.html?sim=6`, or `Game.simulateOne(i)` from the console.
- One run per starting character, random seed per run, with extra Clank seeds for the retune check.
- The bot:
  - buys weapons before trinkets, fills six slots, takes one shop visit per wave;
  - kites the swarm, avoids enemy projectiles, strafes around the nearest bug;
  - dashes when three or more enemies are within 130 units;
  - closes to ~190 units when melee weapons dominate;
  - collects dewdrops as well as crumbs;
  - takes available level-up cards and buys affordable utility/support offers.
- A run counts as a win only if the wave-20 boss is defeated. Surviving the 240 s boss cap without killing it is a loss.

### Post-hardening fixed-seed sample

Seeds are explicitly recorded so this table can be reproduced with `Game.simulateOne(index, seed)`; the seed is also returned in each result. Each seed was run on a freshly loaded page, because repeated simulations in one page can inherit transient world state.

| Character | Seed | Result | Level | Kills | Damage | Final HP |
|---|---:|---:|---:|---:|---:|---:|
| Clank | 101 | **Win, wave 20** | 42 | 2,902 | 1,506,344 | 155 |
| Scythe | 202 | Lost, wave 9 | 12 | 368 | 38,180 | 0 |
| Zip | 303 | Lost, wave 9 | 11 | 355 | 28,103 | 0 |
| Orb | 404 | Lost, wave 6 | 4 | 50 | 2,951 | 0 |
| Lumen | 505 | **Win, wave 20** | 42 | 2,725 | 1,605,118 | 121 |

**2 wins / 5 runs.** This is a fixed-seed spot sample, not a statistically robust win rate. The two wins spend their whole buffer: Clank finishes at 155/155 with Blood Scent, Singularity and Apex Predator; Lumen finishes at 121/121 with Wasp Salvo, Hive Matriarch and Solar Flare. The three losses happen on waves 6–9; those builds never mature. Normal is no longer the onboarding curve; Danger I–V are for players who want more. The bot buys any affordable relic, so this sample deliberately includes the cost of spending shop slots and crumbs on abilities.

### Relic abilities

Relic abilities are deliberately outside the item rarity roll. Each shop card independently has a **2.8% + 0.12% per wave** chance to be a relic offer (4.0% at wave 10, 5.2% at wave 20, capped at 6.5%), plus **0.035% per point of Luck**; when the roll succeeds, the ability rarity weights are **80% Epic / 15% Legendary / 5% Mythic** before Luck shifts them. A run holds one ability per rarity, so it can hold at most three, and an owned rarity is removed from the pool.

In the original six-pool deterministic 1,000-shop sample at wave 10, 0 Luck produced a relic in **16.4%** of shops (134 Epic / 23 Legendary / 7 Mythic offers), close to the 15.0% expected from four 4% cards; at 100 Luck it was **23.2%**, with 42 Mythic offers. The offer rate is independent of the ability pool, but those price ranges predate the 26-pool price cut. Current wave-10 prices are roughly **84–96** crumbs for Epic, **134–148** for Legendary and **196–212** for Mythic.

Ability damage uses `base + wave × per-wave`, scaled by 40% of Damage% and 20% of Elemental%. Cooldowns are 6–15 s; summons and Hive Sovereign turrets last the whole wave. The 26 abilities (12 Epic, 8 Legendary, 6 Mythic) are intentionally strong for their price because the slots and offer rate are the limiting resource, not the purchase cost. Each rarity pool contains active nukes, sustained area effects, defensive passives and support casts; a run still holds at most one of each rarity.

### Boss verification

- **Wave 10:** boss spawned, phases observed 0 → 1 → 2, boss died, `bossDefeated = true`, wave cleared in 55.1 s including adds.
- **Wave 20:** Molted King phases observed, boss died, victory flow reached in 54.3 s.
- Boss anti-stall: weapons prioritise the boss when it is inside range; healers skip bosses; a boss that stays >820 units away for 2.2 s burrows to 270 units from the player with a warning ring and banner.
- Ring volley: 12 + 4 per phase (was 18 + 6). Spit: 3 bolts (was 5). Shockwave: 18 bullets (was 28). Summon: 3 + 1 per phase (was 4 + 2).

---

## Tuning decisions and rationale

1. **Normal enemy damage ×0.90 (was 0.70).** Contact damage was too weak to punish standing still. Normal now sits close to Danger I; the rest of the Danger ladder was raised to match, so the tiers remain distinct.
2. **Between-wave recovery cut to 4% max HP (minimum 2).** The old 25% recovery erased most mistakes as soon as a wave ended. Four percent keeps early runs from being unrecoverable while making late-wave chip damage meaningful. The shop header still shows the exact `+N HP RECOVERED`. Regen is capped at 1.2 HP/s and life-steal healing at 2 HP/s, so sustained healing cannot refill a bar between enemy packs.
3. **Spawn budgets cut roughly 40% across the board.** Wave 1 went from 2.0–2.8/s to 1.05–1.35/s; wave 18 from 5.8–8.0/s to 3.0–3.9/s. The late-wave taper prevents peak density at the clear line.
4. **Concurrency and projectile ceilings.** The enemy cap (90) and enemy-shot cap (60) stop a slow clear or a shooter pack from becoming an unreadable wall. They are safety valves; normal waves sit well below them.
5. **Fewer stacking spawners.** Grubs split into 2, Termite Nests produce half as often, Fecund elites split into 2, and Aphid healing is weaker. These were hidden density multipliers on top of the budget.
6. **Shooter patterns reduced.** Hornet ring 8→4, Stinkbug spread 3→2, slower cooldowns and bullets, one shooter archetype in most mixes. Boss volleys were trimmed on the same principle.
7. **Enemy damage scaling raised.** Contact damage scales `1 + 0.06(w−1)` (was `0.045`), and enemy projectiles scale `1 + 0.055(w−1)` (was `0.04`). Enemy HP scaling stays at 0.14/0.012 so fights do not become sponges; the pressure comes from taking real damage.
8. **Shells absorb 75%, not 100%.** Every shell-absorbed hit lets 25% chip through. Base pips are 3 (was 4), capped at 6, and shell i-frames are 0.5 s (normal hits 0.6 s). Shells still prevent burst deaths and drive the Molt, but they no longer make health irrelevant.
9. **Starters made reliable.** Clank now defaults to Thumbtack Gun (10 damage, 0.38 s); Thorn Lance is 14 damage at 0.72 s; Mandible Cleaver is 18 at 0.95 s; Frost Dew Orb is 13 at 0.85 s with pierce and a stronger slow. Lumen previously stalled around wave 6 because its starter killed too slowly.
10. **XP and economy nudged up.** Kills give 0.7 XP (was 0.5), crumbs give 0.5× (was 0.45×), and runs start with 18 crumbs. Fewer enemies would otherwise have reduced level frequency.
11. **Range and negative armour now tell the truth.** Range extends melee reach, and Scythe/Sting's negative armour actually increases damage taken. Both were previously no-op drawbacks.
12. **Boss fights shortened.** Lower boss HP scaling and trimmed volleys keep the three phases and telegraphs without turning the fight into a 60-second bullet sponge.
13. **Danger tiers raised with Normal.** The five Danger tiers add 11–83% damage over Normal and 12–100% HP. The ladder is 0.90 / 1.00 / 1.12 / 1.28 / 1.45 / 1.65, so Normal → Danger I is a real step without a cliff.
14. **Projectile batching and sprite caches.** Purely performance; the stress path still supports 320 enemies and 1,500 projectiles even though normal play caps live enemies at 90.
15. **Wave 14 pressure trimmed.** The Bloodline wave lost 6% of its spawn budget and its elite rate fell from 6% to 4% (12% total with the modifier, down from 14%). This is the wave that killed the remaining glass-cannon sample run; the pre-fix measurement was 70 max enemies / 48.5 average and 48 max shots.

---

## Performance measurements

Measured at 1920×1080 in the local browser (canvas software rasterisation):

| Test | Result |
|---|---|
| 320 enemies + 1,487 projectiles, simulation | 0.85 ms/frame |
| Same scene, full world draw | 5.72 ms/frame |
| 1,500 enemy bullets, projectile layer | ~2.0 ms/frame (batched) |
| 320 small enemies, enemy layer | ~3.3 ms/frame (cached sprites) |
| 314 enemies + 462 player shots, update + draw | 7.3 ms/frame |

The frame budget is 16.7 ms. These numbers leave substantial headroom on this machine's software renderer. A separate hardware FPS reading on a mid-range laptop was not possible in the preview environment; a visible-tab performance check is the remaining verification step.

---

## Known limitations

1. **Spot sample, not a win rate.** Five fixed-seed runs covering five base characters. It catches gross imbalance and boss stalls, not a statistically robust Normal win rate.
2. **Bot ≠ player.** The bot does not plan around set bonuses or use manual aim, and handles melee positioning worse than a human. A human run is still the best judge of feel. The bot’s 2/5 result is a warning that Normal now demands attention, not proof that every human will lose.
3. **Hidden preview tab.** The local preview freezes `requestAnimationFrame` when hidden, so real-time feel, audio and 60 FPS in a visible tab were not human-verified. Simulation stepping and direct draws were used instead.
4. **Gamepad hardware** was not available; gamepad bindings were code-reviewed but not physically tested.
5. **Normal is now hard.** Players who want a gentler run should use the Relaxed game-speed preset, not a lower difficulty; Danger I–V are for players who want even more pressure.
