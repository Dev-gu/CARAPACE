/* CARAPACE — entity factories.
   Factories run once when a pool is built; every field an entity can use is
   defined up front so the engine never changes object shape mid-run. */
'use strict';

const EntityFactory = {
  player() {
    return {
      x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, r: 26,
      hp: 60, maxHp: 60, shells: [3], shellMax: 1, pips: 3,
      soft: 0, invuln: 0, hurtTimer: 0, flash: 0,
      dashCd: 0, dashCdMax: 2.4, dashing: 0, dashDx: 0, dashDy: 0, dashTrail: 0,
      aim: 0, faceX: 0, faceY: 1, lean: 0, squash: 0, walkPhase: 0,
      blink: 0, blinkTimer: 2, moving: 0, dustTimer: 0,
      alive: true, dead: false, reviveUsed: false, spiky: 0,
      orbitAngle: 0, shieldGui: 0,
    };
  },

  enemy() {
    return {
      alive: false, uid: 0, x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0,
      r: 14, hp: 10, maxHp: 10, speed: 100, dmg: 5, baseDmg: 5,
      type: '', data: null, behavior: 'chaser', shape: 'mite', color: '#fff', accent: '#000',
      flash: 0, wobble: 0, wobbleSpeed: 6, phase: 0, scale: 1,
      state: 'idle', timer: 0, cd: 0, touchCd: 0, touchHit: 0,
      elite: false, eliteMod: null, boss: false, bossPhase: 0,
      slowPct: 0, slowTime: 0, poison: 0, poisonDps: 0, burn: 0, burnDps: 0,
      chargeDx: 0, chargeDy: 0, chargeSpeed: 0, chargeDur: 0,
      fuse: 0, fuseMax: 1, explodes: false, explodeRadius: 0,
      spawnId: null, spawnCount: 0, spawnCd: 0, spawnRadius: 0,
      healCd: 0, healAmount: 0, healRadius: 0,
      burrowState: 0, burrowX: 0, burrowY: 0,
      aim: 0, shootCd: 0, orbitPhase: 0,
      crumbs: 2, value: 2, targetX: 0, targetY: 0,
      invuln: 0, hitStop: 0, phaseAnim: 0, attended: false,
      squash: 0, blinkTimer: 0, blink: 0, deadTimer: 0,
      bossName: '', attack: '', attackIndex: 0, telegraph: 0,
      hitOnce: 0,
    };
  },

  projectile() {
    return {
      alive: false, x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, r: 6,
      life: 1, maxLife: 1, dmg: 1, pierce: 0, bounce: 0, homing: 0,
      boomerang: 0, angle: 0, spin: 0, owner: 1, color: '#fff', size: 3,
      kind: 'shot', glow: false, trail: 0, trailTimer: 0,
      slowPct: 0, slowTime: 0, poison: 0, burn: 0, explode: 0, cloud: null,
      splitInto: 0, chain: 0, critChance: 0, critMul: 2, knock: 0,
      hitIds: [], hitCount: 0, shape: 0, huge: false, shakeOnHit: 0,
      gravity: 0, z: 0, fromWeapon: '', damageType: '',
      bounced: 0, splitUsed: false, chainUsed: false, lob: 0,
      targetX: 0, targetY: 0, returning: 0, accel: 0, maxSpeed: 0,
    };
  },

  particle() {
    return {
      alive: false, x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0,
      life: 0.5, maxLife: 0.5, size: 3, color: '#fff', type: 'circle',
      rot: 0, spin: 0, drag: 0.9, grav: 0, alpha: 1, glow: false, idx: 0,
    };
  },

  pickup() {
    return {
      alive: false, x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0,
      type: 'crumb', value: 1, magnet: 1, age: 0, seed: 0,
      collected: false, bob: 0, forced: false, cluster: 0,
    };
  },

  damageText() {
    return {
      alive: false, x: 0, y: 0, px: 0, py: 0, vy: 0, life: 0.8, maxLife: 0.8,
      text: '', color: '#fff', size: 24, crit: false, scale: 0, target: 0,
      targetUid: 0, merge: 0, offsetX: 0,
    };
  },

  decal() {
    return { alive: false, x: 0, y: 0, r: 14, color: '#000', life: 8, maxLife: 8, seed: 0, alpha: 0.3, shape: 0 };
  },

  cloud() {
    return {
      alive: false, x: 0, y: 0, r: 80, life: 3, maxLife: 3, dps: 10,
      hostile: false, slowPct: 0, poison: 0, tick: 0, color: '#b6e33a',
      seed: 0, kind: 'acid', pulse: 0, owner: 1,
    };
  },

  turret() {
    return {
      alive: false, x: 0, y: 0, px: 0, py: 0, life: 12, maxLife: 12,
      fireCd: 0, cd: 0.5, dmg: 5, range: 400, angle: 0, color: '#c9a56b',
      flash: 0, seed: 0, size: 1, fromWeapon: '', critChance: 0, critMul: 2,
    };
  },

  orb() {
    return {
      alive: false, angle: 0, radius: 120, speed: 2.4, dmg: 10, size: 14,
      owner: 1, life: 999, hitCd: 0, color: '#e0a06b', spin: 0, idx: 0,
      x: 0, y: 0, px: 0, py: 0, fromWeapon: '',
    };
  },

  mine() {
    return {
      alive: false, x: 0, y: 0, px: 0, py: 0, r: 12, life: 14, maxLife: 14,
      trigger: 50, explode: 100, dmg: 10, slowPct: 0, slowTime: 0,
      armed: 0, pulse: 0, color: '#ff8a6a', trait: 'bomb', owner: 1,
    };
  },

  marker() {
    return { alive: false, x: 0, y: 0, life: 1, maxLife: 1, enemyType: '', elite: false, seed: 0, r: 30 };
  },

  fx() {
    return {
      alive: false, type: 'swing', x: 0, y: 0, px: 0, py: 0, angle: 0, arc: 1,
      radius: 100, x2: 0, y2: 0, life: 0.2, maxLife: 0.2, color: '#fff',
      damage: 0, hitsLeft: 0, tickTimer: 0, tickRate: 0.12, owner: 1,
      width: 4, seed: 0, active: false, knock: 0, critChance: 0, critMul: 2,
    };
  },
};
