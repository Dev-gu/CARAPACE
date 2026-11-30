/* CARAPACE — core utilities.
   Everything here is dependency-free and works under file://. */
'use strict';

const U = {
  TAU: Math.PI * 2,

  clamp(v, a, b) { return v < a ? a : v > b ? b : v; },
  lerp(a, b, t) { return a + (b - a) * t; },
  // Frame-rate independent exponential smoothing.
  damp(a, b, rate, dt) { return b + (a - b) * Math.exp(-rate * dt); },
  invLerp(a, b, v) { return b === a ? 0 : (v - a) / (b - a); },
  sign(v) { return v < 0 ? -1 : v > 0 ? 1 : 0; },

  dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; },
  dist(ax, ay, bx, by) { return Math.sqrt(U.dist2(ax, ay, bx, by)); },
  len(x, y) { return Math.sqrt(x * x + y * y); },
  angle(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); },

  // Shortest signed difference between two angles.
  angleDiff(a, b) {
    let d = (b - a) % U.TAU;
    if (d > Math.PI) d -= U.TAU;
    if (d < -Math.PI) d += U.TAU;
    return d;
  },
  rotToward(a, b, maxStep) {
    const d = U.angleDiff(a, b);
    if (Math.abs(d) <= maxStep) return b;
    return a + Math.sign(d) * maxStep;
  },

  // Moves `v` toward `target` by at most `step`.
  approach(v, target, step) {
    if (v < target) return Math.min(v + step, target);
    return Math.max(v - step, target);
  },

  easeOutCubic(t) { const u = 1 - t; return 1 - u * u * u; },
  easeInCubic(t) { return t * t * t; },
  easeOutQuint(t) { return 1 - Math.pow(1 - t, 5); },
  easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
  easeOutBack(t) { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  easeOutElastic(t) {
    const c4 = (2 * Math.PI) / 3;
    return t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
  },

  // Rounded polygons share one cheap implementation.
  polygonPoints(sides, radius, rotation) {
    const pts = [];
    for (let i = 0; i < sides; i++) {
      const a = rotation + (i / sides) * U.TAU;
      pts.push([Math.cos(a) * radius, Math.sin(a) * radius]);
    }
    return pts;
  },

  commas(n) {
    n = Math.round(n);
    return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  },
  pct(v) { return Math.round(v * 100) + '%'; },
  time(sec) {
    sec = Math.max(0, Math.floor(sec));
    const m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  },

  hexToRgb(hex) {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h[0] + h[0] + h[1] + h[1] + h[2] + h[2] : h, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  },
  rgba(hex, a) {
    const c = U.hexToRgb(hex);
    return 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',' + a + ')';
  },
  shade(hex, amt) {
    const c = U.hexToRgb(hex);
    const f = (v) => U.clamp(Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt)), 0, 255);
    return 'rgb(' + f(c.r) + ',' + f(c.g) + ',' + f(c.b) + ')';
  },
  mix(hexA, hexB, t) {
    const a = U.hexToRgb(hexA), b = U.hexToRgb(hexB);
    const f = (x, y) => Math.round(x + (y - x) * t);
    return 'rgb(' + f(a.r, b.r) + ',' + f(a.g, b.g) + ',' + f(a.b, b.b) + ')';
  },
};

/* mulberry32 — small, fast, deterministic, good enough for games. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* A named random stream. Keeping separate streams means cosmetic rolls can
   never shift gameplay results. */
class RNG {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.next = mulberry32(this.seed);
  }
  range(a, b) { return a + this.next() * (b - a); }
  int(a, b) { return Math.floor(a + this.next() * (b - a + 1)); }
  chance(p) { return this.next() < p; }
  sign() { return this.next() < 0.5 ? -1 : 1; }
  angle() { return this.next() * U.TAU; }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  // Weighted pick: entries need a numeric `.w`.
  weighted(entries) {
    let total = 0;
    for (let i = 0; i < entries.length; i++) total += entries[i].w;
    if (total <= 0) return entries.length ? entries[0] : null;
    let r = this.next() * total;
    for (let i = 0; i < entries.length; i++) {
      r -= entries[i].w;
      if (r <= 0) return entries[i];
    }
    return entries[entries.length - 1];
  }
}

/* Hash a string into a 32-bit seed (for daily runs and custom seeds). */
function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/* Tiny event bus used for achievements and audio triggers. */
const Events = {
  listeners: {},
  on(name, fn) { (this.listeners[name] || (this.listeners[name] = [])).push(fn); },
  emit(name, payload) {
    const l = this.listeners[name];
    if (!l) return;
    for (let i = 0; i < l.length; i++) l[i](payload);
  },
};

/* Global palette — the single source of colour truth.
   Kept small on purpose so the screen stays cohesive. */
const PAL = {
  ink: '#141220',
  ink2: '#221d2e',
  night0: '#1d2a28',
  night1: '#25332f',
  night2: '#2e3f38',
  board: '#3b4d42',
  boardDk: '#2c3a31',
  moss: '#5c7a52',
  mossLt: '#7fa06a',
  cream: '#f4ecd8',
  creamDim: '#c9c0a8',
  crumb: '#f6c453',
  crumbDk: '#b07f27',
  hero: '#f0873f',
  heroLt: '#ffb877',
  danger: '#ff4d5e',
  dangerDk: '#9e2038',
  dew: '#7fe0c0',
  acid: '#b6e33a',
  violet: '#a97bd6',
  gold: '#ffd76a',
  white: '#fffaf0',
  steel: '#9aa7b0',
};

const RARITY = {
  common:    { name: 'Common',    color: '#a9b3ab', w: 60, mul: 1.0,  glow: 0.0 },
  uncommon:  { name: 'Uncommon',  color: '#6fd08c', w: 26, mul: 1.25, glow: 0.12 },
  rare:      { name: 'Rare',      color: '#6aa9ff', w: 11, mul: 1.6,  glow: 0.22 },
  epic:      { name: 'Epic',      color: '#b98cff', w: 0,  mul: 1.4,  glow: 0.55 },
  legendary: { name: 'Legendary', color: '#ffd76a', w: 3,  mul: 2.2,  glow: 0.4 },
  mythic:    { name: 'Mythic',    color: '#ff5cb8', w: 0,  mul: 3.2,  glow: 0.7 },
};

const TIER_MUL = [1, 1.6, 2.4, 3.6];
const TIER_COLOR = ['#a9b3ab', '#6aa9ff', '#c58cff', '#ff8a6a'];
