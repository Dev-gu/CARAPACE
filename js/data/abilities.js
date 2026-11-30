/* CARAPACE — relic abilities.
   Abilities are rare, powerful build-defining drops. A run can hold one
   ability of each rarity: Epic, Legendary and Mythic. Their effects are
   interpreted by World; passive stat payloads are applied by Build. */
'use strict';

const ABILITIES = [
  /* -------------------------------- EPIC -------------------------------- */
  {
    id: 'stormcall', name: 'Stormcall', rarity: 'epic', icon: 'bolt', color: '#8fb6ff',
    price: 48, priceMul: 1, effect: 'stormcall', cooldown: 7,
    damage: 28, waveDamage: 7, targets: 6, radius: 520, slow: 0.45, slowTime: 1.2,
    desc: 'Every 7s, lightning chains through up to 6 nearby bugs for 28 + 7×wave damage and slows them.',
    flavor: 'The porch light flickers. Something above is listening.',
  },
  {
    id: 'gilded_carapace', name: 'Gilded Carapace', rarity: 'epic', icon: 'shell', color: '#e0a06b',
    price: 52, priceMul: 1, effect: 'passive',
    mods: { shells: 2, pips: 2, regen: 1.0, armor: 6 },
    desc: '+2 shell layers, +2 pips per layer, +1 HP/s (regen caps at 1.2/s), +6 Armour. A second skin of living gold.',
    flavor: 'It was not gold. It simply refused to be anything less.',
  },
  {
    id: 'ember_nest', name: 'Ember Nest', rarity: 'epic', icon: 'fire', color: '#ff9a4d',
    price: 50, priceMul: 1, effect: 'meteor', cooldown: 9,
    damage: 30, waveDamage: 5, targets: 3, radius: 150,
    cloudDps: 8, cloudWaveDps: 2, cloudTime: 4,
    desc: 'Every 9s, three embers fall on nearby bugs for 30 + 5×wave damage and leave burning pools.',
    flavor: 'The nest is not warm. The nest is a warning.',
  },
  {
    id: 'frost_bloom', name: 'Frost Bloom', rarity: 'epic', icon: 'snow', color: '#9fe8ff',
    price: 48, priceMul: 1, effect: 'nova', cooldown: 9,
    damage: 24, waveDamage: 4, radius: 360, slow: 0.65, slowTime: 2.5, knock: 60,
    desc: 'Every 9s, a frost ring deals 24 + 4×wave damage in a 360 radius and slows bugs by 65% for 2.5s.',
    flavor: 'Cold is only a very slow kind of hunger.',
  },
  {
    id: 'thorn_halo', name: 'Thorn Halo', rarity: 'epic', icon: 'thorn', color: '#8fc56b',
    price: 46, priceMul: 1, effect: 'nova', cooldown: 7,
    damage: 20, waveDamage: 5, radius: 230, knock: 320,
    mods: { armor: 2 },
    desc: 'Every 7s, a ring of thorns deals 20 + 5×wave damage and knocks bugs outward. +2 Armour.',
    flavor: 'A personal space measured in puncture wounds.',
  },
  {
    id: 'static_lash', name: 'Static Lash', rarity: 'epic', icon: 'bolt', color: '#b8d4ff',
    price: 45, priceMul: 1, effect: 'chain', cooldown: 6,
    damage: 16, waveDamage: 4, targets: 5, radius: 420, slow: 0.35, slowTime: 1.2,
    desc: 'Every 6s, a static charge arcs through 5 bugs for 16 + 4×wave damage and slows them 35%.',
    flavor: 'The carpet has opinions about your feet.',
  },
  {
    id: 'wasp_salvo', name: 'Wasp Salvo', rarity: 'epic', icon: 'arrow', color: '#ffd76a',
    price: 50, priceMul: 1, effect: 'volley', cooldown: 8,
    damage: 12, waveDamage: 3, count: 10, pierce: 1, attack: { kind: 'shot' },
    desc: 'Every 8s, fire 10 wasp darts in a ring, each for 12 + 3×wave damage. Darts pierce 1 bug.',
    flavor: 'Diplomacy, delivered at six hundred units per second.',
  },
  {
    id: 'mire_bloom', name: 'Mire Bloom', rarity: 'epic', icon: 'drop', color: '#a9c96b',
    price: 46, priceMul: 1, effect: 'mire', cooldown: 10,
    damage: 0, waveDamage: 0, targets: 3, radius: 620, cloudRadius: 95, cloudLife: 4,
    cloudDps: 9, cloudWaveDps: 2, cloudSlow: 0.45,
    desc: 'Every 10s, burst three sticky mires under nearby bugs: 9 + 2×wave damage/s for 4s and 45% slow.',
    flavor: 'The floor was always going to win eventually.',
  },
  {
    id: 'second_wind', name: 'Second Wind', rarity: 'epic', icon: 'potion', color: '#7fe0c0',
    price: 50, priceMul: 1, effect: 'mend', cooldown: 14,
    damage: 0, waveDamage: 0, healPct: 0.14, pips: 1,
    desc: 'Every 14s, recover 14% max HP and regrow one shell layer or refill one pip. A small, reliable reset.',
    flavor: 'Not a second chance. A scheduled one.',
  },
  {
    id: 'hunters_mark', name: "Hunter's Mark", rarity: 'epic', icon: 'eye', color: '#ffd76a',
    price: 50, priceMul: 1, effect: 'execute', cooldown: 9,
    damage: 20, waveDamage: 4, radius: 450, executeBelow: 0.30,
    desc: 'Every 9s, mark a 450 radius for 20 + 4×wave damage; non-boss bugs below 30% HP are executed.',
    flavor: 'The eye does not blink. It has already decided.',
  },
  {
    id: 'molt_engine', name: 'Molt Engine', rarity: 'epic', icon: 'hourglass', color: '#e0a06b',
    price: 45, priceMul: 1, effect: 'passive',
    mods: { shells: 1, pips: 1, armor: 3, regen: 0.3 },
    desc: '+1 shell layer, +1 pip per layer, +3 Armour, +0.3 HP/s. A quieter kind of armour.',
    flavor: 'Shedding is maintenance. Maintenance is war.',
  },
  {
    id: 'blood_scent', name: 'Blood Scent', rarity: 'epic', icon: 'drop', color: '#ff4d5e',
    price: 46, priceMul: 1, effect: 'passive',
    mods: { hp: 8, dmgPct: 0.12, lifesteal: 0.04, speedPct: 0.04 },
    desc: '+8 Max HP, +12% Damage, +4% Life Steal, +4% Move Speed. The wound is the way in.',
    flavor: 'You do not need to find them. You only need to be hungry.',
  },

  /* ------------------------------ LEGENDARY ----------------------------- */
  {
    id: 'singularity', name: 'Singularity', rarity: 'legendary', icon: 'moon', color: '#c58cff',
    price: 72, priceMul: 1, effect: 'singularity', cooldown: 11,
    damage: 70, waveDamage: 12, radius: 520,
    desc: 'Every 11s, a micro-star pulls in every bug within 520 and detonates for 70 + 12×wave damage.',
    flavor: 'A very small apocalypse, kept in the thorax for emergencies.',
  },
  {
    id: 'hive_sovereign', name: 'Hive Sovereign', rarity: 'legendary', icon: 'bug', color: '#ffd76a',
    price: 78, priceMul: 1, effect: 'hive',
    mods: { atkSpeed: 0.2 },
    desc: 'Two eternal wasp turrets guard you each wave. +20% Attack Speed.',
    flavor: 'They do not take orders. They take attendance.',
  },
  {
    id: 'meteor_shower', name: 'Meteor Shower', rarity: 'legendary', icon: 'fire', color: '#ff8a6a',
    price: 75, priceMul: 1, effect: 'meteor', cooldown: 12,
    damage: 70, waveDamage: 10, targets: 5, radius: 200,
    cloudDps: 12, cloudWaveDps: 2, cloudTime: 3,
    desc: 'Every 12s, five meteors strike nearby bugs for 70 + 10×wave damage and leave burning ground.',
    flavor: 'The sky is not falling. It is aiming.',
  },
  {
    id: 'absolute_zero', name: 'Absolute Zero', rarity: 'legendary', icon: 'snow', color: '#bdefff',
    price: 76, priceMul: 1, effect: 'nova', cooldown: 13,
    damage: 60, waveDamage: 9, radius: 600, slow: 0.95, slowTime: 3.5, knock: 0,
    desc: 'Every 13s, freeze the crawlspace for 60 + 9×wave damage in a 600 radius and 95% slow for 3.5s.',
    flavor: 'The moment before the shatter is its own kind of peace.',
  },
  {
    id: 'sanguine_feast', name: 'Sanguine Feast', rarity: 'legendary', icon: 'skull', color: '#ff4d5e',
    price: 78, priceMul: 1, effect: 'feast', cooldown: 12,
    damage: 55, waveDamage: 8, radius: 480, healPerHit: 0.02, healCap: 0.20,
    desc: 'Every 12s, rend every bug within 480 for 55 + 8×wave damage; heal 2% max HP per bug, up to 20%.',
    flavor: 'A banquet is only a battlefield with better manners.',
  },
  {
    id: 'hive_matriarch', name: 'Hive Matriarch', rarity: 'legendary', icon: 'bug', color: '#ffd76a',
    price: 80, priceMul: 1, effect: 'summon', cooldown: 14,
    damage: 10, waveDamage: 2, count: 3, turretRange: 540,
    desc: 'Every 14s, hatch three wasp sentries that guard you for the rest of the wave with 10 + 2×wave shots.',
    flavor: 'Mother is not a metaphor here. Run.',
  },
  {
    id: 'gravity_well', name: 'Gravity Well', rarity: 'legendary', icon: 'moon', color: '#8f6dff',
    price: 72, priceMul: 1, effect: 'pull', cooldown: 11,
    damage: 45, waveDamage: 7, radius: 600, pull: 0.55, slow: 0.80, slowTime: 2,
    desc: 'Every 11s, drag non-boss bugs within 600 toward you and hit them for 45 + 7×wave damage and 80% slow.',
    flavor: 'Personal space is a suggestion. Gravity is not.',
  },
  {
    id: 'diamond_carapace', name: 'Diamond Carapace', rarity: 'legendary', icon: 'shield', color: '#bdefff',
    price: 76, priceMul: 1, effect: 'passive',
    mods: { shells: 2, pips: 2, armor: 12, dodge: 0.05 },
    desc: '+2 shell layers, +2 pips per layer, +12 Armour, +5% Dodge. Expensive, reflective, rude.',
    flavor: 'Under enough pressure, even a bug makes a decision about geometry.',
  },

  /* -------------------------------- MYTHIC ------------------------------ */
  {
    id: 'eclipse_heart', name: 'Eclipse Heart', rarity: 'mythic', icon: 'star', color: '#ff5cb8',
    price: 105, priceMul: 1, effect: 'eclipse', cooldown: 12,
    damage: 110, waveDamage: 18, radius: 900,
    desc: 'Every 12s, the lights die: enemy shots dissolve, all bugs within 900 take 110 + 18×wave damage and are slowed 70% for 3s.',
    flavor: 'The bulb goes dark. Every shadow in the crawlspace bows.',
  },
  {
    id: 'worldeater', name: 'Worldeater', rarity: 'mythic', icon: 'skull', color: '#ff4d5e',
    price: 112, priceMul: 1, effect: 'devour', cooldown: 10,
    damage: 180, waveDamage: 25, radius: 650, targets: 6,
    desc: 'Every 10s, devour up to 6 nearby bugs; bosses take 180 + 25×wave damage. Heal 10% max HP.',
    flavor: 'It is not hungry. It is simply finished with the concept of bugs.',
  },
  {
    id: 'solar_flare', name: 'Solar Flare', rarity: 'mythic', icon: 'sun', color: '#ffd76a',
    price: 112, priceMul: 1, effect: 'nova', cooldown: 14,
    damage: 180, waveDamage: 26, radius: 850, slow: 0.50, slowTime: 2, knock: 280,
    desc: 'Every 14s, a solar ring deals 180 + 26×wave damage in a 850 radius, slows 50% for 2s and knocks bugs back.',
    flavor: 'The porch light was never the sun. It was a courtesy.',
  },
  {
    id: 'black_hole', name: 'Black Hole', rarity: 'mythic', icon: 'moon', color: '#8f6dff',
    price: 114, priceMul: 1, effect: 'pull', cooldown: 15,
    damage: 120, waveDamage: 18, radius: 900, pull: 0.65, slow: 0.90, slowTime: 3,
    desc: 'Every 15s, collapse a 900 radius: pull every non-boss bug inward, deal 120 + 18×wave damage and 90% slow for 3s.',
    flavor: 'Some holes are not for hiding. Some are for filing complaints.',
  },
  {
    id: 'phoenix_heart', name: 'Phoenix Heart', rarity: 'mythic', icon: 'fire', color: '#ff6b4d',
    price: 108, priceMul: 1, effect: 'passive',
    mods: { dmgPct: 0.15, regen: 0.6, special: { revive: 1, killHeal: 2 } },
    desc: '+15% Damage, +0.6 HP/s, survive one killing blow per run, and kills heal 2 HP. The ashes remember.',
    flavor: 'Dying is a habit. This one is breakable.',
  },
  {
    id: 'apex_predator', name: 'Apex Predator', rarity: 'mythic', icon: 'skull', color: '#ff5cb8',
    price: 112, priceMul: 1, effect: 'execute', cooldown: 12,
    damage: 100, waveDamage: 15, radius: 650, executeBelow: 0.40,
    desc: 'Every 12s, hit a 650 radius for 100 + 15×wave damage; non-boss bugs below 40% HP are executed.',
    flavor: 'The food chain is a ladder. You are the part above the ladder.',
  },
];

const ABILITY_BY_ID = {};
for (const ability of ABILITIES) ABILITY_BY_ID[ability.id] = ability;

const ABILITY_RARITY_ORDER = ['epic', 'legendary', 'mythic'];
