/* CARAPACE — the swarm.
   Behaviours: chaser, swarmer, charger, shooter, splitter, exploder, spawner,
   healer, tank, burrower, erratic, boss. Each archetype is themed, but the
   underlying rules are shared so tuning stays sane. */
'use strict';

const ENEMIES = [
  { id: 'mite', name: 'Mite', hp: 7, speed: 150, dmg: 3, r: 10, crumbs: [1, 1], behavior: 'swarmer', firstWave: 1,
    color: '#c9d3da', accent: '#8fb6c6', shape: 'mite', desc: 'A speck with legs and a plan. The plan is you.' },
  { id: 'worker_ant', name: 'Worker Ant', hp: 15, speed: 98, dmg: 5, r: 16, crumbs: [1, 2], behavior: 'chaser', firstWave: 1,
    color: '#8a5a3c', accent: '#d9a06a', shape: 'ant', desc: 'Underpaid, overworked, extremely bitey.' },
  { id: 'runner_ant', name: 'Runner Ant', hp: 11, speed: 168, dmg: 4, r: 14, crumbs: [1, 2], behavior: 'chaser', firstWave: 2,
    color: '#b06a44', accent: '#ffcf9a', shape: 'ant', desc: 'Skips leg day by doing legs day, forever.' },
  { id: 'roach', name: 'Roach', hp: 32, speed: 124, dmg: 7, r: 20, crumbs: [2, 3], behavior: 'chaser', firstWave: 2,
    color: '#5e4a3a', accent: '#c9a56b', shape: 'roach', desc: 'Was here before the porch. Will be here after.' },
  { id: 'click_beetle', name: 'Click Beetle', hp: 38, speed: 88, dmg: 9, r: 22, crumbs: [2, 4], behavior: 'charger', firstWave: 3,
    color: '#6b5a4a', accent: '#ffd76a', shape: 'beetle', charge: { telegraph: 0.65, speed: 620, dur: 0.42 }, desc: 'Clicks once. Regrets nothing.' },
  { id: 'weevil', name: 'Weevil', hp: 24, speed: 74, dmg: 4, r: 17, crumbs: [2, 3], behavior: 'shooter', firstWave: 3,
    color: '#7a6b4a', accent: '#c9d3da', shape: 'weevil', shoot: { cd: 2.9, pattern: 'single', speed: 230, dmg: 5, range: 600, keep: 300 },
    desc: 'Snout first. Questions later.' },
  { id: 'stinkbug', name: 'Stinkbug', hp: 30, speed: 66, dmg: 5, r: 20, crumbs: [2, 4], behavior: 'shooter', firstWave: 4,
    color: '#6f7a4a', accent: '#b6e33a', shape: 'stinkbug', shoot: { cd: 3.3, pattern: 'spread', count: 2, spread: 0.45, speed: 210, dmg: 5, range: 620, keep: 340 },
    desc: 'A walking warning label. The label is accurate.' },
  { id: 'earwig', name: 'Earwig', hp: 28, speed: 112, dmg: 8, r: 18, crumbs: [2, 3], behavior: 'charger', firstWave: 4,
    color: '#8a6a4a', accent: '#ff8a6a', shape: 'earwig', charge: { telegraph: 0.55, speed: 720, dur: 0.38 }, desc: 'Its name is a threat and a promise.' },
  { id: 'tick', name: 'Tick', hp: 26, speed: 104, dmg: 8, r: 15, crumbs: [2, 4], behavior: 'burrower', firstWave: 5,
    color: '#6b4a4a', accent: '#ff4d5e', shape: 'tick', burrow: { vanish: 1.0, warn: 0.9 }, desc: 'Digs. Waits. Attaches.' },
  { id: 'grub', name: 'Grub', hp: 48, speed: 70, dmg: 6, r: 24, crumbs: [3, 5], behavior: 'splitter', firstWave: 5,
    color: '#e0d6b0', accent: '#c9a56b', shape: 'grub', split: { id: 'maggot', count: 2 }, desc: 'A problem that becomes two more problems.' },
  { id: 'maggot', name: 'Maggot', hp: 9, speed: 138, dmg: 3, r: 11, crumbs: [1, 1], behavior: 'swarmer', firstWave: 99,
    color: '#f0e6c0', accent: '#d8c9a8', shape: 'maggot', desc: 'Fresh from the grub. Still damp. Sorry.' },
  { id: 'powder_moth', name: 'Powder Moth', hp: 20, speed: 118, dmg: 16, r: 18, crumbs: [2, 4], behavior: 'exploder', firstWave: 6,
    color: '#d8c9e0', accent: '#ff8a6a', shape: 'moth', fuse: 1.05, desc: 'Very fluffy. Very flammable. Very sorry.' },
  { id: 'termite_nest', name: 'Termite Nest', hp: 80, speed: 0, dmg: 0, r: 27, crumbs: [4, 6], behavior: 'spawner', firstWave: 6,
    color: '#a88a5a', accent: '#6b5a3a', shape: 'nest', spawn: { id: 'mite', count: 1, cd: 4.2, radius: 44 },
    desc: 'It is not a building. It is a landlord.' },
  { id: 'aphid_nurse', name: 'Aphid Nurse', hp: 34, speed: 82, dmg: 3, r: 18, crumbs: [3, 4], behavior: 'healer', firstWave: 7,
    color: '#a9c96b', accent: '#dce6b8', shape: 'aphid', heal: { amount: 12, cd: 3.4, radius: 170 },
    desc: 'Keeps the swarm alive out of professional pride.' },
  { id: 'pillbug', name: 'Pillbug', hp: 130, speed: 54, dmg: 10, r: 28, crumbs: [3, 6], behavior: 'tank', firstWave: 7,
    color: '#7c8fa8', accent: '#d7dfe5', shape: 'pillbug', desc: 'Rolls into a ball. Takes that personally.' },
  { id: 'centipede', name: 'Centipede', hp: 58, speed: 138, dmg: 9, r: 22, crumbs: [3, 5], behavior: 'chaser', firstWave: 8,
    color: '#b06a44', accent: '#ffd76a', shape: 'centipede', desc: 'All those legs, one shared decision.' },
  { id: 'slug', name: 'Slug', hp: 100, speed: 42, dmg: 12, r: 26, crumbs: [3, 5], behavior: 'tank', firstWave: 8,
    color: '#8a7a5a', accent: '#c9c0a8', shape: 'slug', slowAura: { radius: 100, pct: 0.25 }, desc: 'Leaves a trail of regret. Yours.' },
  { id: 'hornet', name: 'Hornet', hp: 52, speed: 126, dmg: 8, r: 20, crumbs: [3, 6], behavior: 'shooter', firstWave: 9,
    color: '#f0c419', accent: '#221d2e', shape: 'hornet', shoot: { cd: 3.8, pattern: 'ring', count: 4, speed: 185, dmg: 6, range: 660, keep: 380 },
    desc: 'The swarm has air support.' },
  { id: 'silverfish', name: 'Silverfish', hp: 28, speed: 178, dmg: 6, r: 15, crumbs: [2, 4], behavior: 'erratic', firstWave: 9,
    color: '#b9c7d4', accent: '#7fe0c0', shape: 'silverfish', desc: 'Moves like a rumour in a small town.' },
  { id: 'firefly', name: 'Firefly', hp: 26, speed: 108, dmg: 5, r: 15, crumbs: [2, 4], behavior: 'shooter', firstWave: 11,
    color: '#d6e36a', accent: '#ffd76a', shape: 'firefly', glow: true,
    shoot: { cd: 3.1, pattern: 'aimedSpread', count: 2, spread: 0.24, speed: 210, dmg: 5, range: 640, keep: 300, orbit: 1 },
    desc: 'Beautiful. Deliberately so.' },
  { id: 'wireworm', name: 'Wireworm', hp: 46, speed: 90, dmg: 11, r: 19, crumbs: [3, 5], behavior: 'burrower', firstWave: 12,
    color: '#c9a56b', accent: '#8a5a3c', shape: 'wireworm', burrow: { vanish: 0.9, warn: 0.75 }, desc: 'Thin, tough, and absolutely everywhere.' },
  { id: 'dung_beetle', name: 'Dung Beetle', hp: 160, speed: 62, dmg: 12, r: 30, crumbs: [4, 7], behavior: 'tank', firstWave: 13,
    color: '#5c6b4a', accent: '#c9a56b', shape: 'dung', desc: 'Pushes a ball of rubble. Pushes you too.' },
  { id: 'assassin_bug', name: 'Assassin Bug', hp: 44, speed: 140, dmg: 15, r: 17, crumbs: [4, 6], behavior: 'charger', firstWave: 14,
    color: '#c0563f', accent: '#ffd76a', shape: 'assassin', charge: { telegraph: 0.45, speed: 820, dur: 0.34 }, desc: 'Has been hired by someone. Does not say who.' },
  { id: 'spore_mite', name: 'Spore Mite', hp: 16, speed: 148, dmg: 12, r: 12, crumbs: [2, 3], behavior: 'exploder', firstWave: 15,
    color: '#a9c96b', accent: '#b6e33a', shape: 'mite', glow: true, fuse: 0.85, explodeRadius: 74, desc: 'A tiny, floating bad decision.' },

  /* ------------------------------- BOSSES ------------------------------- */
  {
    id: 'grub_mother', name: 'The Grub Mother', hp: 760, speed: 58, dmg: 17, r: 58, crumbs: [40, 50],
    behavior: 'boss', firstWave: 10, boss: true, bossHpMul: 3.0, color: '#e6dcbc', accent: '#c9a56b', shape: 'grub',
    desc: 'She has been eating the hoard for a decade. The hoard has been losing.',
    attacks: ['ring', 'summon', 'slam', 'spit'],
    phases: [1, 0.66, 0.33],
  },
  {
    id: 'molted_king', name: 'The Molted King', hp: 1200, speed: 74, dmg: 22, r: 62, crumbs: [80, 100],
    behavior: 'boss', firstWave: 20, boss: true, bossHpMul: 3.8, color: '#b8613b', accent: '#ffd76a', shape: 'beetle',
    desc: 'He shed his old shell and his old mercy. One of them is still in the arena.',
    attacks: ['charge', 'ring', 'hazard', 'summon', 'shockwave'],
    phases: [1, 0.66, 0.33],
  },
];

const ENEMY_BY_ID = {};
for (const e of ENEMIES) {
  e.firstWave = e.firstWave || 1;
  e.crumbs = e.crumbs || [1, 2];
  e.color = e.color || '#b06a44';
  e.accent = e.accent || '#ffd76a';
  ENEMY_BY_ID[e.id] = e;
}

/* Elite modifiers: one is chosen at random for each elite. */
const ELITE_MODS = [
  { id: 'fast', name: 'Frenzied', color: '#ff8a6a', speed: 1.5, hp: 1.0, desc: 'Moves 50% faster.' },
  { id: 'shielded', name: 'Plated', color: '#8fb6c6', speed: 1.0, hp: 1.6, desc: '60% more HP.' },
  { id: 'splitting', name: 'Fecund', color: '#a9c96b', speed: 1.0, hp: 1.1, desc: 'Splits into mites on death.' },
  { id: 'vampiric', name: 'Leeching', color: '#ff4d5e', speed: 1.1, hp: 1.2, desc: 'Steals HP from nearby bugs.' },
];
