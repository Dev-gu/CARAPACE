/* CARAPACE — stats, achievements, level-up upgrades, tutorial, flavour.
   This file is the game's writing desk: everything the player reads lives here. */
'use strict';

/* ------------------------------------------------------------------ *
 * STATS
 * ------------------------------------------------------------------ */
const STAT_DEFS = [
  { key: 'maxHp', name: 'Max HP', icon: 'heart', color: '#ff7d7d', fmt: (v) => Math.round(v),
    desc: 'Your maximum health. At zero you become compost.' },
  { key: 'regen', name: 'HP Regen', icon: 'drop', color: '#7fe0c0', fmt: (v) => v.toFixed(1) + '/s',
    desc: 'Heals this much HP every second while a wave is running. Capped at 1.2 HP/s.' },
  { key: 'lifesteal', name: 'Life Steal', icon: 'potion', color: '#ff4d5e', fmt: (v) => Math.round(v * 100) + '%',
    desc: 'Heals this percentage of all damage you deal, capped at 2 HP/s.' },
  { key: 'dmgPct', name: 'Damage', icon: 'thorn', color: '#e5cf9a', fmt: (v) => '+' + Math.round(v * 100) + '%',
    desc: 'Multiplies all weapon damage: final = base × (1 + Damage% + class%).' },
  { key: 'meleePct', name: 'Melee Damage', icon: 'fist', color: '#e08b5f', fmt: (v) => '+' + Math.round(v * 100) + '%',
    desc: 'Adds to weapons tagged melee, on top of Damage%.' },
  { key: 'rangedPct', name: 'Ranged Damage', icon: 'arrow', color: '#8fb6c6', fmt: (v) => '+' + Math.round(v * 100) + '%',
    desc: 'Adds to weapons tagged ranged, on top of Damage%.' },
  { key: 'elemPct', name: 'Elemental Damage', icon: 'fire', color: '#b6e33a', fmt: (v) => '+' + Math.round(v * 100) + '%',
    desc: 'Adds to weapons tagged elemental, on top of Damage%.' },
  { key: 'atkSpeed', name: 'Attack Speed', icon: 'bolt', color: '#ffd76a', fmt: (v) => '+' + Math.round(v * 100) + '%',
    desc: 'Cooldown ÷ (1 + Attack Speed). +100% means twice as many attacks.' },
  { key: 'crit', name: 'Crit Chance', icon: 'star', color: '#ffd76a', fmt: (v) => Math.round(v * 100) + '%',
    desc: 'Chance for a hit to crit. Capped at 90%. Crits multiply damage and add hit-stop.' },
  { key: 'critMult', name: 'Crit Damage', icon: 'skull', color: '#c58cff', fmt: (v) => '+' + Math.round(v * 100) + '%',
    desc: 'Added to the weapon crit multiplier (base ×2). A +50% bonus makes crits ×2.5.' },
  { key: 'range', name: 'Range', icon: 'eye', color: '#c9c0a8', fmt: (v) => '+' + Math.round(v),
    desc: 'Added to every weapon\'s targeting range. Melee reach scales too.' },
  { key: 'armor', name: 'Armour', icon: 'shield', color: '#9aa7b0', fmt: (v) => Math.round(v),
    desc: 'Positive Armour reduces damage, capped at 70%. Negative Armour adds damage taken, up to +73% at the −40 floor.' },
  { key: 'dodge', name: 'Dodge', icon: 'wing', color: '#7fe0c0', fmt: (v) => Math.round(v * 100) + '%',
    desc: 'Chance to ignore a hit entirely. Capped at 60%.' },
  { key: 'speedPct', name: 'Move Speed', icon: 'boot', color: '#a9c96b', fmt: (v) => '+' + Math.round(v * 100) + '%',
    desc: 'Base speed is 300 units/s. Clamped between 120 and 620.' },
  { key: 'luck', name: 'Luck', icon: 'clover', color: '#6fd08c', fmt: (v) => Math.round(v),
    desc: 'Shifts shop rarity toward rare/legendary and improves drops. No cap.' },
  { key: 'harvest', name: 'Harvest', icon: 'crumb', color: '#f6c453', fmt: (v) => '+' + Math.round(v),
    desc: 'Extra crumbs paid at the end of every wave. It is reliable income, not a drop chance.' },
  { key: 'pickup', name: 'Pickup Range', icon: 'magnet', color: '#ff8a6a', fmt: (v) => Math.round(v),
    desc: 'Crumbs inside this radius fly to you. Base 120 units.' },
  { key: 'xpGain', name: 'XP Gain', icon: 'eye', color: '#c58cff', fmt: (v) => '+' + Math.round(v * 100) + '%',
    desc: 'Multiplies XP from every crumb and every kill.' },
  { key: 'shells', name: 'Shell Layers', icon: 'shell', color: '#e0a06b', fmt: (v) => Math.round(v),
    desc: 'MOLT: each layer absorbs its hits (pips), but 25% of each hit chips through. Refill the Ecdysis meter to regrow one layer.' },
  { key: 'pips', name: 'Hits per Shell', icon: 'shield', color: '#c98a5b', fmt: (v) => Math.round(v),
    desc: 'How many hits each shell layer absorbs before it breaks. Capped at 6.' },
  { key: 'ecdysis', name: 'Ecdysis', icon: 'hourglass', color: '#f6c453', fmt: (v) => '+' + Math.round(v * 100) + '%',
    desc: 'Kills fill the Ecdysis meter; when full, a shell layer regrows. This speeds that up.' },
];

/* ------------------------------------------------------------------ *
 * LEVEL-UP STAT UPGRADES
 * Choose 1 of 4 at the end of each wave for every level gained.
 * ------------------------------------------------------------------ */
const LEVEL_UPGRADES = [
  { id: 'hp_s', name: 'Chitin Patch', rarity: 'common', icon: 'heart', color: '#ff7d7d', mods: { hp: 5 }, desc: '+5 Max HP.' },
  { id: 'hp_m', name: 'Hardened Plates', rarity: 'uncommon', icon: 'shell', color: '#e0a06b', mods: { hp: 10 }, desc: '+10 Max HP.' },
  { id: 'dmg_s', name: 'Sharper Grip', rarity: 'common', icon: 'thorn', color: '#e5cf9a', mods: { dmgPct: 0.07 }, desc: '+7% Damage.' },
  { id: 'dmg_m', name: 'Murderous Intent', rarity: 'uncommon', icon: 'fist', color: '#ff8a6a', mods: { dmgPct: 0.14 }, desc: '+14% Damage.' },
  { id: 'as_s', name: 'Twitchy', rarity: 'common', icon: 'bolt', color: '#ffd76a', mods: { atkSpeed: 0.08 }, desc: '+8% Attack Speed.' },
  { id: 'as_m', name: 'Hyperactive', rarity: 'uncommon', icon: 'bolt', color: '#ffd76a', mods: { atkSpeed: 0.16 }, desc: '+16% Attack Speed.' },
  { id: 'crit_s', name: 'Mean Streak', rarity: 'uncommon', icon: 'star', color: '#ffd76a', mods: { crit: 0.05 }, desc: '+5% Crit Chance.' },
  { id: 'crit_m', name: 'Cold Precision', rarity: 'rare', icon: 'skull', color: '#c58cff', mods: { crit: 0.09, critMult: 0.15 }, desc: '+9% Crit Chance, +15% Crit Damage.' },
  { id: 'armor_s', name: 'Callus', rarity: 'common', icon: 'shield', color: '#9aa7b0', mods: { armor: 5 }, desc: '+5 Armour.' },
  { id: 'armor_m', name: 'Pebbled', rarity: 'uncommon', icon: 'shield', color: '#9aa7b0', mods: { armor: 11 }, desc: '+11 Armour.' },
  { id: 'regen_s', name: 'Slow Clot', rarity: 'common', icon: 'drop', color: '#7fe0c0', mods: { regen: 0.6 }, desc: '+0.6 HP/s.' },
  { id: 'regen_m', name: 'Regrowth', rarity: 'uncommon', icon: 'potion', color: '#7fe0c0', mods: { regen: 1.5 }, desc: '+1.5 HP/s.' },
  { id: 'speed_s', name: 'Lighter Step', rarity: 'common', icon: 'boot', color: '#a9c96b', mods: { speedPct: 0.05 }, desc: '+5% Move Speed.' },
  { id: 'speed_m', name: 'Sprint Legs', rarity: 'uncommon', icon: 'boot', color: '#a9c96b', mods: { speedPct: 0.1 }, desc: '+10% Move Speed.' },
  { id: 'dodge', name: 'Slippery', rarity: 'rare', icon: 'wing', color: '#7fe0c0', mods: { dodge: 0.06 }, desc: '+6% Dodge.' },
  { id: 'luck', name: 'Lucky Chitin', rarity: 'uncommon', icon: 'clover', color: '#6fd08c', mods: { luck: 7 }, desc: '+7 Luck.' },
  { id: 'harvest', name: 'Full Pockets', rarity: 'common', icon: 'crumb', color: '#f6c453', mods: { harvest: 2 }, desc: '+2 Harvest.' },
  { id: 'range', name: 'Long Reach', rarity: 'common', icon: 'eye', color: '#c9c0a8', mods: { range: 30 }, desc: '+30 Weapon Range.' },
  { id: 'pickup', name: 'Wide Net', rarity: 'common', icon: 'magnet', color: '#ff8a6a', mods: { pickup: 80 }, desc: '+80 Pickup Range.' },
  { id: 'melee', name: 'Brawler', rarity: 'common', icon: 'fist', color: '#e08b5f', mods: { meleePct: 0.12 }, desc: '+12% Melee Damage.' },
  { id: 'ranged', name: 'Spitter', rarity: 'common', icon: 'arrow', color: '#8fb6c6', mods: { rangedPct: 0.12 }, desc: '+12% Ranged Damage.' },
  { id: 'elem', name: 'Toxicologist', rarity: 'common', icon: 'potion', color: '#b6e33a', mods: { elemPct: 0.12 }, desc: '+12% Elemental Damage.' },
  { id: 'lifesteal', name: 'Bloodthirst', rarity: 'rare', icon: 'potion', color: '#ff4d5e', mods: { lifesteal: 0.03 }, desc: 'Heal 3% of damage dealt.' },
  { id: 'ecdysis', name: 'Faster Shed', rarity: 'uncommon', icon: 'hourglass', color: '#f6c453', mods: { ecdysis: 0.2 }, desc: '+20% Ecdysis speed.' },
  { id: 'pips', name: 'Dense Shell', rarity: 'rare', icon: 'shield', color: '#c98a5b', mods: { pips: 1 }, desc: '+1 hit absorbed per shell.' },
  { id: 'shell', name: 'Extra Layer', rarity: 'rare', icon: 'shell', color: '#e0a06b', mods: { shells: 1 }, desc: '+1 Max Shell Layer.' },
  { id: 'xp', name: 'Quick Learner', rarity: 'uncommon', icon: 'eye', color: '#c58cff', mods: { xpGain: 0.15 }, desc: '+15% XP from kills and crumbs.' },
  { id: 'big', name: 'Absolute Unit', rarity: 'rare', icon: 'star', color: '#ffd76a', mods: { hp: 15, dmgPct: 0.08, speedPct: -0.04 }, desc: '+15 HP, +8% Damage, −4% Speed.' },
];

/* ------------------------------------------------------------------ *
 * ACHIEVEMENTS
 * `get(profile, run)` must be safe with a null run.
 * ------------------------------------------------------------------ */
const _winsWith = (p, id) => {
  const w = p.charWins && p.charWins[id];
  if (!w) return 0;
  let n = 0;
  for (const k of Object.keys(w)) if (w[k] > 0) n += w[k];
  return n > 0 ? 1 : 0;
};
const _rec = (p, key) => (p.records && p.records[key]) || 0;

const ACHIEVEMENTS = [
  { id: 'win1', name: 'First Blood', desc: 'Win a run.', icon: 'crown', cat: 'progression', goal: 1, get: (p) => p.wins || 0 },
  { id: 'win3', name: 'Three Times Lucky', desc: 'Win 3 runs.', icon: 'crown', cat: 'progression', goal: 3, get: (p) => p.wins || 0 },
  { id: 'win5', name: 'Hoard Warden', desc: 'Win 5 runs.', icon: 'crown', cat: 'progression', goal: 5, get: (p) => p.wins || 0 },
  { id: 'wave8', name: 'Under the Boards', desc: 'Reach wave 8.', icon: 'moon', cat: 'progression', goal: 8, get: (p) => p.bestWave || 0 },
  { id: 'wave10', name: 'Mother of Problems', desc: 'Reach wave 10.', icon: 'skull', cat: 'progression', goal: 10, get: (p) => p.bestWave || 0 },
  { id: 'wave12', name: 'Deep Crawl', desc: 'Reach wave 12.', icon: 'eye', cat: 'progression', goal: 12, get: (p) => p.bestWave || 0 },
  { id: 'wave15', name: 'Bottom of the Jar', desc: 'Reach wave 15.', icon: 'hourglass', cat: 'progression', goal: 15, get: (p) => p.bestWave || 0 },
  { id: 'wave20', name: 'End of the Line', desc: 'Reach wave 20.', icon: 'star', cat: 'progression', goal: 20, get: (p) => p.bestWave || 0 },
  { id: 'endless25', name: 'Endless Appetite', desc: 'Reach wave 25 in Endless mode.', icon: 'moon', cat: 'progression', goal: 25, get: (p) => _rec(p, 'endless') },
  { id: 'molt50', name: 'Shed Happens', desc: 'Break 50 shell layers.', icon: 'shell', cat: 'molt', goal: 50, get: (p) => p.moltBreaks || 0 },
  { id: 'molt100', name: 'Exoskeleton Exit', desc: 'Break 100 shell layers.', icon: 'shell', cat: 'molt', goal: 100, get: (p) => p.moltBreaks || 0 },
  { id: 'kills100', name: 'Pest Control', desc: 'Defeat 100 enemies.', icon: 'bug', cat: 'combat', goal: 100, get: (p) => p.kills || 0 },
  { id: 'kills500', name: 'Exterminator', desc: 'Defeat 500 enemies.', icon: 'bug', cat: 'combat', goal: 500, get: (p) => p.kills || 0 },
  { id: 'kills1000', name: 'Swarmbreaker', desc: 'Defeat 1,000 enemies.', icon: 'fist', cat: 'combat', goal: 1000, get: (p) => p.kills || 0 },
  { id: 'kills2000', name: 'Ecological Disaster', desc: 'Defeat 2,000 enemies.', icon: 'fire', cat: 'combat', goal: 2000, get: (p) => p.kills || 0 },
  { id: 'elite10', name: 'Crown Collector', desc: 'Defeat 10 elites.', icon: 'crown', cat: 'combat', goal: 10, get: (p) => p.eliteKills || 0 },
  { id: 'elite25', name: 'Regicide', desc: 'Defeat 25 elites.', icon: 'skull', cat: 'combat', goal: 25, get: (p) => p.eliteKills || 0 },
  { id: 'boss2', name: 'Two Crowns', desc: 'Defeat 2 bosses.', icon: 'crown', cat: 'combat', goal: 2, get: (p) => p.bossKills || 0 },
  { id: 'boss5', name: 'Boss Bane', desc: 'Defeat 5 bosses.', icon: 'fire', cat: 'combat', goal: 5, get: (p) => p.bossKills || 0 },
  { id: 'crumbs1000', name: 'Crumb Baron', desc: 'Collect 1,000 crumbs in total.', icon: 'crumb', cat: 'economy', goal: 1000, get: (p) => p.crumbs || 0 },
  { id: 'crumbs5000', name: 'Crumb Emperor', desc: 'Collect 5,000 crumbs in total.', icon: 'coin', cat: 'economy', goal: 5000, get: (p) => p.crumbs || 0 },
  { id: 'lvl20', name: 'Level 20', desc: 'Reach level 20 in a run.', icon: 'star', cat: 'progression', goal: 20, get: (p) => _rec(p, 'maxLevel') },
  { id: 'lvl30', name: 'Level 30', desc: 'Reach level 30 in a run.', icon: 'star', cat: 'progression', goal: 30, get: (p) => _rec(p, 'maxLevel') },
  { id: 'dmg5000', name: 'Heavy Hitter', desc: 'Deal 5,000 damage in one run.', icon: 'thorn', cat: 'combat', goal: 5000, get: (p) => _rec(p, 'maxDamage') },
  { id: 'dmg50000', name: 'Cataclysm', desc: 'Deal 50,000 damage in one run.', icon: 'fire', cat: 'combat', goal: 50000, get: (p) => _rec(p, 'maxDamage') },
  { id: 'buys20', name: 'Regular Customer', desc: 'Buy 20 shop offers.', icon: 'coin', cat: 'economy', goal: 20, get: (p) => p.buys || 0 },
  { id: 'reroll50', name: 'One More Roll', desc: 'Reroll the shop 50 times.', icon: 'dice', cat: 'economy', goal: 50, get: (p) => p.rerolls || 0 },
  { id: 'fullLoadout', name: 'Fully Loaded', desc: 'Fill all 6 weapon slots in a run.', icon: 'fist', cat: 'progression', goal: 1, get: (p) => _rec(p, 'fullLoadout') },
  { id: 'legendary', name: 'Legendary Find', desc: 'Own a legendary item.', icon: 'crown', cat: 'economy', goal: 1, get: (p) => _rec(p, 'legendary') },
  { id: 'tier4', name: 'Perfectly Molted', desc: 'Own a tier 4 weapon.', icon: 'shell', cat: 'progression', goal: 1, get: (p) => _rec(p, 'tier4') },
  { id: 'noHitWave', name: 'Untouched', desc: 'Clear a wave from wave 5 onward without taking damage.', icon: 'wing', cat: 'combat', goal: 1, get: (p) => p.noHitWaves || 0 },
  { id: 'danger1', name: 'Dangerous', desc: 'Win a run on Danger I or higher.', icon: 'skull', cat: 'progression', goal: 1, get: (p) => _rec(p, 'danger') },
  { id: 'danger5', name: 'Maximum Danger', desc: 'Win a run on Danger V.', icon: 'fire', cat: 'progression', goal: 5, get: (p) => _rec(p, 'danger') },
  { id: 'daily', name: 'Daily Bug', desc: 'Finish a daily challenge.', icon: 'sun', cat: 'progression', goal: 1, get: (p) => (p.daily && p.daily.completed ? 1 : 0) },
  { id: 'play10', name: 'Ten Shifts', desc: 'Start 10 runs.', icon: 'boot', cat: 'progression', goal: 10, get: (p) => p.runs || 0 },
  { id: 'play50', name: 'Lifer', desc: 'Start 50 runs.', icon: 'hourglass', cat: 'progression', goal: 50, get: (p) => p.runs || 0 },

  { id: 'win_clank', name: 'Reliable', desc: 'Win a run with Clank.', icon: 'shield', cat: 'characters', goal: 1, get: (p) => _winsWith(p, 'clank') },
  { id: 'win_scythe', name: 'Two Blades', desc: 'Win a run with Scythe.', icon: 'thorn', cat: 'characters', goal: 1, get: (p) => _winsWith(p, 'scythe') },
  { id: 'win_zip', name: 'Fast Lane', desc: 'Win a run with Zip.', icon: 'wing', cat: 'characters', goal: 1, get: (p) => _winsWith(p, 'zip') },
  { id: 'win_orb', name: 'Roll With It', desc: 'Win a run with Orb.', icon: 'shell', cat: 'characters', goal: 1, get: (p) => _winsWith(p, 'orb') },
  { id: 'win_lumen', name: 'Moth to Flame', desc: 'Win a run with Lumen.', icon: 'sun', cat: 'characters', goal: 1, get: (p) => _winsWith(p, 'lumen') },
  { id: 'win_sting', name: 'Glass Cannon', desc: 'Win a run with Sting.', icon: 'bolt', cat: 'characters', goal: 1, get: (p) => _winsWith(p, 'sting') },
  { id: 'win_moltra', name: 'Shedding Season', desc: 'Win a run with Moltra.', icon: 'shell', cat: 'characters', goal: 1, get: (p) => _winsWith(p, 'moltra') },
  { id: 'win_husk', name: 'Hard to Hold', desc: 'Win a run with Husk.', icon: 'wing', cat: 'characters', goal: 1, get: (p) => _winsWith(p, 'husk') },
  { id: 'win_glow', name: 'Bright Idea', desc: 'Win a run with Glow.', icon: 'sun', cat: 'characters', goal: 1, get: (p) => _winsWith(p, 'glow') },
  { id: 'win_trundle', name: 'Heavy Roller', desc: 'Win a run with Trundle.', icon: 'crown', cat: 'characters', goal: 1, get: (p) => _winsWith(p, 'trundle') },
  { id: 'win_nib', name: 'Audiited', desc: 'Win a run with Nib.', icon: 'coin', cat: 'characters', goal: 1, get: (p) => _winsWith(p, 'nib') },
  { id: 'win_vex', name: 'Soft Spot', desc: 'Win a run with Vex.', icon: 'needle', cat: 'characters', goal: 1, get: (p) => _winsWith(p, 'vex') },
];

const ACHIEVEMENT_BY_ID = {};
for (const a of ACHIEVEMENTS) ACHIEVEMENT_BY_ID[a.id] = a;

const Achievements = {
  value(a, profile, run) {
    try { return a.get(profile, run) || 0; } catch (e) { return 0; }
  },
  // Returns achievements newly completed on this check.
  check(profile, run) {
    const earned = [];
    for (const a of ACHIEVEMENTS) {
      if (profile.achievements[a.id]) continue;
      if (this.value(a, profile, run) >= a.goal) {
        profile.achievements[a.id] = { at: Date.now() };
        earned.push(a);
      }
    }
    return earned;
  },
  isUnlocked(entry, profile) {
    if (!entry || !entry.unlock) return true;
    return !!(profile && profile.achievements && profile.achievements[entry.unlock]);
  },
};

/* ------------------------------------------------------------------ *
 * TUTORIAL & TIPS
 * ------------------------------------------------------------------ */
const TUTORIAL_STEPS = [
  { id: 'move', at: 0.5, text: 'MOVE with WASD or the arrow keys', sub: 'Diagonals are normalised — no free speed.' },
  { id: 'auto', at: 4.5, text: 'Your weapons fire themselves', sub: 'Stay near bugs and they will handle the aiming.' },
  { id: 'crumbs', at: 9, text: 'Collect CRUMBS', sub: 'They are money AND experience. They pull toward you.' },
  { id: 'shell', at: 14, text: 'Your shell ring absorbs hits', sub: 'A quarter of each impact chips through. When a layer breaks you MOLT.' },
  { id: 'dash', at: 21, text: 'SPACE to dash', sub: 'Brief invulnerability. Use it to escape, not to start fights.' },
  { id: 'soft', at: -1, text: 'SOFT: +25% speed, +20% damage taken', sub: 'A risk window — and the engine of many builds.' },
  { id: 'level', at: -1, text: 'LEVEL UP', sub: 'Each level grants a stat choice after the wave.' },
  { id: 'shop', at: -1, text: 'THE SHOP', sub: 'Spend crumbs. LOCK offers you cannot afford yet. Combine duplicates.' },
];

const TIPS = [
  'Two identical weapons at the same tier can be COMBINED into the next tier.',
  'Locked shop offers follow you into the next shop for free.',
  'Broken shell layers regrow when the Ecdysis meter fills — kills fill it.',
  'SOFT makes you faster. Some items make it lethal.',
  'Standing in a crowd is a choice. Dash is also a choice.',
  'Elites drop a cache with a free item choice at wave end.',
  'Uncollected crumbs are banked and pay double next wave.',
  'Critical hits trigger hit-stop. Big crits feel heavier on purpose.',
  'A bad build feels the pressure around wave 8–12. That is normal.',
  'Six weapons of one class grants a strong set bonus.',
  'The shopkeeper is a woodlouse. He is doing his best.',
  'Rare shop offers can be Epic, Legendary or Mythic relic abilities. You can hold one of each rarity.',
  'Pausing shows your full build. Use it.',
  'Damage numbers are per-hit. The DPS meter is in Settings.',
  'You cannot be trapped by a crowd. Enemies overlap you freely.',
  'Red diamonds are enemy shots. Your shots are never red.',
];

const CREDITS_LINES = [
  'CARAPACE — a skittering survival',
  '',
  'Designed, programmed and drawn in canvas paths.',
  'No sprites. No audio files. No build step.',
  '',
  'Starring',
  'Clank, Scythe, Zip, Orb, Lumen, Sting, Moltra, Husk, Glow, Trundle, Nib and Vex',
  '',
  'Also starring',
  'One (1) woodlouse with a retail licence',
  'The Grub Mother',
  'The Molted King',
  'Several thousand deeply unreasonable insects',
  '',
  'Special thanks to everyone who ever lifted a rock.',
  '',
  'Press B or ESC to go back.',
];

/* Every special mechanic understood by the simulation.
   Kept here so effects are discoverable and data stays declarative. */
const SPECIAL_DOCS = {
  bounce: 'Projectiles bounce off arena walls N times.',
  pierce: 'All projectiles pierce N extra enemies.',
  everyNth: 'Every Nth projectile is large and deals mult× damage.',
  critSplash: 'Crits deal splash damage in a radius.',
  shellBreakHeal: 'Heal N HP when a shell breaks.',
  shellBreakCloud: 'Leave a cloud when a shell breaks.',
  shellRegenOnWave: 'Start each wave with N extra shell pip.',
  softCrit: 'Bonus crit chance while SOFT.',
  thorns: 'Contact attackers take N damage.',
  dashBlast: 'Dash ends in a damaging blast.',
  dashCd: 'Dash cooldown reduction.',
  webOnDash: 'Dash leaves a slowing web.',
  lowHpDamage: 'Bonus damage below 35% HP.',
  poisonHit: 'Hits apply poison.',
  turretAlly: 'A permanent turret follows you.',
  orbitBlade: 'Permanent orbiting plates.',
  revive: 'Survive a lethal hit once per run.',
  splitOnHit: 'Projectiles split into 2 on first hit.',
  cheapShop: 'Shop discount.',
  crumbBonus: 'Extra crumbs.',
  killHeal: 'Heal per kill.',
  aura: 'Damage aura around the player.',
  lootLuck: 'Bonus luck for shop offers only.',
  chainAll: 'All hits chain +1 target.',
  missingShellPower: 'Damage scales with missing shells.',
};
