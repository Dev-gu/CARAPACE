/* CARAPACE — build maths.
   Turns a character + items + level choices + weapon list into one flat stat
   object. Recomputed only when the build changes, never per frame. */
'use strict';

const Build = {
  // Deep-add special payloads: numbers sum, booleans OR, objects merge.
  mergeSpecial(dst, src) {
    if (!src) return;
    for (const k of Object.keys(src)) {
      const v = src[k];
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        if (!dst[k] || typeof dst[k] !== 'object') dst[k] = {};
        this.mergeSpecial(dst[k], v);
      } else if (typeof v === 'number') {
        dst[k] = (dst[k] || 0) + v;
      } else if (typeof v === 'boolean') {
        dst[k] = dst[k] || v;
      } else {
        dst[k] = v;
      }
    }
  },

  applyMods(s, mods) {
    if (!mods) return;
    for (const k of Object.keys(mods)) {
      if (k === 'special') {
        this.mergeSpecial(s.specials, mods.special);
        continue;
      }
      const key = k === 'hp' ? 'maxHp' : k;
      if (typeof mods[k] === 'number') s[key] = (s[key] || 0) + mods[k];
    }
  },

  compute(char, items, weapons, levelMods, abilities) {
    const s = {
      maxHp: 0, regen: 0, lifesteal: 0, dmgPct: 0, meleePct: 0, rangedPct: 0, elemPct: 0,
      atkSpeed: 0, crit: 0, critMult: 0, range: 0, armor: 0, dodge: 0, speedPct: 0,
      luck: 0, harvest: 0, pickup: 120, xpGain: 0, shells: 1, pips: 3, ecdysis: 0,
      burstDmg: 0, knockMul: 1, specials: {}, dashCd: char.dashCd || 2.4,
      moveSpeed: 300, setBonus: { melee: 0, ranged: 0, elemental: 0, support: 0 },
    };

    // Character base.
    s.maxHp = char.hp;
    s.regen = char.regen;
    s.speedPct = char.speedPct;
    s.armor = char.armor;
    s.dodge = char.dodge;
    s.crit = char.crit;
    s.critMult = char.critMult;
    s.luck = char.luck;
    s.harvest = char.harvest;
    s.pickup = 120 + char.pickup;
    s.shells = char.shells;
    s.pips = char.pips;
    s.meleePct = char.meleePct;
    s.rangedPct = char.rangedPct;
    s.elemPct = char.elemPct;
    s.atkSpeed = char.atkSpeed;
    s.dmgPct = char.dmgPct;
    s.lifesteal = char.lifesteal;
    s.range = char.range;
    s.xpGain = char.xpGain;
    s.ecdysis = char.ecdysis || 0;
    s.knockMul = char.knockMul || 1;
    this.mergeSpecial(s.specials, char.special);

    // Items.
    for (let i = 0; i < items.length; i++) {
      const def = ITEM_BY_ID[items[i]];
      if (def) this.applyMods(s, def.mods);
    }
    // Level-up choices.
    if (levelMods) this.applyMods(s, levelMods);
    // Relic abilities can carry passive stat payloads too.
    if (abilities) {
      for (let i = 0; i < abilities.length; i++) {
        const ability = ABILITY_BY_ID[abilities[i]];
        if (ability) this.applyMods(s, ability.mods);
      }
    }

    // Weapon class set bonuses (2 / 4 / 6 of one class).
    const counts = { melee: 0, ranged: 0, elemental: 0, support: 0 };
    for (const w of weapons) {
      const def = WEAPON_BY_ID[w.id];
      if (def && counts[def.cls] !== undefined) counts[def.cls]++;
    }
    for (const k of Object.keys(counts)) {
      const n = counts[k];
      const tiers = SET_BONUSES[k].tiers;
      s.setBonus[k] = n >= 6 ? tiers[2] : n >= 4 ? tiers[1] : n >= 2 ? tiers[0] : 0;
    }

    // Clamp and derive. Recovery has a ceiling: stacking every regen and
    // lifesteal source previously made late-run health self-refilling.
    s.dodge = U.clamp(s.dodge, 0, 0.6);
    s.crit = U.clamp(s.crit, 0, 0.9);
    s.regen = Math.min(1.2, Math.max(0, s.regen));
    s.lifesteal = Math.max(0, s.lifesteal);
    s.maxHp = Math.max(10, Math.round(s.maxHp));
    s.shells = U.clamp(Math.round(s.shells), 0, 6);
    s.pips = U.clamp(Math.round(s.pips), 1, 6);
    s.moveSpeed = U.clamp(300 * (1 + s.speedPct), 120, 620);
    // Negative armour increases damage taken; it is not silently discarded.
    s.armor = Math.max(-40, s.armor);
    return s;
  },

  /* ---------------- damage & derived combat values ---------------- */
  weaponClassPct(weapon, s) {
    let pct = 0;
    const scale = weapon.scale || {};
    let used = false;
    for (const k of Object.keys(scale)) {
      if (k === 'elem' || k === 'elemental') { pct += s.elemPct * scale[k]; used = true; }
      else if (k === 'melee') { pct += s.meleePct * scale[k]; used = true; }
      else if (k === 'ranged') { pct += s.rangedPct * scale[k]; used = true; }
      else if (k === 'atkSpeed' || k === 'dmg') { used = true; }
    }
    if (!used) {
      if (weapon.cls === 'melee') pct = s.meleePct;
      else if (weapon.cls === 'ranged') pct = s.rangedPct;
      else if (weapon.cls === 'elemental') pct = s.elemPct;
    }
    pct += s.setBonus[weapon.cls] || 0;
    return pct;
  },

  damage(weapon, s, tier, currentShells) {
    const mul = TIER_MUL[U.clamp(tier || 1, 1, 4) - 1];
    let dmg = weapon.dmg * mul;
    dmg *= 1 + s.dmgPct + this.weaponClassPct(weapon, s);
    // Twist scaling: chitin splitter gets stronger with missing shell layers.
    // `s.shells` is the maximum layer count; currentShells is how many are
    // still intact at attack time.
    const miss = weapon.special && weapon.special.missingShellPower;
    if (miss) {
      const current = Number.isFinite(currentShells) ? currentShells : (s.shells || 0);
      const missing = Math.max(0, (s.shells || 0) - current);
      dmg *= 1 + miss * missing;
    }
    return dmg;
  },

  cooldown(weapon, s, tier) {
    // Higher tiers attack slightly faster as well as harder.
    const tierSpeed = 1 + 0.04 * ((tier || 1) - 1);
    return Math.max(0.06, weapon.cd / ((1 + s.atkSpeed) * tierSpeed));
  },

  range(weapon, s) {
    return weapon.range + s.range;
  },

  crit(weapon, s) {
    const chance = U.clamp(s.crit, 0, 0.9);
    const mul = weapon.critMul + s.critMult;
    return { chance, mul };
  },

  knock(weapon, s) {
    return weapon.knock * (1 + s.atkSpeed * 0.25) * (s.knockMul || 1);
  },

  /* ---------------- shop ---------------- */
  rarityWeights(luck) {
    const l = Math.max(0, luck || 0);
    return {
      common: Math.max(10, 60 - l * 1.15),
      uncommon: 26 + l * 0.2,
      rare: 11 + l * 0.55,
      legendary: 3 + l * 0.32,
    };
  },

  rollRarity(rng, luck) {
    const w = this.rarityWeights(luck);
    let total = 0;
    for (const k of Object.keys(w)) total += w[k];
    let r = rng.next() * total;
    for (const k of Object.keys(w)) {
      r -= w[k];
      if (r <= 0) return k;
    }
    return 'common';
  },

  price(entry, wave, s, tier) {
    const rarityMul = entry.priceMul != null ? entry.priceMul
      : entry.rarity ? RARITY[entry.rarity].mul : 1 + 0.28 * ((tier || 1) - 1);
    let p = entry.price * 1.08 * (1 + 0.08 * (wave - 1)) * rarityMul;
    p *= 1 - (s.specials.cheapShop || 0);
    return Math.max(4, Math.round(p / 2) * 2);
  },

  rerollCost(wave, rerolls) {
    return Math.round((8 + 6 * rerolls) * (1 + 0.05 * (wave - 1)));
  },

  unlockedItems(profile) {
    return ITEMS.filter((it) => Achievements.isUnlocked(it, profile));
  },
  unlockedWeapons(profile) {
    return WEAPONS.filter((w) => Achievements.isUnlocked(w, profile));
  },

  /* Ability offers are deliberately scarce. Rarity weights favour Epic,
     while Luck slowly makes Legendary and Mythic appearances more likely. */
  abilityChance(wave, luck) {
    return U.clamp(0.028 + Math.max(0, wave || 1) * 0.0012 + Math.max(0, luck || 0) * 0.00035, 0, 0.065);
  },

  abilityRarityWeights(luck) {
    const l = Math.max(0, luck || 0);
    return {
      epic: Math.max(45, 80 - l * 0.3),
      legendary: 15 + l * 0.2,
      mythic: 5 + l * 0.1,
    };
  },

  rollAbility(rng, luck, ownedRarities) {
    const occupied = ownedRarities || {};
    const weights = this.abilityRarityWeights(luck);
    let total = 0;
    for (const rarity of ABILITY_RARITY_ORDER) {
      if (!occupied[rarity]) total += weights[rarity];
    }
    if (total <= 0) return null;
    let roll = rng.next() * total;
    let chosen = null;
    for (const rarity of ABILITY_RARITY_ORDER) {
      if (occupied[rarity]) continue;
      roll -= weights[rarity];
      if (roll <= 0) { chosen = rarity; break; }
    }
    if (!chosen) chosen = ABILITY_RARITY_ORDER.find((r) => !occupied[r]);
    const pool = ABILITIES.filter((a) => a.rarity === chosen);
    return pool.length ? rng.pick(pool) : null;
  },

  /* Four shop offers. Weapons and items are both options; the shop can offer
     a locked weapon slot and let the UI combine/replace. */
  rollShop(rng, wave, s, profile, count, ownedAbilities) {
    const offers = [];
    const items = this.unlockedItems(profile);
    const weapons = this.unlockedWeapons(profile);
    const ownedRarities = {};
    for (const id of ownedAbilities || []) {
      const ability = ABILITY_BY_ID[id];
      if (ability) ownedRarities[ability.rarity] = true;
    }
    let abilityOffered = false;
    for (let i = 0; i < count; i++) {
      // At most one relic appears in a shop. Its rarity is rolled separately
      // from ordinary item rarity, so it stays a special event.
      if (!abilityOffered && rng.chance(this.abilityChance(wave, s.luck))) {
        const ability = this.rollAbility(rng, s.luck, ownedRarities);
        if (ability) {
          abilityOffered = true;
          ownedRarities[ability.rarity] = true;
          offers.push({
            kind: 'ability', id: ability.id, tier: 1,
            price: this.price(ability, wave, s),
            sold: false, locked: false,
          });
          continue;
        }
      }
      const wantWeapon = rng.chance(0.44);
      if (wantWeapon && weapons.length) {
        const w = rng.pick(weapons);
        let tier = 1;
        if (wave >= 14 && rng.chance(0.18)) tier = 3;
        else if (wave >= 7 && rng.chance(0.3)) tier = 2;
        offers.push({
          kind: 'weapon', id: w.id, tier,
          price: this.price(w, wave, s),
          sold: false, locked: false,
        });
      } else if (items.length) {
        // Pick a rarity, then a random unlocked item of it.
        const rarity = this.rollRarity(rng, s.luck);
        let pool = items.filter((it) => it.rarity === rarity);
        if (!pool.length) pool = items;
        const it = rng.pick(pool);
        offers.push({
          kind: 'item', id: it.id, tier: 1,
          price: this.price(it, wave, s),
          sold: false, locked: false,
        });
      }
    }
    return offers;
  },

  /* Level-up choices: 4 distinct stat upgrades, weighted by Luck. */
  rollUpgrades(rng, luck, count) {
    const picks = [];
    const pool = LEVEL_UPGRADES.slice();
    let guard = 0;
    while (picks.length < count && guard++ < 80) {
      const rarity = this.rollRarity(rng, luck);
      let bucket = pool.filter((u) => u.rarity === rarity);
      if (!bucket.length) bucket = pool;
      const choice = rng.pick(bucket);
      if (!picks.includes(choice)) picks.push(choice);
    }
    // Fill any remaining slots with unused upgrades (deterministic safety).
    for (const u of pool) {
      if (picks.length >= count) break;
      if (!picks.includes(u)) picks.push(u);
    }
    return picks;
  },

  /* Weapon combining: two identical id+tier make the next tier. */
  combineIndex(weapons, id, tier) {
    let found = -1;
    for (let i = 0; i < weapons.length; i++) {
      if (weapons[i].id === id && weapons[i].tier === tier) {
        if (found === -1) found = i;
        else return i;
      }
    }
    return -1;
  },
};
