/* CARAPACE — weapons.
   Every weapon is data. `attack.kind` tells the simulation how to fire it:
   melee kinds resolve instantly with an arc/line visual; projectile kinds
   spawn pooled projectiles; support kinds create turrets, mines, orbs or heals.
   `scale` maps stat keys to how strongly that stat scales this weapon. */
'use strict';

const WEAPONS = [
  /* ------------------------------- MELEE ------------------------------- */
  {
    id: 'thorn_lance', name: 'Thorn Lance', cls: 'melee', tags: ['melee', 'pierce'],
    dmg: 14, cd: 0.72, range: 340, knock: 90, critMul: 2, scale: { melee: 1 },
    attack: { kind: 'thrust', w: 50, len: 340, count: 1 },
    price: 24, color: '#e5cf9a', art: 'spike', sfx: 'thrust', icon: 'thorn',
    desc: 'Skewers everything in a line for 14 damage.',
    flavor: 'Borrowed from a rose bush. It did not consent.',
  },
  {
    id: 'mandible_cleaver', name: 'Mandible Cleaver', cls: 'melee', tags: ['melee', 'heavy'],
    dmg: 18, cd: 0.95, range: 134, knock: 150, critMul: 2, scale: { melee: 1 },
    attack: { kind: 'swing', arc: 2.5, radius: 138, count: 1 },
    price: 26, color: '#d99a6c', art: 'blade', sfx: 'swing', icon: 'fist',
    desc: 'A wide 143° cleave for 18 damage with heavy knockback.',
    flavor: 'Originally a jaw. Now a lifestyle.',
  },
  {
    id: 'bottle_cap_saw', name: 'Bottle Cap Saw', cls: 'melee', tags: ['melee', 'spin'],
    dmg: 7, cd: 1.6, range: 108, knock: 55, critMul: 1.8, scale: { melee: 1 },
    attack: { kind: 'spin', radius: 108, hits: 4, duration: 0.55 },
    price: 30, color: '#9fb7c4', art: 'saw', sfx: 'swing', icon: 'gear',
    desc: 'Spins for 0.55s, hitting up to 4 times for 7 damage each.',
    flavor: 'Rated 4 out of 5 by the bug who lost an antenna to it.',
  },
  {
    id: 'tack_hammer', name: 'Tack Hammer', cls: 'melee', tags: ['melee', 'heavy'],
    dmg: 26, cd: 1.45, range: 96, knock: 210, critMul: 2.2, scale: { melee: 1 },
    attack: { kind: 'slam', radius: 96, count: 1 },
    price: 30, color: '#b8a48c', art: 'hammer', sfx: 'heavy', icon: 'tack',
    desc: 'Slams the ground for 26 damage in a small circle.',
    flavor: 'The nail is gone. The hammer remains. So does the grudge.',
  },
  {
    id: 'nettle_whip', name: 'Nettle Whip', cls: 'melee', tags: ['melee', 'toxin'],
    dmg: 9, cd: 0.92, range: 210, knock: 70, critMul: 1.9, scale: { melee: 0.8, elem: 0.4 },
    attack: { kind: 'swing', arc: 1.9, radius: 210, count: 1, poison: 6 },
    price: 28, color: '#8fc56b', art: 'whip', sfx: 'swing', icon: 'leaf',
    desc: 'Long lash for 9 damage plus 6 poison over 3s.',
    flavor: 'Itchy on purpose. That is the entire design brief.',
  },
  {
    id: 'pin_pricker', name: 'Pin Pricker', cls: 'melee', tags: ['melee', 'fast'],
    dmg: 6, cd: 0.34, range: 170, knock: 30, critMul: 1.7, scale: { melee: 0.9, atkSpeed: 0.3 },
    attack: { kind: 'thrust', w: 30, len: 170, count: 1 },
    price: 22, color: '#c9d3da', art: 'needle', sfx: 'thrust', icon: 'needle',
    desc: 'Rapid pinpoint stabs for 6 damage.',
    flavor: 'One pin. Infinite grievances.',
  },
  {
    id: 'spore_cudgel', name: 'Spore Cudgel', cls: 'melee', tags: ['melee', 'toxin'],
    dmg: 17, cd: 1.25, range: 140, knock: 120, critMul: 2, scale: { melee: 0.8, elem: 0.5 },
    attack: { kind: 'swing', arc: 2.2, radius: 140, count: 1, cloud: { radius: 90, life: 3, dps: 10 } },
    price: 34, color: '#a9c96b', art: 'blade', sfx: 'swing', icon: 'leaf',
    desc: 'Smashes for 17 and leaves a toxic puff.',
    flavor: 'A mushroom that lifts. Barely.',
  },
  {
    id: 'chitin_splitter', name: 'Chitin Splitter', cls: 'melee', tags: ['melee', 'molt'],
    dmg: 15, cd: 0.85, range: 150, knock: 110, critMul: 2.1, scale: { melee: 1 },
    attack: { kind: 'swing', arc: 2.4, radius: 150, count: 2, spread: 0.5 },
    special: { missingShellPower: 0.18 },
    price: 36, color: '#e08b5f', art: 'blade', sfx: 'swing', icon: 'shell',
    desc: 'Twin 15-damage slashes. +18% damage per shell layer missing.',
    flavor: 'Made from your own shed. Waste not, want not.',
  },

  /* ------------------------------- RANGED ------------------------------ */
  {
    id: 'thumbtack_gun', name: 'Thumbtack Gun', cls: 'ranged', tags: ['ranged', 'junk'],
    dmg: 10, cd: 0.38, range: 620, knock: 40, critMul: 1.9, scale: { ranged: 1 },
    attack: { kind: 'shot', count: 1, speed: 980, size: 7, life: 1.1 },
    price: 22, color: '#c9b18a', art: 'gun', sfx: 'shot', icon: 'tack',
    desc: 'Fires a tack every 0.38s for 10 damage.',
    flavor: 'Office supplies: the great equaliser.',
  },
  {
    id: 'matchstick_rifle', name: 'Matchstick Rifle', cls: 'ranged', tags: ['ranged', 'pierce'],
    dmg: 19, cd: 1.18, range: 900, knock: 60, critMul: 2.2, scale: { ranged: 1 },
    attack: { kind: 'pierce', count: 1, speed: 1350, size: 7, pierce: 2, life: 1.2 },
    price: 32, color: '#e3a15e', art: 'rifle', sfx: 'heavy', icon: 'bolt',
    desc: 'Pierces 2 enemies for 19 damage.',
    flavor: 'Do not strike it. It is already angry.',
  },
  {
    id: 'pebble_flinger', name: 'Pebble Flinger', cls: 'ranged', tags: ['ranged', 'spread'],
    dmg: 6, cd: 0.9, range: 520, knock: 30, critMul: 1.7, scale: { ranged: 0.9 },
    attack: { kind: 'spread', count: 3, spread: 0.34, speed: 800, size: 7, life: 0.9 },
    price: 24, color: '#9aa7b0', art: 'sling', sfx: 'spread', icon: 'coin',
    desc: 'Throws 3 pebbles in a fan for 6 damage each.',
    flavor: 'Ammunition is everywhere if you believe in yourself.',
  },
  {
    id: 'needle_repeater', name: 'Needle Repeater', cls: 'ranged', tags: ['ranged', 'fast'],
    dmg: 4, cd: 0.17, range: 560, knock: 18, critMul: 1.6, scale: { ranged: 0.85, atkSpeed: 0.4 },
    attack: { kind: 'shot', count: 1, speed: 1150, size: 5, life: 0.8 },
    price: 30, color: '#d7dfe5', art: 'rifle', sfx: 'shot', icon: 'needle',
    desc: 'A 4-damage needle every 0.17s.',
    flavor: 'Sewing machine. Repurposed. Unrepentant.',
  },
  {
    id: 'boomerang_husk', name: 'Boomerang Husk', cls: 'ranged', tags: ['ranged', 'return'],
    dmg: 13, cd: 1.0, range: 460, knock: 60, critMul: 2, scale: { ranged: 1 },
    attack: { kind: 'boomerang', count: 1, speed: 760, size: 12, life: 1.5, pierce: 99 },
    price: 30, color: '#b98a5e', art: 'boomerang', sfx: 'spread', icon: 'moon',
    desc: 'Returns to you, hitting every enemy twice.',
    flavor: 'A shed wing case with commitment issues.',
  },
  {
    id: 'splinter_shotgun', name: 'Splinter Shotgun', cls: 'ranged', tags: ['ranged', 'close'],
    dmg: 8, cd: 1.28, range: 330, knock: 130, critMul: 1.8, scale: { ranged: 1 },
    attack: { kind: 'spread', count: 5, spread: 0.62, speed: 880, size: 7, life: 0.42, knock: 90 },
    price: 34, color: '#cba267', art: 'shotgun', sfx: 'heavy', icon: 'bolt',
    desc: 'Point-blank fan of 5 splinters, 8 damage each.',
    flavor: 'Technically a tree. Emotionally a cannon.',
  },
  {
    id: 'harpoon_line', name: 'Harpoon Line', cls: 'ranged', tags: ['ranged', 'pierce'],
    dmg: 16, cd: 1.45, range: 760, knock: 80, critMul: 2.1, scale: { ranged: 1 },
    attack: { kind: 'pierce', count: 1, speed: 1050, size: 8, pierce: 5, life: 0.9 },
    price: 34, color: '#a9bcc8', art: 'harpoon', sfx: 'heavy', icon: 'arrow',
    desc: 'Pierces 5 enemies for 16 damage.',
    flavor: 'For fishing things that should not be fished.',
  },
  {
    id: 'cap_ricochet', name: 'Cap Ricochet', cls: 'ranged', tags: ['ranged', 'bounce'],
    dmg: 11, cd: 0.78, range: 640, knock: 35, critMul: 1.9, scale: { ranged: 1 },
    attack: { kind: 'shot', count: 1, speed: 920, size: 9, life: 2.0, bounce: 3 },
    price: 32, color: '#8fb6c6', art: 'saw', sfx: 'spread', icon: 'gear',
    desc: 'Bounces off the arena walls 3 times.',
    flavor: 'Physics is a suggestion. Bouncing is a promise.',
  },
  {
    id: 'molt_mortar', name: 'Molt Mortar', cls: 'ranged', tags: ['ranged', 'molt', 'explosive'],
    dmg: 24, cd: 1.9, range: 620, knock: 140, critMul: 2, scale: { ranged: 0.7, melee: 0.3 },
    attack: { kind: 'lob', count: 1, speed: 700, size: 10, life: 1.1, explode: 96 },
    price: 38, color: '#e08b5f', art: 'mortar', sfx: 'heavy', icon: 'shell',
    desc: 'Lobs a shell that explodes for 24 in a 96 radius.',
    flavor: 'It is your old back. It has opinions.',
  },

  /* ----------------------------- ELEMENTAL ----------------------------- */
  {
    id: 'acid_vial', name: 'Acid Vial', cls: 'elemental', tags: ['elemental', 'toxin'],
    dmg: 12, cd: 1.55, range: 560, knock: 20, critMul: 1.8, scale: { elem: 1 },
    attack: { kind: 'lob', count: 1, speed: 640, size: 9, life: 1.0, cloud: { radius: 105, life: 4, dps: 14 } },
    price: 32, color: '#b6e33a', art: 'vial', sfx: 'magic', icon: 'potion',
    desc: 'Shatters into a 4s acid puddle (14 dps) and 12 impact damage.',
    flavor: 'Smells like a battery and a lemon had a disagreement.',
  },
  {
    id: 'frost_dew_orb', name: 'Frost Dew Orb', cls: 'elemental', tags: ['elemental', 'slow'],
    dmg: 13, cd: 0.85, range: 700, knock: 30, critMul: 1.9, scale: { elem: 1 },
    attack: { kind: 'shot', count: 1, speed: 600, size: 12, life: 1.6, homing: 4, pierce: 1, slow: 0.45, slowTime: 1.8 },
    price: 30, color: '#7fe0c0', art: 'orb', sfx: 'magic', icon: 'drop',
    desc: 'A homing dewdrop for 13 damage. Pierces 1, slows 45% for 1.8s.',
    flavor: 'Cold, wet, and oddly judgmental.',
  },
  {
    id: 'ember_gland', name: 'Ember Gland', cls: 'elemental', tags: ['elemental', 'burn'],
    dmg: 8, cd: 0.95, range: 260, knock: 40, critMul: 1.8, scale: { elem: 1 },
    attack: { kind: 'cone', arc: 1.1, radius: 260, dps: 8, burn: 10 },
    price: 30, color: '#ff9a4d', art: 'ember', sfx: 'magic', icon: 'fire',
    desc: 'A cone of sparks for 8 damage and 10 burn over 2s.',
    flavor: 'Every firefly is a tiny arson with a schedule.',
  },
  {
    id: 'sting_bolt', name: 'Sting Bolt', cls: 'elemental', tags: ['elemental', 'chain'],
    dmg: 11, cd: 1.2, range: 620, knock: 30, critMul: 2, scale: { elem: 1 },
    attack: { kind: 'chain', count: 1, chain: 3, range: 260, speed: 0 },
    price: 34, color: '#ffd76a', art: 'bolt', sfx: 'magic', icon: 'bolt',
    desc: 'Arcs to 3 nearby enemies for 11 damage each.',
    flavor: 'Static from a genuinely angry sock.',
  },
  {
    id: 'spore_puff', name: 'Spore Puff', cls: 'elemental', tags: ['elemental', 'toxin'],
    dmg: 6, cd: 2.0, range: 500, knock: 0, critMul: 1.7, scale: { elem: 1 },
    attack: { kind: 'cloud', count: 1, radius: 130, life: 5, dps: 15, throwRange: 300 },
    price: 30, color: '#a9c96b', art: 'cloud', sfx: 'magic', icon: 'leaf',
    desc: 'Plants a 5s spore cloud (15 dps) near the nearest enemy.',
    flavor: 'Do not inhale. Or do. We are not your parent.',
  },
  {
    id: 'static_mandible', name: 'Static Mandible', cls: 'elemental', tags: ['elemental', 'ring'],
    dmg: 9, cd: 1.65, range: 620, knock: 60, critMul: 1.9, scale: { elem: 0.9, ranged: 0.3 },
    attack: { kind: 'ring', count: 8, speed: 620, size: 8, life: 1.2 },
    price: 36, color: '#c58cff', art: 'bolt', sfx: 'magic', icon: 'bolt',
    desc: 'Fires a ring of 8 sparks, 9 damage each.',
    flavor: 'Bites, but with atmosphere.',
  },
  {
    id: 'maggot_bomb', name: 'Maggot Bomb', cls: 'elemental', tags: ['elemental', 'explosive'],
    dmg: 18, cd: 2.1, range: 540, knock: 120, critMul: 2, scale: { elem: 0.8, melee: 0.4 },
    attack: { kind: 'lob', count: 1, speed: 600, size: 11, life: 1.2, explode: 110, splitInto: 3 },
    price: 38, color: '#cbb267', art: 'bomb', sfx: 'heavy', icon: 'bomb',
    desc: 'Explodes for 18, then releases 3 crawling maggots.',
    flavor: 'The bomb is pregnant. Congratulations.',
  },

  /* ------------------------------ SUPPORT ------------------------------ */
  {
    id: 'mite_turret', name: 'Mite Turret', cls: 'support', tags: ['support', 'turret'],
    dmg: 6, cd: 0.9, range: 430, knock: 20, critMul: 1.7, scale: { ranged: 0.7 },
    attack: { kind: 'turret', count: 1, life: 12, speed: 760, size: 6, fireCd: 0.55, turretRange: 460 },
    price: 34, color: '#c9a56b', art: 'turret', sfx: 'support', icon: 'bug',
    desc: 'Places a friendly mite that shoots for 12s.',
    flavor: 'He owes you a favour. Long story.',
  },
  {
    id: 'web_spinner', name: 'Web Spinner', cls: 'support', tags: ['support', 'mine'],
    dmg: 12, cd: 2.3, range: 300, knock: 0, critMul: 1.6, scale: { elem: 0.6 },
    attack: { kind: 'mine', count: 1, radius: 100, life: 14, trigger: 56, slow: 0.55, slowTime: 2.4, explode: 100 },
    price: 30, color: '#d7dfe5', art: 'web', sfx: 'support', icon: 'web',
    desc: 'Drops a web trap: 12 damage and a 55% slow.',
    flavor: 'Eight legs, zero patience.',
  },
  {
    id: 'shell_ward', name: 'Shell Ward', cls: 'support', tags: ['support', 'orbit', 'molt'],
    dmg: 13, cd: 3.6, range: 130, knock: 100, critMul: 2.1, scale: { melee: 0.7 },
    attack: { kind: 'orbit', count: 1, radius: 132, speed: 2.4, size: 16, maxOrbs: 3 },
    special: { wardMax: 3 },
    price: 36, color: '#e0a06b', art: 'orbit', sfx: 'shield', icon: 'shield',
    desc: 'A spinning shell plate orbits you, dealing 13 on contact.',
    flavor: 'Your spare armour has decided to pursue a career.',
  },
  {
    id: 'grub_nurse', name: 'Grub Nurse', cls: 'support', tags: ['support', 'heal'],
    dmg: 0, cd: 5.5, range: 0, knock: 0, critMul: 1, scale: {},
    attack: { kind: 'heal', amount: 5, alsoShield: 1 },
    price: 34, color: '#dce6b8', art: 'nurse', sfx: 'support', icon: 'heart',
    desc: 'Heals 5 HP every 5.5s and repairs a shell pip.',
    flavor: 'Licensed. Somehow. Please do not ask.',
  },
  {
    id: 'lantern_charm', name: 'Lantern Charm', cls: 'support', tags: ['support', 'chain'],
    dmg: 8, cd: 1.5, range: 600, knock: 20, critMul: 1.8, scale: { elem: 0.7 },
    attack: { kind: 'chain', count: 1, chain: 4, range: 240 },
    price: 32, color: '#ffd76a', art: 'lantern', sfx: 'magic', icon: 'sun',
    desc: 'Chains light through 4 enemies for 8 damage each.',
    flavor: 'A firefly\'s last bright idea, bottled.',
  },
  {
    id: 'sapper_charge', name: 'Sapper Charge', cls: 'support', tags: ['support', 'mine'],
    dmg: 52, cd: 2.9, range: 240, knock: 220, critMul: 2.2, scale: { melee: 0.6, elem: 0.4 },
    attack: { kind: 'mine', count: 1, radius: 118, life: 20, trigger: 48, explode: 118 },
    price: 40, color: '#ff8a6a', art: 'bomb', sfx: 'support', icon: 'bomb',
    desc: 'Plants a charge. 52 damage in a 118 radius.',
    flavor: 'Found in a toolbox. Still has the safety on. Probably.',
  },
];

const WEAPON_BY_ID = {};
for (const w of WEAPONS) {
  w.tier = 1;
  w.unlock = w.unlock || null;
  WEAPON_BY_ID[w.id] = w;
}

/* Which weapons are unlocked from the start; the rest are achievement rewards. */
const STARTING_WEAPON_IDS = [
  'thorn_lance', 'mandible_cleaver', 'bottle_cap_saw', 'tack_hammer',
  'thumbtack_gun', 'matchstick_rifle', 'pebble_flinger', 'needle_repeater',
  'boomerang_husk', 'splinter_shotgun', 'acid_vial', 'frost_dew_orb',
  'mite_turret', 'web_spinner', 'shell_ward', 'grub_nurse',
];

// Gate the deeper arsenal behind achievements (10 weapons).
WEAPON_BY_ID.molt_mortar.unlock = 'wave12';
WEAPON_BY_ID.chitin_splitter.unlock = 'molt50';
WEAPON_BY_ID.harpoon_line.unlock = 'elite10';
WEAPON_BY_ID.cap_ricochet.unlock = 'kills500';
WEAPON_BY_ID.ember_gland.unlock = 'wave8';
WEAPON_BY_ID.sting_bolt.unlock = 'kills100';
WEAPON_BY_ID.spore_puff.unlock = 'win1';
WEAPON_BY_ID.static_mandible.unlock = 'lvl20';
WEAPON_BY_ID.maggot_bomb.unlock = 'boss2';
WEAPON_BY_ID.sapper_charge.unlock = 'elite25';

/* Set bonuses for holding weapons of the same class. */
const SET_BONUSES = {
  melee: { name: 'Mandible', color: '#e08b5f', tiers: [0.12, 0.28, 0.5] },
  ranged: { name: 'Spit', color: '#8fb6c6', tiers: [0.12, 0.28, 0.5] },
  elemental: { name: 'Toxin', color: '#b6e33a', tiers: [0.12, 0.28, 0.5] },
  support: { name: 'Brood', color: '#dce6b8', tiers: [0.12, 0.28, 0.5] },
};
