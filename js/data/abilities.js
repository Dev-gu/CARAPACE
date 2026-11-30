/* CARAPACE — relic abilities.
   Abilities are rare, powerful build-defining drops. A run can hold one
   ability of each rarity: Epic, Legendary and Mythic. Their effects are
   interpreted by World; passive stat payloads are applied by Build. */
'use strict';

const ABILITIES = [
  /* -------------------------------- EPIC -------------------------------- */
  {
    id: 'stormcall', name: 'Stormcall', rarity: 'epic', icon: 'bolt', color: '#8fb6ff',
    price: 62, priceMul: 1, effect: 'stormcall', cooldown: 7,
    damage: 28, waveDamage: 7, targets: 6, radius: 520,
    desc: 'Every 7s, lightning chains through up to 6 nearby bugs for 28 + 7×wave damage and slows them.',
    flavor: 'The porch light flickers. Something above is listening.',
  },
  {
    id: 'gilded_carapace', name: 'Gilded Carapace', rarity: 'epic', icon: 'shell', color: '#e0a06b',
    price: 68, priceMul: 1, effect: 'passive',
    mods: { shells: 2, pips: 2, regen: 1.0, armor: 6 },
    desc: '+2 shell layers, +2 pips per layer, +1 HP/s, +6 Armour. A second skin of living gold.',
    flavor: 'It was not gold. It simply refused to be anything less.',
  },

  /* ------------------------------ LEGENDARY ----------------------------- */
  {
    id: 'singularity', name: 'Singularity', rarity: 'legendary', icon: 'moon', color: '#c58cff',
    price: 96, priceMul: 1, effect: 'singularity', cooldown: 11,
    damage: 70, waveDamage: 12, radius: 520,
    desc: 'Every 11s, a micro-star pulls in every bug within 520 and detonates for 70 + 12×wave damage.',
    flavor: 'A very small apocalypse, kept in the thorax for emergencies.',
  },
  {
    id: 'hive_sovereign', name: 'Hive Sovereign', rarity: 'legendary', icon: 'bug', color: '#ffd76a',
    price: 104, priceMul: 1, effect: 'hive',
    mods: { atkSpeed: 0.2 },
    desc: 'Two eternal wasp turrets guard you each wave. +20% Attack Speed.',
    flavor: 'They do not take orders. They take attendance.',
  },

  /* -------------------------------- MYTHIC ------------------------------ */
  {
    id: 'eclipse_heart', name: 'Eclipse Heart', rarity: 'mythic', icon: 'star', color: '#ff5cb8',
    price: 140, priceMul: 1, effect: 'eclipse', cooldown: 12,
    damage: 110, waveDamage: 18, radius: 900,
    desc: 'Every 12s, the lights die: enemy shots dissolve, all bugs within 900 take 110 + 18×wave damage and are slowed 70% for 3s.',
    flavor: 'The bulb goes dark. Every shadow in the crawlspace bows.',
  },
  {
    id: 'worldeater', name: 'Worldeater', rarity: 'mythic', icon: 'skull', color: '#ff4d5e',
    price: 150, priceMul: 1, effect: 'devour', cooldown: 10,
    damage: 180, waveDamage: 25, radius: 650, targets: 6,
    desc: 'Every 10s, devour up to 6 nearby bugs; bosses take 180 + 25×wave damage. Heal 10% max HP.',
    flavor: 'It is not hungry. It is simply finished with the concept of bugs.',
  },
];

const ABILITY_BY_ID = {};
for (const ability of ABILITIES) ABILITY_BY_ID[ability.id] = ability;

const ABILITY_RARITY_ORDER = ['epic', 'legendary', 'mythic'];
