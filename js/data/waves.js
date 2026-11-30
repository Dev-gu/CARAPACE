/* CARAPACE — wave table, modifiers, difficulty tiers.
   `budget` is enemies spawned per second at wave start and end. Enemies are
   drip-fed so the arena builds pressure instead of dumping a wall of bugs. */
'use strict';

const WAVE_MODS = {
  armored: { id: 'armored', name: 'Hardened', desc: 'Enemies have +20% HP.', hpMul: 1.2, color: '#8fb6c6' },
  swarm: { id: 'swarm', name: 'Swarm Surge', desc: '+25% enemies.', spawnMul: 1.25, color: '#c9a56b' },
  frenzy: { id: 'frenzy', name: 'Frenzy', desc: 'Enemies move 20% faster.', speedMul: 1.2, color: '#ff8a6a' },
  rain: { id: 'rain', name: 'Acid Drip', desc: 'Acid pools fall from the boards.', rain: true, color: '#b6e33a' },
  elite: { id: 'elite', name: 'Bloodline', desc: 'Elite chance +8%.', eliteAdd: 0.08, color: '#c58cff' },
  greed: { id: 'greed', name: 'Crumbfall', desc: '+50% crumbs this wave.', crumbMul: 1.5, color: '#f6c453' },
};

const WAVES = [
  { n: 1, duration: 20, budget: [1.05, 1.35], elite: 0.0, mix: [{ id: 'mite', w: 6 }, { id: 'worker_ant', w: 3 }] },
  { n: 2, duration: 22, budget: [1.15, 1.5], elite: 0.0, mix: [{ id: 'mite', w: 4 }, { id: 'worker_ant', w: 5 }, { id: 'runner_ant', w: 2 }, { id: 'roach', w: 2 }] },
  { n: 3, duration: 24, budget: [1.3, 1.7], elite: 0.0, mix: [{ id: 'worker_ant', w: 4 }, { id: 'runner_ant', w: 3 }, { id: 'roach', w: 3 }, { id: 'click_beetle', w: 1 }, { id: 'weevil', w: 1 }] },
  { n: 4, duration: 26, budget: [1.4, 1.8], elite: 0.0, mix: [{ id: 'mite', w: 4 }, { id: 'roach', w: 3 }, { id: 'worker_ant', w: 3 }, { id: 'click_beetle', w: 1 }] },
  { n: 5, duration: 28, budget: [1.55, 2.0], elite: 0.02, mix: [{ id: 'runner_ant', w: 3 }, { id: 'tick', w: 2 }, { id: 'grub', w: 2 }, { id: 'weevil', w: 1 }, { id: 'click_beetle', w: 2 }] },
  { n: 6, duration: 32, budget: [1.7, 2.2], elite: 0.03, mix: [{ id: 'powder_moth', w: 2 }, { id: 'termite_nest', w: 1 }, { id: 'worker_ant', w: 4 }, { id: 'roach', w: 3 }, { id: 'grub', w: 2 }] },
  { n: 7, duration: 36, budget: [1.9, 2.5], elite: 0.04, mod: 'swarm', mix: [{ id: 'mite', w: 5 }, { id: 'aphid_nurse', w: 1 }, { id: 'pillbug', w: 1 }, { id: 'stinkbug', w: 1 }, { id: 'grub', w: 1 }, { id: 'earwig', w: 2 }] },
  { n: 8, duration: 40, budget: [2.1, 2.7], elite: 0.05, mix: [{ id: 'centipede', w: 3 }, { id: 'slug', w: 2 }, { id: 'aphid_nurse', w: 1 }, { id: 'powder_moth', w: 2 }, { id: 'termite_nest', w: 1 }, { id: 'roach', w: 3 }] },
  { n: 9, duration: 44, budget: [2.2, 2.9], elite: 0.05, mod: 'frenzy', mix: [{ id: 'hornet', w: 1 }, { id: 'silverfish', w: 3 }, { id: 'centipede', w: 2 }, { id: 'pillbug', w: 1 }, { id: 'tick', w: 2 }, { id: 'roach', w: 2 }] },
  { n: 10, duration: 60, budget: [1.9, 2.4], elite: 0.03, boss: 'grub_mother', mix: [{ id: 'grub', w: 3 }, { id: 'maggot', w: 3 }, { id: 'aphid_nurse', w: 1 }, { id: 'roach', w: 3 }] },
  { n: 11, duration: 55, budget: [2.4, 3.1], elite: 0.06, mix: [{ id: 'firefly', w: 2 }, { id: 'silverfish', w: 3 }, { id: 'slug', w: 2 }, { id: 'grub', w: 2 }, { id: 'centipede', w: 2 }, { id: 'pillbug', w: 1 }] },
  { n: 12, duration: 60, budget: [2.5, 3.2], elite: 0.06, mod: 'rain', mix: [{ id: 'wireworm', w: 3 }, { id: 'hornet', w: 1 }, { id: 'powder_moth', w: 2 }, { id: 'pillbug', w: 2 }, { id: 'aphid_nurse', w: 1 }, { id: 'roach', w: 3 }] },
  { n: 13, duration: 64, budget: [2.6, 3.4], elite: 0.07, mix: [{ id: 'dung_beetle', w: 2 }, { id: 'wireworm', w: 2 }, { id: 'firefly', w: 2 }, { id: 'centipede', w: 3 }, { id: 'termite_nest', w: 1 }, { id: 'stinkbug', w: 1 }] },
  { n: 14, duration: 68, budget: [2.55, 3.3], elite: 0.04, mod: 'elite', mix: [{ id: 'assassin_bug', w: 3 }, { id: 'dung_beetle', w: 2 }, { id: 'hornet', w: 2 }, { id: 'slug', w: 2 }, { id: 'grub', w: 2 }, { id: 'silverfish', w: 2 }] },
  { n: 15, duration: 72, budget: [2.8, 3.6], elite: 0.08, mix: [{ id: 'spore_mite', w: 3 }, { id: 'assassin_bug', w: 2 }, { id: 'wireworm', w: 2 }, { id: 'dung_beetle', w: 2 }, { id: 'firefly', w: 1 }, { id: 'aphid_nurse', w: 2 }] },
  { n: 16, duration: 76, budget: [2.9, 3.7], elite: 0.09, mod: 'armored', mix: [{ id: 'dung_beetle', w: 3 }, { id: 'hornet', w: 2 }, { id: 'centipede', w: 3 }, { id: 'spore_mite', w: 2 }, { id: 'powder_moth', w: 2 }, { id: 'pillbug', w: 2 }] },
  { n: 17, duration: 80, budget: [3.0, 3.8], elite: 0.1, mod: 'swarm', mix: [{ id: 'mite', w: 4 }, { id: 'assassin_bug', w: 3 }, { id: 'wireworm', w: 2 }, { id: 'firefly', w: 2 }, { id: 'slug', w: 2 }, { id: 'aphid_nurse', w: 2 }] },
  { n: 18, duration: 84, budget: [3.0, 3.9], elite: 0.11, mod: 'rain', mix: [{ id: 'spore_mite', w: 3 }, { id: 'dung_beetle', w: 3 }, { id: 'hornet', w: 2 }, { id: 'assassin_bug', w: 2 }, { id: 'termite_nest', w: 1 }, { id: 'centipede', w: 3 }] },
  { n: 19, duration: 88, budget: [3.1, 4.0], elite: 0.13, mod: 'elite', mix: [{ id: 'assassin_bug', w: 3 }, { id: 'dung_beetle', w: 3 }, { id: 'wireworm', w: 2 }, { id: 'spore_mite', w: 3 }, { id: 'firefly', w: 2 }, { id: 'pillbug', w: 2 }] },
  { n: 20, duration: 90, budget: [2.7, 3.4], elite: 0.1, boss: 'molted_king', mix: [{ id: 'hornet', w: 2 }, { id: 'dung_beetle', w: 2 }, { id: 'assassin_bug', w: 2 }, { id: 'spore_mite', w: 2 }, { id: 'aphid_nurse', w: 1 }, { id: 'centipede', w: 2 }] },
];

/* Waves past 20: endless mode. Scaling continues and mixes everything. */
function endlessWave(n) {
  const t = n - 20;
  const duration = 90;
  const budget = [3.6 + t * 0.2, 4.8 + t * 0.25];
  const all = ENEMIES.filter((e) => !e.boss && e.firstWave <= 20);
  return {
    n,
    duration,
    budget: [Math.min(8, budget[0]), Math.min(10, budget[1])],
    elite: Math.min(0.3, 0.1 + t * 0.01),
    mod: ['armored', 'swarm', 'frenzy', 'rain', 'elite'][t % 5],
    mix: all.map((e) => ({ id: e.id, w: 1 })).concat([{ id: 'mite', w: 2 }, { id: 'hornet', w: 2 }]),
    endless: true,
  };
}

/* Difficulty tiers. `hp`, `dmg`, `speed` multiply enemy stats; `crumbs` and
   `luck` shift the economy. Danger tiers unlock with total wins. */
const DIFFICULTIES = [
  { id: 'normal', name: 'Normal', tier: 0, hp: 1, dmg: 0.7, speed: 1, crumbs: 1, luck: 0, color: '#8fd08c', unlockWins: 0,
    desc: 'The intended first run. Learn the molt, build the bug, reach wave 20.' },
  { id: 'danger1', name: 'Danger I', tier: 1, hp: 1.12, dmg: 0.82, speed: 1.02, crumbs: 1.05, luck: 1, color: '#c9d36a', unlockWins: 1,
    desc: 'Enemies are tougher. The hoard pays slightly better.' },
  { id: 'danger2', name: 'Danger II', tier: 2, hp: 1.28, dmg: 0.94, speed: 1.04, crumbs: 1.1, luck: 2, color: '#f6c453', unlockWins: 2,
    desc: 'Elites are more common and the swarm is meaner.' },
  { id: 'danger3', name: 'Danger III', tier: 3, hp: 1.48, dmg: 1.06, speed: 1.07, crumbs: 1.16, luck: 3, color: '#ff9a4d', unlockWins: 3,
    desc: 'Bad builds die on wave 6. Good builds sweat.' },
  { id: 'danger4', name: 'Danger IV', tier: 4, hp: 1.7, dmg: 1.2, speed: 1.1, crumbs: 1.22, luck: 4, color: '#ff6b6b', unlockWins: 5,
    desc: 'Every wave is a knife edge.' },
  { id: 'danger5', name: 'Danger V', tier: 5, hp: 2.0, dmg: 1.38, speed: 1.14, crumbs: 1.3, luck: 6, color: '#c58cff', unlockWins: 8,
    desc: 'For bugs who have already won everything else.' },
];

const DIFFICULTY_BY_ID = {};
for (const d of DIFFICULTIES) DIFFICULTY_BY_ID[d.id] = d;

/* Public helpers used by the director. */
const Waves = {
  get(n) {
    if (n <= WAVES.length) return WAVES[n - 1];
    return endlessWave(n);
  },
  mod(n) {
    const w = this.get(n);
    return w.mod ? WAVE_MODS[w.mod] : null;
  },
  isBoss(n) {
    return !!this.get(n).boss;
  },
  duration(n) {
    return this.get(n).duration;
  },
};
