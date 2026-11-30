/* CARAPACE — persistence.
   All localStorage access is defensive: private mode, disabled storage and
   corrupt JSON must never break a run. Saves are versioned and merged onto
   defaults so old saves keep working. */
'use strict';

const SAVE_VERSION = 3;
const KEY_PROFILE = 'carapace.profile.v3';
const KEY_SETTINGS = 'carapace.settings.v3';
const KEY_RUN = 'carapace.run.v3';

function defaultSettings() {
  return {
    master: 0.8,
    music: 0.5,
    sfx: 0.75,
    shake: true,
    shakeIntensity: 1,
    dmgNumbers: true,
    reduceFx: false,
    manualAim: false,
    dpsMeter: false,
    uiScale: 1,
    colorblind: false,
    gameSpeed: 1,
    pauseOnBlur: true,
    fullscreen: false,
    keys: {
      up: ['KeyW', 'ArrowUp'],
      down: ['KeyS', 'ArrowDown'],
      left: ['KeyA', 'ArrowLeft'],
      right: ['KeyD', 'ArrowRight'],
      dash: ['Space'],
      pause: ['Escape', 'KeyP'],
      confirm: ['Enter', 'NumpadEnter'],
      back: ['Escape', 'Backspace'],
    },
  };
}

function defaultProfile() {
  return {
    version: SAVE_VERSION,
    runs: 0,
    wins: 0,
    deaths: 0,
    kills: 0,
    eliteKills: 0,
    bossKills: 0,
    crumbs: 0,
    playTime: 0,
    bestWave: 0,
    bestTime: 0,
    tutorialSeen: false,
    daily: { date: '', bestWave: 0, attempts: 0 },
    achievements: {},          // id -> { at, progress }
    discovered: { weapons: {}, items: {}, abilities: {}, enemies: {}, chars: {} },
    charBest: {},              // charId -> best wave (normal)
    charWins: {},              // charId -> { normal: n, danger1: n, ... }
    favWeapon: {},             // weaponId -> damage dealt
    difficultyUnlocked: 1,
    musicMode: 'menu',
    moltBreaks: 0,
    buys: 0,
    rerolls: 0,
    noHitWaves: 0,
    records: { maxDamage: 0, maxLevel: 0, maxKills: 0, maxCrumbs: 0, tier4: 0, legendary: 0, fullLoadout: 0 },
  };
}

const Save = {
  available: true,
  profile: defaultProfile(),
  settings: defaultSettings(),
  notice: '',

  init() {
    let ok = true;
    try {
      const t = '__carapace_probe__';
      localStorage.setItem(t, '1');
      localStorage.removeItem(t);
    } catch (e) {
      ok = false;
    }
    this.available = ok;
    if (!ok) {
      this.notice = 'Storage is blocked — progress will not be saved this session.';
      return;
    }

    this.profile = this._merge(defaultProfile(), this._read(KEY_PROFILE));
    this.settings = this._merge(defaultSettings(), this._read(KEY_SETTINGS));
    // Sanitise settings that could break rendering.
    const s = this.settings;
    s.master = U.clamp(+s.master || 0, 0, 1);
    s.music = U.clamp(+s.music || 0, 0, 1);
    s.sfx = U.clamp(+s.sfx || 0, 0, 1);
    s.shakeIntensity = U.clamp(+s.shakeIntensity || 1, 0.2, 2);
    s.uiScale = U.clamp(+s.uiScale || 1, 0.8, 1.3);
    s.gameSpeed = s.gameSpeed === 0.75 ? 0.75 : 1;
    for (const k of Object.keys(s.keys)) {
      if (!Array.isArray(s.keys[k]) || !s.keys[k].length) s.keys[k] = defaultSettings().keys[k];
    }
    // The fallback above already restores a default if an action has no keys.
    // Respect a deliberate Back binding instead of silently forcing Escape in.
    if (!s.keys.confirm.length) s.keys.confirm.push('Enter');

    // Ensure nested profile shapes exist even after partial writes.
    const p = this.profile;
    if (typeof p.discovered !== 'object' || !p.discovered) p.discovered = defaultProfile().discovered;
    for (const k of ['weapons', 'items', 'abilities', 'enemies', 'chars']) {
      if (typeof p.discovered[k] !== 'object' || !p.discovered[k]) p.discovered[k] = {};
    }
    if (typeof p.achievements !== 'object' || !p.achievements) p.achievements = {};
    if (typeof p.charBest !== 'object' || !p.charBest) p.charBest = {};
    if (typeof p.charWins !== 'object' || !p.charWins) p.charWins = {};
    if (typeof p.favWeapon !== 'object' || !p.favWeapon) p.favWeapon = {};
    if (typeof p.daily !== 'object' || !p.daily) p.daily = defaultProfile().daily;
    if (typeof p.records !== 'object' || !p.records) p.records = defaultProfile().records;
    for (const k of ['moltBreaks', 'buys', 'rerolls', 'noHitWaves']) {
      if (typeof p[k] !== 'number') p[k] = 0;
    }
  },

  _read(key) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (e) {
      console.warn('Save: could not read', key, e);
      return null;
    }
  },

  // Recursive merge: saved values win, but defaults fill every missing key.
  _merge(base, over) {
    if (!over) return base;
    for (const k of Object.keys(over)) {
      const v = over[k];
      if (v === null || v === undefined) continue;
      if (Array.isArray(v)) base[k] = v.slice();
      else if (typeof v === 'object' && typeof base[k] === 'object' && base[k] !== null && !Array.isArray(base[k])) {
        base[k] = this._merge(base[k], v);
      } else if (typeof v === typeof base[k] || base[k] === undefined) {
        base[k] = v;
      }
    }
    return base;
  },

  write(key, value) {
    if (!this.available) return false;
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      this.available = false;
      this.notice = 'Storage is full or blocked — progress will not be saved.';
      return false;
    }
  },

  saveProfile() {
    this.profile.version = SAVE_VERSION;
    return this.write(KEY_PROFILE, this.profile);
  },

  saveSettings() {
    return this.write(KEY_SETTINGS, this.settings);
  },

  // Snapshot a run at a safe point (shop). The world is not serialised: we
  // store the run recipe and rebuild it deterministically on load.
  saveRun(run) {
    if (!run || run.over) return false;
    const snap = run.snapshot();
    return this.write(KEY_RUN, snap);
  },

  loadRun() {
    const snap = this._read(KEY_RUN);
    if (!snap || !Array.isArray(snap.weapons) || !CHARACTER_BY_ID[snap.charId]) return null;
    if (typeof snap.wave !== 'number' || snap.wave < 1) return null;
    return snap;
  },

  clearRun() {
    if (!this.available) return;
    try { localStorage.removeItem(KEY_RUN); } catch (e) { /* ignore */ }
  },

  resetProgress() {
    this.profile = defaultProfile();
    this.settings = defaultSettings();
    this.saveProfile();
    this.saveSettings();
    this.clearRun();
  },

  discover(kind, id) {
    const bucket = this.profile.discovered[kind];
    if (!bucket) return false;
    if (bucket[id]) return false;
    bucket[id] = 1;
    return true;
  },
};

/* Gameplay settings that affect the whole app, kept in one place. */
const Config = {
  W: 1920,
  H: 1080,
  ARENA_W: 2560,
  ARENA_H: 1600,
  STEP: 1 / 60,
  MAX_STEPS: 5,
};
