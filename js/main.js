/* CARAPACE — bootstrap, game state machine, fixed-step loop, run lifecycle,
   persistence hand-off, debug overlay and the headless balance simulator. */
'use strict';

const Game = {
  mode: 'title',
  world: null,
  run: null,
  acc: 0,
  last: 0,
  menuTime: 0,
  fps: 60,
  frameMs: 0,
  stepMs: 0,
  drawMs: 0,
  runTime: 0,
  runStart: 0,
  debug: false,
  levelChoices: null,
  levelRerolls: 0,
  levelRng: null,
  cacheChoices: null,
  shopStatsOpen: false,
  shopItemScroll: 0,
  confirmAbandon: false,
  confirmReset: false,
  settingsReturn: 'title',
  newUnlocks: [],
  toasts: [],
  notifications: 0,
  savedRun: null,
  simRunning: false,
  simResults: null,
  botControl: false,
  paused: false,
  waveMerged: false,

  selectedChar: 'clank',
  selectedWeapon: 'thorn_lance',
  difficulty: 'normal',
  seedText: '',
  seedEditing: false,
  codexTab: 'chars',
  codexScroll: 0,
  saveNoticeTimer: 0,

  /* ------------------------------------------------------------------ *
   * BOOT
   * ------------------------------------------------------------------ */
  init() {
    Save.init();
    this.selectedChar = CHARACTERS.find((c) => !c.unlock) ? 'clank' : CHARACTERS[0].id;
    this.selectedWeapon = CHARACTER_BY_ID[this.selectedChar].startWeapons[0];
    this.savedRun = Save.loadRun();
    Gfx.init(document.getElementById('game'));
    Input.init(Gfx.canvas);

    // Audio can only start after a gesture.
    const kick = () => {
      Audio.resume();
      Audio.setMode(this.mode === 'play' ? (this.world && this.world.boss ? 'boss' : 'wave') : 'menu');
      window.removeEventListener('pointerdown', kick);
      window.removeEventListener('keydown', kick);
      window.removeEventListener('touchstart', kick);
    };
    window.addEventListener('pointerdown', kick);
    window.addEventListener('keydown', kick);
    window.addEventListener('touchstart', kick);

    window.addEventListener('blur', () => {
      Input.clear();
      if (this.mode === 'play' && Save.settings.pauseOnBlur) this.pause();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        Input.clear();
        if (this.mode === 'play' && Save.settings.pauseOnBlur) this.pause();
      }
    });

    document.getElementById('boot').classList.add('gone');
    setTimeout(() => {
      const b = document.getElementById('boot');
      if (b) b.style.display = 'none';
    }, 500);

    this.last = performance.now();
    requestAnimationFrame((t) => this.loop(t));

    // URL flags: ?sim=N runs the balance bot; ?debug=1 opens the overlay.
    const params = new URLSearchParams(location.search);
    if (params.get('debug') === '1') this.debug = true;
    const simN = parseInt(params.get('sim') || '0', 10);
    if (simN > 0) {
      setTimeout(() => this.runSim(simN), 400);
    }
  },

  /* ------------------------------------------------------------------ *
   * LOOP
   * ------------------------------------------------------------------ */
  loop(ts) {
    const raw = Math.min(0.05, Math.max(0, (ts - this.last) / 1000));
    this.last = ts;
    const t0 = performance.now();
    this.fps = U.damp(this.fps, 1 / Math.max(0.0001, raw), 4, raw);
    this.menuTime += raw;
    this.frameMs = U.damp(this.frameMs, raw * 1000, 8, raw);

    UI.begin(raw);
    this.update(raw);
    this.draw(raw);
    UI.end();
    Input.endFrame();
    this.drawMs = performance.now() - t0;

    requestAnimationFrame((t) => this.loop(t));
  },

  update(dt) {
    if (Input.pressedCodes.has('F3')) this.debug = !this.debug;
    Audio.tick();

    if (this.mode === 'play') {
      if (Input.pressed('pause')) { this.pause(); return; }
      if (!this.world || !this.run) return;
      this.runTime += dt;
      const speed = Save.settings.gameSpeed === 0.75 ? 0.75 : 1;
      this.acc += dt * speed;
      let steps = 0;
      const t0 = performance.now();
      while (this.acc >= Config.STEP && steps < Config.MAX_STEPS) {
        this.world.update(Config.STEP);
        this.acc -= Config.STEP;
        steps++;
        if (this.mode !== 'play') break;
      }
      if (steps >= Config.MAX_STEPS) this.acc = Math.min(this.acc, Config.STEP * 2);
      this.stepMs = U.damp(this.stepMs, (performance.now() - t0), 6, dt);
      if (this.world && this.world.boss && this.mode === 'play' && !this.bossMusic) {
        this.bossMusic = true;
        Audio.setMode('boss');
      } else if (this.mode === 'play' && !this.world.boss) {
        this.bossMusic = false;
      }
      return;
    }

    if (this.mode === 'pause') {
      // Pause is the rebindable action here. Do not let a separate Back binding
      // keep Escape alive after the player moves Pause to another key.
      if (Input.pressed('pause')) this.resume();
      return;
    }

    if (this.mode === 'shop') {
      // Keep the shop usable with Escape too, but not accidentally closing.
      return;
    }

    if (this.mode === 'title') return; // menu buttons own Enter/gamepad confirm

    if (this.mode === 'chars') {
      if (Input.pressed('back')) this.goto('title');
      return;
    }
    if (this.mode === 'weapons') {
      if (Input.pressed('back')) this.goto('chars');
      return;
    }
    if (this.mode === 'collection' || this.mode === 'credits' || this.mode === 'stats') {
      if (Input.pressed('back')) this.goto('title');
      return;
    }
    if (this.mode === 'settings') {
      if (Input.pressed('back') && !Input.capturing) this.goto(this.settingsReturn || 'title');
      return;
    }
    if (this.mode === 'death' || this.mode === 'victory') {
      if (Input.pressed('back')) this.toTitle();
    }
  },

  draw(dt) {
    Gfx.begin(dt);
    const w = this.world;
    const maskWorld = ['play', 'pause', 'levelup', 'cache', 'death', 'victory'].includes(this.mode);

    if (w && maskWorld) {
      Gfx.trauma = Math.min(Gfx.trauma, 0.6);
      WorldDraw.draw(w, this.acc / Config.STEP);
    }

    if (this.mode === 'play' && w) {
      HUD.draw(this, w, dt);
    } else if (this.mode === 'pause' && w) {
      HUD.draw(this, w, 0);
    }

    // Menus draw inside the UI-scale transform; fill behind it so lowering the
    // scale never reveals bare canvas edges.
    if (!maskWorld) Gfx.rect(0, 0, Config.W, Config.H, PAL.night0);
    UI.frame();
    Screens.draw(this, dt);
    UI.unframe();
    this.drawToasts(dt);
    if (this.debug) this.drawDebug();
    if (this.simRunning) this.drawSim();
  },

  /* ------------------------------------------------------------------ *
   * NAVIGATION AND LIFECYCLE
   * ------------------------------------------------------------------ */
  goto(mode) {
    this.mode = mode;
    UI.resetNav();
    if (mode === 'title') {
      this.savedRun = Save.loadRun();
      Audio.setMode('menu');
    } else if (mode === 'play') {
      Audio.setMode(this.world && this.world.boss ? 'boss' : 'wave');
    } else {
      Audio.setMode('menu');
    }
    if (mode !== 'pause') this.paused = false;
    this.confirmAbandon = false;
  },

  toTitle() {
    this.run = null;
    this.world = null;
    this.goto('title');
  },

  unlockedDifficulties() {
    return DIFFICULTIES.filter((d) => Save.profile.wins >= d.unlockWins).map((d) => d.id);
  },

  setDifficulty(id) {
    if (!DIFFICULTIES.find((d) => d.id === id)) return;
    if (!this.unlockedDifficulties().includes(id)) {
      Audio.sfx('deny');
      return;
    }
    this.difficulty = id;
    Audio.sfx('click');
  },

  isCharUnlocked(ch) {
    return !ch.unlock || !!Save.profile.achievements[ch.unlock];
  },

  toggleSeedEdit() {
    this.seedEditing = !this.seedEditing;
    if (!this.seedEditing) this.seedText = this.seedText.trim();
    Audio.sfx('click');
  },

  makeRun(charId, weaponId, difficulty, seed, opts) {
    opts = opts || {};
    return {
      seed: seed >>> 0,
      charId,
      difficulty: difficulty || 'normal',
      weapons: [{ id: weaponId, tier: 1 }],
      items: [],
      abilities: [],
      levelMods: {},
      wave: 1,
      crumbs: 18,
      bank: 0,
      xp: 0,
      level: 1,
      maxLevel: 1,
      hp: null,
      maxHp: null,
      pendingLevels: 0,
      caches: 0,
      kills: 0,
      stats: {
        kills: 0, elites: 0, bosses: 0, damage: 0, crumbs: 0, moltBreaks: 0,
        buys: 0, rerolls: 0, noHitWaves: 0, damageTaken: 0,
        weaponDamage: {}, killsByWeapon: {},
      },
      shop: null,
      lockedOffers: [],
      levelRerolls: 0,
      levelChoices: null,
      over: false,
      won: false,
      endless: false,
      daily: !!opts.daily,
      dailyKey: opts.dailyKey || '',
      dailyMod: opts.dailyMod || null,
      finalized: false,
      tutorialSeen: Save.profile.tutorialSeen,
      playerX: Config.ARENA_W / 2,
      playerY: Config.ARENA_H / 2,
      killedBy: '',
      weaponStart: weaponId,
      runTime: 0,
    };
  },

  beginRun() {
    const ch = CHARACTER_BY_ID[this.selectedChar];
    if (!ch || !this.isCharUnlocked(ch)) { Audio.sfx('deny'); return; }
    let weapon = this.selectedWeapon;
    if (!ch.startWeapons.includes(weapon)) weapon = ch.startWeapons[0];
    const seed = this.seedText ? hashString(this.seedText) : ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
    this.run = this.makeRun(ch.id, weapon, this.difficulty, seed, {});
    // The first run teaches; every later run skips the hints.
    if (!Save.profile.tutorialSeen) {
      Save.profile.tutorialSeen = true;
      Save.saveProfile();
    }
    this.runTime = 0;
    this.runStart = Date.now();
    this.newUnlocks = [];
    this.levelRerolls = 0;
    this.shopStatsOpen = false;
    this.bossMusic = false;
    Save.profile.runs = (Save.profile.runs || 0) + 1;
    Save.saveProfile();
    this.startWave();
  },

  startWave() {
    if (!this.run) return;
    Save.clearRun();
    this.waveMerged = false;
    this.bossMusic = false;
    this.world = new World(this.run, { headless: false });
    this.world.onWaveEnd = () => this.onWaveEnd();
    this.world.onDeath = () => this.onDeath();
    this.world.onBossKilled = () => { this.bossMusic = false; };
    this.acc = 0;
    this.run.shop = null;
    this.run.waveCleared = false;
    this.mode = 'play';
    UI.resetNav();
    HUD.reset(this.world);
    Audio.setMode(this.world.waveData.boss ? 'boss' : 'wave');
    if (this.world.waveData.boss) this.bossMusic = true;
    this.run.startedThisWave = true;
  },

  pause() {
    if (this.mode !== 'play') return;
    this.mode = 'pause';
    UI.resetNav();
    Input.clear();
    Audio.setMode('menu');
  },

  resume() {
    if (this.mode !== 'pause') return;
    this.mode = 'play';
    UI.resetNav();
    this.acc = 0;
    Audio.setMode(this.world && this.world.boss ? 'boss' : 'wave');
  },

  /* ------------------------------------------------------------------ *
   * WAVE END / RUN END
   * ------------------------------------------------------------------ */
  mergeWaveStats() {
    if (this.waveMerged || !this.world || !this.run) return;
    this.waveMerged = true;
    const ls = this.world.localStats;
    const rs = this.run.stats;
    rs.kills += ls.kills;
    rs.elites += ls.elites;
    rs.bosses += ls.bosses;
    rs.damage += ls.damage;
    rs.crumbs += ls.crumbs + (ls.harvest || 0);
    rs.moltBreaks += ls.moltBreaks;
    rs.damageTaken += ls.damageTaken || 0;
    for (const k of Object.keys(ls.weaponDamage)) {
      rs.weaponDamage[k] = (rs.weaponDamage[k] || 0) + ls.weaponDamage[k];
    }
    for (const k of Object.keys(ls.killsByWeapon)) {
      rs.killsByWeapon[k] = (rs.killsByWeapon[k] || 0) + ls.killsByWeapon[k];
    }
    this.run.kills = rs.kills;
    this.run.maxLevel = Math.max(this.run.maxLevel || 1, this.run.level);
    if (this.world.noHitWaveDone && this.run.wave >= 5) rs.noHitWaves += 1;
    const p = Save.profile;
    p.bestWave = Math.max(p.bestWave || 0, this.run.wave);
    p.charBest[this.run.charId] = Math.max(p.charBest[this.run.charId] || 0, this.run.wave);
    this.run.runTime = this.runTime;
    this.checkAchievements();
    Save.profile.discovered.chars[this.run.charId] = 1;
    Save.saveProfile();
  },

  onWaveEnd() {
    if (!this.run || this.run.over) return;
    this.mergeWaveStats();
    if (this.run.wave >= 20 && !this.run.endless) {
      this.run.won = true;
      this.finalizeRun(true);
      return;
    }
    if ((this.run.pendingLevels || 0) > 0) { this.openLevelUp(); return; }
    if ((this.run.caches || 0) > 0) { this.openCache(); return; }
    this.openShop();
  },

  onDeath() {
    if (!this.run) return;
    this.mergeWaveStats();
    this.finalizeRun(false);
    this.mode = 'death';
    UI.resetNav();
    Audio.setMode('menu');
    Save.clearRun();
  },

  finalizeRun(won, abandoned) {
    const run = this.run;
    if (!run || run.finalized) return;
    run.finalized = true;
    run.over = true;
    if (won) run.won = true;
    this.mergeWaveStats();
    const p = Save.profile;
    const rs = run.stats;
    p.kills = (p.kills || 0) + Math.round(rs.kills);
    p.eliteKills = (p.eliteKills || 0) + Math.round(rs.elites);
    p.bossKills = (p.bossKills || 0) + Math.round(rs.bosses);
    p.crumbs = (p.crumbs || 0) + Math.round(rs.crumbs);
    p.moltBreaks = (p.moltBreaks || 0) + Math.round(rs.moltBreaks);
    p.buys = (p.buys || 0) + Math.round(rs.buys);
    p.rerolls = (p.rerolls || 0) + Math.round(rs.rerolls);
    p.noHitWaves = (p.noHitWaves || 0) + Math.round(rs.noHitWaves);
    p.playTime = (p.playTime || 0) + this.runTime;
    p.bestWave = Math.max(p.bestWave || 0, run.wave);
    p.charBest[run.charId] = Math.max(p.charBest[run.charId] || 0, run.wave);
    if (won) {
      p.wins = (p.wins || 0) + 1;
      if (!p.charWins[run.charId]) p.charWins[run.charId] = {};
      p.charWins[run.charId][run.difficulty] = (p.charWins[run.charId][run.difficulty] || 0) + 1;
      p.records.danger = Math.max(p.records.danger || 0, (DIFFICULTY_BY_ID[run.difficulty] || DIFFICULTIES[0]).tier);
    } else if (!abandoned) {
      p.deaths = (p.deaths || 0) + 1;
    }
    p.records.maxDamage = Math.max(p.records.maxDamage || 0, Math.round(rs.damage));
    p.records.maxLevel = Math.max(p.records.maxLevel || 0, run.level);
    p.records.maxKills = Math.max(p.records.maxKills || 0, Math.round(rs.kills));
    p.records.maxCrumbs = Math.max(p.records.maxCrumbs || 0, Math.round(rs.crumbs));
    p.records.tier4 = Math.max(p.records.tier4 || 0, run.weapons.some((w) => w.tier >= 4) ? 1 : 0);
    p.records.fullLoadout = Math.max(p.records.fullLoadout || 0, run.weapons.length >= 6 ? 1 : 0);
    p.records.legendary = Math.max(p.records.legendary || 0, run.items.some((id) => ITEM_BY_ID[id] && ITEM_BY_ID[id].rarity === 'legendary') ? 1 : 0);
    if (run.endless) p.records.endless = Math.max(p.records.endless || 0, run.wave);
    if (run.daily) {
      p.daily.completed = true;
      p.daily.completedDate = run.dailyKey;
      p.daily.bestWave = Math.max(p.daily.bestWave || 0, run.wave);
    }
    for (const k of Object.keys(rs.weaponDamage)) {
      p.favWeapon[k] = (p.favWeapon[k] || 0) + rs.weaponDamage[k];
    }
    Save.saveProfile();
    this.savedRun = null;
    Save.clearRun();
    const earned = Achievements.check(p, run);
    Save.saveProfile();
    this.newUnlocks = [];
    for (const a of earned) {
      this.newUnlocks.push(a.name);
      for (const ch of CHARACTERS) if (ch.unlock === a.id) this.newUnlocks.push(ch.name + ' — new bug unlocked');
      for (const wp of WEAPONS) if (wp.unlock === a.id) this.newUnlocks.push(wp.name + ' — new weapon');
      for (const it of ITEMS) if (it.unlock === a.id) this.newUnlocks.push(it.name + ' — new item');
      this.toast(a.name + ' — ' + a.desc, PAL.crumb);
      Audio.sfx('achievement', { vol: 0.8 });
    }
    if (!won && !abandoned && earned.length === 0) {
      // no fanfare, just the death screen
    }
    this.mode = won ? 'victory' : (abandoned ? 'title' : 'death');
    if (abandoned) {
      this.run = null;
      this.world = null;
      this.goto('title');
    } else {
      UI.resetNav();
      Audio.setMode('menu');
    }
  },

  retryRun() {
    if (!this.run) { this.goto('chars'); return; }
    const charId = this.run.charId;
    const weapon = this.run.weaponStart || this.run.weapons[0].id;
    const diff = this.run.difficulty;
    this.selectedChar = charId;
    this.selectedWeapon = weapon;
    this.difficulty = diff;
    this.beginRun();
  },

  abandonRun() {
    this.finalizeRun(false, true);
  },

  startEndless() {
    if (!this.run) return;
    this.run.endless = true;
    this.run.over = false;
    this.run.won = true;
    this.run.pendingLevels = (this.run.pendingLevels || 0) + 2;
    this.run.crumbs += 40;
    this.mode = 'shop';
    this.levelRerolls = 0;
    this.openLevelUp();
  },

  /* ------------------------------------------------------------------ *
   * LEVEL UP + CACHE
   * ------------------------------------------------------------------ */
  openLevelUp() {
    const run = this.run;
    this.mode = 'levelup';
    UI.resetNav();
    Audio.setMode('menu');
    this.levelRerolls = 0;
    this.rollLevelChoices();
    Audio.sfx('levelup', { vol: 0.8 });
  },

  rollLevelChoices() {
    const run = this.run;
    const seed = (run.seed ^ (run.wave * 7919) ^ ((run.level + 1) * 2654435761) ^ ((this.levelRerolls + 1) * 40503)) >>> 0;
    this.levelRng = new RNG(seed);
    const stats = Build.compute(CHARACTER_BY_ID[run.charId], run.items, run.weapons, run.levelMods, run.abilities || []);
    this.levelChoices = Build.rollUpgrades(this.levelRng, stats.luck, 4);
  },

  levelRerollCost() {
    return 10 + 8 * this.levelRerolls;
  },

  rerollLevelUp() {
    const run = this.run;
    const cost = this.levelRerollCost();
    if (run.crumbs < cost) { Audio.sfx('deny'); return; }
    run.crumbs -= cost;
    this.levelRerolls++;
    this.rollLevelChoices();
    Audio.sfx('reroll', { vol: 0.6 });
  },

  chooseUpgrade(u) {
    const run = this.run;
    if (!u) return;
    for (const k of Object.keys(u.mods)) {
      const key = k === 'hp' ? 'hp' : k;
      run.levelMods[key] = (run.levelMods[key] || 0) + u.mods[k];
    }
    run.pendingLevels = Math.max(0, (run.pendingLevels || 0) - 1);
    Audio.sfx('buy', { vol: 0.7 });
    this.toast(u.name + ' — ' + u.desc, PAL.gold);
    if (run.pendingLevels > 0) {
      this.levelRerolls = 0;
      this.rollLevelChoices();
    } else if ((run.caches || 0) > 0) {
      this.openCache();
    } else {
      this.openShop();
    }
  },

  openCache() {
    const run = this.run;
    this.mode = 'cache';
    UI.resetNav();
    Audio.setMode('menu');
    const stats = Build.compute(CHARACTER_BY_ID[run.charId], run.items, run.weapons, run.levelMods, run.abilities || []);
    const rng = new RNG((run.seed ^ (run.wave * 104729) ^ 0xbadc0de) >>> 0);
    const pool = Build.unlockedItems(Save.profile);
    this.cacheChoices = [];
    let guard = 0;
    while (this.cacheChoices.length < 3 && guard++ < 60) {
      const rarity = Build.rollRarity(rng, stats.luck + 8);
      let bucket = pool.filter((it) => it.rarity === rarity);
      if (!bucket.length) bucket = pool;
      const pick = rng.pick(bucket);
      if (pick && !this.cacheChoices.includes(pick.id)) this.cacheChoices.push(pick.id);
    }
    if (!this.cacheChoices.length) this.openShop();
  },

  takeCache(itemId) {
    const run = this.run;
    if (!itemId) return;
    run.items.push(itemId);
    Save.discover('items', itemId);
    run.caches = Math.max(0, (run.caches || 0) - 1);
    Audio.sfx('buy', { vol: 0.8, pitch: 1.1 });
    this.toast(ITEM_BY_ID[itemId].name + ' — ' + ITEM_BY_ID[itemId].desc, RARITY[ITEM_BY_ID[itemId].rarity].color);
    if (run.caches > 0) this.openCache();
    else this.openShop();
  },

  /* ------------------------------------------------------------------ *
   * SHOP
   * ------------------------------------------------------------------ */
  newShopOffers(count) {
    const run = this.run;
    const stats = Build.compute(CHARACTER_BY_ID[run.charId], run.items, run.weapons, run.levelMods, run.abilities || []);
    const rng = new RNG((run.seed ^ (run.wave * 7907) ^ (run.stats.rerolls * 65537)) >>> 0);
    // A locked relic still reserves its rarity, so a reroll cannot produce a
    // second offer for a slot the player could only fill once.
    const blocked = (run.abilities || []).slice();
    const lockedNow = run.shop ? run.shop.offers.filter((o) => o.kind === 'ability' && o.locked && !o.sold) : [];
    for (const o of lockedNow) blocked.push(o.id);
    for (const o of run.lockedOffers || []) if (o.kind === 'ability') blocked.push(o.id);
    return Build.rollShop(rng, run.wave, stats, Save.profile, count, blocked);
  },

  openShop() {
    const run = this.run;
    this.mode = 'shop';
    this.shopStatsOpen = false;
    this.shopItemScroll = 0;
    UI.resetNav();
    Audio.setMode('menu');
    if (!run.shop || run.shop.wave !== run.wave) {
      const offers = [];
      // Offers locked in an earlier shop follow the player forward.
      const carried = Array.isArray(run.lockedOffers) ? run.lockedOffers : [];
      for (const o of carried) offers.push(Object.assign({}, o, { sold: false }));
      const fresh = this.newShopOffers(4 - offers.length);
      for (const o of fresh) offers.push(o);
      run.shop = { wave: run.wave, offers, rerolls: 0, modal: null };
      run.lockedOffers = [];
    }
    Save.saveRun({ snapshot: () => this.snapshot() });
    this.savedRun = this.snapshot();
    Save.saveProfile();
  },

  rerollCost() {
    const run = this.run;
    if (!run || !run.shop) return 0;
    const stats = Build.compute(CHARACTER_BY_ID[run.charId], run.items, run.weapons, run.levelMods, run.abilities || []);
    let cost = Build.rerollCost(run.wave, run.shop.rerolls);
    if (run.shop.rerolls === 0 && (CHARACTER_BY_ID[run.charId].special.freeReroll || stats.specials.freeReroll)) cost = 0;
    return cost;
  },

  rerollShop() {
    const run = this.run;
    if (!run.shop) return;
    const cost = this.rerollCost();
    if (run.crumbs < cost) { Audio.sfx('deny'); return; }
    run.crumbs -= cost;
    run.shop.rerolls++;
    run.stats.rerolls++;
    const locked = run.shop.offers.filter((o) => o.locked && !o.sold);
    const fresh = this.newShopOffers(4 - locked.length);
    run.shop.offers = locked.concat(fresh);
    run.shop.modal = null;
    Audio.sfx('reroll', { vol: 0.7 });
    Save.profile.rerolls = (Save.profile.rerolls || 0) + 1;
    this.saveShop();
  },

  lockOffer(i) {
    const run = this.run;
    const o = run.shop && run.shop.offers[i];
    if (!o || o.sold) return;
    o.locked = !o.locked;
    Audio.sfx('click', { vol: 0.5 });
    this.saveShop();
  },

  buyOffer(i) {
    const run = this.run;
    const o = run.shop && run.shop.offers[i];
    if (!o || o.sold) return;
    if (run.crumbs < o.price) { Audio.sfx('deny'); return; }
    if (o.kind === 'ability') {
      const ability = ABILITY_BY_ID[o.id];
      if (!ability) return;
      if (!Array.isArray(run.abilities)) run.abilities = [];
      if (run.abilities.some((id) => ABILITY_BY_ID[id] && ABILITY_BY_ID[id].rarity === ability.rarity)) {
        Audio.sfx('deny');
        return;
      }
      run.crumbs -= o.price;
      run.abilities.push(o.id);
      o.sold = true;
      o.soldAt = UI.time;
      run.stats.buys++;
      Save.profile.buys = (Save.profile.buys || 0) + 1;
      Save.discover('abilities', o.id);
      Save.saveProfile();
      Audio.sfx('buy', { vol: 0.9, pitch: 1.12 });
      this.toast(ability.name + ' — ' + ability.rarity.toUpperCase() + ' ABILITY', RARITY[ability.rarity].color);
    } else if (o.kind === 'item') {
      const it = ITEM_BY_ID[o.id];
      if (!it) return;
      const owned = run.items.filter((x) => x === o.id).length;
      if (owned >= (it.max || 1)) { Audio.sfx('deny'); return; }
      run.crumbs -= o.price;
      run.items.push(o.id);
      o.sold = true;
      o.soldAt = UI.time;
      run.stats.buys++;
      Save.profile.buys = (Save.profile.buys || 0) + 1;
      Save.discover('items', o.id);
      Audio.sfx('buy', { vol: 0.8 });
      this.toast(it.name + ' acquired', RARITY[it.rarity].color);
    } else {
      const wp = WEAPON_BY_ID[o.id];
      if (!wp) return;
      if (run.weapons.length >= 6) {
        run.shop.modal = { weaponId: o.id, tier: o.tier || 1, offerIndex: i };
        Audio.sfx('click');
        return;
      }
      this.addWeapon(o, i);
    }
    this.saveShop();
  },

  addWeapon(o, i) {
    const run = this.run;
    run.crumbs -= o.price;
    run.weapons.push({ id: o.id, tier: o.tier || 1 });
    o.sold = true;
    o.soldAt = UI.time;
    run.stats.buys++;
    Save.profile.buys = (Save.profile.buys || 0) + 1;
    Save.discover('weapons', o.id);
    Audio.sfx('buy', { vol: 0.8 });
    this.toast(WEAPON_BY_ID[o.id].name + ' equipped', TIER_COLOR[(o.tier || 1) - 1]);
    if (run.weapons.length >= 6) {
      Save.profile.records.fullLoadout = 1;
    }
  },

  resolveWeaponModal(action, slot) {
    const run = this.run;
    if (!run.shop || !run.shop.modal) return;
    const modal = run.shop.modal;
    const o = run.shop.offers[modal.offerIndex];
    if (!o || o.sold) { run.shop.modal = null; return; }
    if (run.crumbs < o.price) { Audio.sfx('deny'); run.shop.modal = null; return; }
    if (action === 'combine') {
      const dup = Build.combineIndex(run.weapons, modal.weaponId, modal.tier);
      if (dup < 0 || modal.tier >= 4) { run.shop.modal = null; return; }
      run.crumbs -= o.price;
      // The purchased copy feeds the merge; the owned weapon stays in its slot.
      run.weapons[dup].tier = modal.tier + 1;
      o.sold = true;
      run.stats.buys++;
      Audio.sfx('combine', { vol: 0.9 });
      this.toast('MERGED — ' + WEAPON_BY_ID[modal.weaponId].name + ' Tier ' + (modal.tier + 1), PAL.violet);
      if (modal.tier + 1 >= 4) Save.profile.records.tier4 = 1;
    } else if (action === 'replace' && slot >= 0 && slot < run.weapons.length) {
      const old = run.weapons[slot];
      const oldDef = WEAPON_BY_ID[old.id];
      const stats = Build.compute(CHARACTER_BY_ID[run.charId], run.items, run.weapons.filter((_, i) => i !== slot), run.levelMods, run.abilities || []);
      const refund = Math.round(Build.price(oldDef, run.wave, stats, old.tier) * 0.4);
      run.crumbs = run.crumbs - o.price + refund;
      run.weapons.splice(slot, 1);
      run.weapons.push({ id: o.id, tier: o.tier || 1 });
      o.sold = true;
      run.stats.buys++;
      Audio.sfx('buy', { vol: 0.8 });
      this.toast('Replaced ' + oldDef.name + ' with ' + WEAPON_BY_ID[o.id].name, PAL.cream);
    }
    run.shop.modal = null;
    this.saveShop();
  },

  sellWeapon(i) {
    const run = this.run;
    if (!run.weapons[i] || run.weapons.length <= 1) { Audio.sfx('deny'); return; }
    const wi = run.weapons[i];
    const def = WEAPON_BY_ID[wi.id];
    const stats = Build.compute(CHARACTER_BY_ID[run.charId], run.items, run.weapons, run.levelMods, run.abilities || []);
    const refund = Math.max(2, Math.round(Build.price(def, run.wave, stats, wi.tier) * 0.5));
    run.crumbs += refund;
    run.weapons.splice(i, 1);
    Audio.sfx('sell', { vol: 0.7 });
    this.toast('Sold ' + def.name + ' for ' + refund, PAL.crumb);
    this.saveShop();
  },

  combineWeapon(i) {
    const run = this.run;
    const wi = run.weapons[i];
    if (!wi || wi.tier >= 4) { Audio.sfx('deny'); return; }
    const dup = Build.combineIndex(run.weapons, wi.id, wi.tier);
    if (dup < 0) { Audio.sfx('deny'); return; }
    run.weapons[dup].tier = wi.tier + 1;
    run.weapons.splice(i, 1);
    Audio.sfx('combine', { vol: 0.9 });
    this.toast('MERGED — ' + WEAPON_BY_ID[wi.id].name + ' Tier ' + (wi.tier + 1), PAL.violet);
    if (wi.tier + 1 >= 4) Save.profile.records.tier4 = 1;
    this.saveShop();
  },

  saveShop() {
    if (this.run && this.run.shop) {
      this.run.shop.modal = null;
      // Keep locked, unsold offers for the next wave.
      this.run.lockedOffers = this.run.shop.offers.filter((o) => o.locked && !o.sold).map((o) => Object.assign({}, o));
      const snap = this.snapshot();
      Save.write(KEY_RUN, snap);
      this.savedRun = snap;
    }
  },

  nextWaveLabel() {
    if (!this.run) return '';
    const n = this.run.wave + 1;
    const wv = Waves.get(n);
    const mod = wv.mod ? WAVE_MODS[wv.mod] : null;
    return 'wave ' + n + (wv.boss ? ' — BOSS' : mod ? ' — ' + mod.name : '');
  },

  nextWave() {
    const run = this.run;
    if (!run) return;
    if (run.shop) run.lockedOffers = run.shop.offers.filter((o) => o.locked && !o.sold).map((o) => Object.assign({}, o));
    run.wave++;
    run.shop = null;
    this.shopStatsOpen = false;
    Save.clearRun();
    this.startWave();
  },

  /* ------------------------------------------------------------------ *
   * CONTINUE / DAILY Slots
   * ------------------------------------------------------------------ */
  continueRun(snap) {
    if (!snap) return;
    const base = this.makeRun(snap.charId, (snap.weapons && snap.weapons[0] ? snap.weapons[0].id : CHARACTER_BY_ID[snap.charId].startWeapons[0]), snap.difficulty, snap.seed, {});
    const run = Object.assign(base, snap);
    run.stats = Object.assign({
      kills: 0, elites: 0, bosses: 0, damage: 0, crumbs: 0, moltBreaks: 0,
      buys: 0, rerolls: 0, noHitWaves: 0, damageTaken: 0, weaponDamage: {}, killsByWeapon: {},
    }, snap.stats || {});
    run.weapons = Array.isArray(snap.weapons) ? snap.weapons : base.weapons;
    run.items = Array.isArray(snap.items) ? snap.items : [];
    const seenAbilityRarities = {};
    run.abilities = Array.isArray(snap.abilities)
      ? snap.abilities.filter((id) => {
        const ability = ABILITY_BY_ID[id];
        if (!ability || seenAbilityRarities[ability.rarity]) return false;
        seenAbilityRarities[ability.rarity] = true;
        return true;
      }).slice(0, 3)
      : [];
    run.levelMods = snap.levelMods || {};
    run.finalized = false;
    run.over = false;
    run.shop = snap.shop || null;
    run.lockedOffers = Array.isArray(snap.lockedOffers) ? snap.lockedOffers : [];
    this.run = run;
    this.runTime = snap.runTime || 0;
    this.selectedChar = run.charId;
    this.selectedWeapon = run.weapons[0] ? run.weapons[0].id : CHARACTER_BY_ID[run.charId].startWeapons[0];
    this.difficulty = run.difficulty;
    this.newUnlocks = [];
    this.levelRerolls = 0;
    this.shopStatsOpen = false;
    this.mode = 'shop';
    UI.resetNav();
    Audio.setMode('menu');
    if (!run.shop) this.openShop();
  },

  startDaily() {
    const d = new Date();
    const key = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    const seed = hashString('carapace-daily-' + key);
    const baseChars = CHARACTERS.filter((c) => !c.unlock || this.isCharUnlocked(c));
    const ch = baseChars[seed % baseChars.length];
    const mods = ['frenzy', 'elite', 'rain', 'swarm'];
    const dailyMod = mods[seed % mods.length];
    this.run = this.makeRun(ch.id, ch.startWeapons[0], 'normal', seed, { daily: true, dailyKey: key, dailyMod });
    this.run.crumbs = 22;
    this.selectedChar = ch.id;
    this.selectedWeapon = ch.startWeapons[0];
    this.difficulty = 'normal';
    this.runTime = 0;
    this.newUnlocks = [];
    this.levelRerolls = 0;
    Save.profile.runs = (Save.profile.runs || 0) + 1;
    Save.profile.daily.attempts = (Save.profile.daily.attempts || 0) + 1;
    Save.saveProfile();
    this.toast('DAILY CHALLENGE — ' + WAVE_MODS[dailyMod].name + ' (' + key + ')', PAL.gold);
    this.startWave();
  },

  /* ------------------------------------------------------------------ *
   * SNAPSHOT
   * ------------------------------------------------------------------ */
  snapshot() {
    const run = this.run;
    if (!run) return null;
    return {
      v: 1,
      seed: run.seed,
      charId: run.charId,
      difficulty: run.difficulty,
      weapons: run.weapons.map((w) => ({ id: w.id, tier: w.tier })),
      items: run.items.slice(),
      abilities: Array.isArray(run.abilities) ? run.abilities.slice() : [],
      levelMods: Object.assign({}, run.levelMods),
      wave: run.wave,
      crumbs: run.crumbs,
      bank: run.bank,
      xp: run.xp,
      level: run.level,
      maxLevel: run.maxLevel,
      hp: run.hp,
      pendingLevels: run.pendingLevels,
      caches: run.caches,
      kills: run.kills,
      stats: JSON.parse(JSON.stringify(run.stats || {})),
      shop: run.shop ? {
        wave: run.shop.wave,
        offers: run.shop.offers.map((o) => Object.assign({}, o)),
        rerolls: run.shop.rerolls,
        modal: null,
      } : null,
      lockedOffers: Array.isArray(run.lockedOffers) ? run.lockedOffers.map((o) => Object.assign({}, o)) : [],
      levelRerolls: this.levelRerolls,
      over: false,
      won: run.won,
      endless: run.endless,
      daily: run.daily,
      dailyKey: run.dailyKey,
      dailyMod: run.dailyMod,
      playerX: run.playerX,
      playerY: run.playerY,
      weaponStart: run.weaponStart,
      runTime: this.runTime,
      tutorialSeen: Save.profile.tutorialSeen,
    };
  },

  /* ------------------------------------------------------------------ *
   * PROFILE HELPERS
   * ------------------------------------------------------------------ */
  checkAchievements() {
    const earned = Achievements.check(Save.profile, this.run);
    for (const a of earned) {
      this.toast(a.name + ' — ' + a.desc, PAL.crumb);
      Audio.sfx('achievement', { vol: 0.7 });
    }
    if (earned.length) {
      Save.profile.tutorialSeen = true;
      Save.saveProfile();
    }
    return earned;
  },

  toast(text, color) {
    this.toasts.push({ text, color: color || PAL.cream, time: 3.2, max: 3.2 });
    if (this.toasts.length > 5) this.toasts.shift();
  },

  drawToasts(dt) {
    if (!this.toasts.length) return;
    UI.frame();
    const c = Gfx.ctx;
    for (let i = 0; i < this.toasts.length; i++) {
      const t = this.toasts[i];
      t.time -= dt;
      if (t.time <= 0) { this.toasts.splice(i, 1); i--; continue; }
      const a = U.clamp(t.time / 0.4, 0, 1);
      const y = Config.H - 360 - i * 58;
      const w = Math.min(760, Gfx.measure(t.text, 17, 700) + 44);
      const x = Config.W - w - 34;
      c.save();
      c.globalAlpha = a;
      Gfx.rr(x, y, w, 46, 10, 'rgba(22,19,30,0.96)', PAL.ink, 2.5);
      Gfx.text(t.text, x + 20, y + 29, { size: 17, color: t.color, weight: 700 });
      c.restore();
    }
    UI.unframe();
  },

  drawDebug() {
    const c = Gfx.ctx;
    const lines = [];
    lines.push('FPS ' + Math.round(this.fps) + '   frame ' + this.frameMs.toFixed(1) + 'ms   step ' + this.stepMs.toFixed(1) + 'ms');
    lines.push('mode ' + this.mode + '   wave ' + (this.run ? this.run.wave : '-') + '   seed ' + (this.run ? this.run.seed : '-'));
    if (this.world) {
      const w = this.world;
      lines.push('enemies ' + w.pools.enemy.count() + '   projectiles ' + w.pools.projectile.count() + '   particles ' + w.pools.particle.count());
      lines.push('pickups ' + w.pools.pickup.count() + '   texts ' + w.pools.text.count() + '   clouds ' + w.pools.cloud.count());
      lines.push('markers ' + w.pools.marker.count() + '   fx ' + w.pools.fx.count() + '   decals ' + w.pools.decal.count());
      lines.push('phase ' + w.phase + '   t ' + w.waveTime.toFixed(1) + '/' + w.waveDuration + '   acc ' + this.acc.toFixed(3));
      lines.push('hp ' + w.player.hp.toFixed(1) + '/' + w.player.maxHp + '   shells ' + w.player.shells.join(','));
    }
    if (this.run) lines.push('crumbs ' + Math.round(this.run.crumbs) + '   lvl ' + this.run.level + '   kills ' + this.run.stats.kills);
    c.save();
    c.globalAlpha = 0.82;
    Gfx.rr(24, Config.H - 260, 620, 32 + lines.length * 22, 8, '#0b0a12', '#5c7a52', 2);
    c.globalAlpha = 1;
    for (let i = 0; i < lines.length; i++) {
      Gfx.text(lines[i], 38, Config.H - 236 + i * 22, { size: 14, color: '#b6e33a', weight: 600, family: 'Consolas, monospace' });
    }
    c.restore();
  },

  drawSim() {
    Gfx.text('SIMULATING…', Config.W / 2, 140, {
      size: 40, color: PAL.crumb, align: 'center', weight: 900, outline: 6,
    });
    if (this.simProgress) {
      Gfx.text(this.simProgress, Config.W / 2, 190, {
        size: 20, color: PAL.creamDim, align: 'center', weight: 700,
      });
    }
  },

  /* ------------------------------------------------------------------ *
   * HEADLESS BALANCE SIMULATOR  (?sim=N)
   * ------------------------------------------------------------------ */
  async runSim(count) {
    if (this.simRunning) return this.simResults;
    this.simRunning = true;
    this.mode = 'title';
    this.simResults = [];
    try {
      for (let i = 0; i < count; i++) {
        this.simProgress = 'run ' + (i + 1) + ' / ' + count;
        await new Promise((r) => setTimeout(r, 30));
        const res = this.simulateOne(i);
        this.simResults.push(res);
        console.log('SIM run', i + 1, res);
      }
    } catch (e) {
      console.error('Simulation failed', e);
    }
    this.simRunning = false;
    this.simProgress = '';
    const summary = this.simSummary();
    window.__simResults = { runs: this.simResults, summary };
    console.table(summary.rows);
    console.log('CARAPACE simulation summary', summary);
    this.toast('Simulation complete — see console', PAL.crumb);
    return window.__simResults;
  },

  simulateOne(index, seedOverride) {
    const chars = CHARACTERS.filter((c) => !c.unlock);
    const ch = chars[index % chars.length];
    // Use each character's curated signature start; a real player picks the
    // option that suits them, not an arbitrary index.
    const weaponId = ch.startWeapons[0];
    const seed = seedOverride != null
      ? (seedOverride >>> 0)
      : hashString('sim-' + index + '-' + Date.now());
    const run = this.makeRun(ch.id, weaponId, 'normal', seed, {});
    run.crumbs = 18;
    this.run = run;
    let reached = 1;
    let won = false;
    for (let wave = 1; wave <= 20; wave++) {
      run.wave = wave;
      const world = new World(run, { headless: true, bot: true });
      world.onWaveEnd = () => {};
      this.world = world;
      let t = 0;
      const limit = (wave === 10 || wave === 20) ? 240 : 150;
      while (t < limit && !world.waveEnded && !run.over) {
        world.update(Config.STEP);
        t += Config.STEP;
        // Bot dashes automatically when surrounded.
        if (world.player.dashCd <= 0) {
          let close = 0;
          world.grid.query(world.player.x, world.player.y, 130, () => close++);
          if (close > 3) world.startDash(world.botThink().x, world.botThink().y, 1);
        }
      }
      // Merge wave stats into the run.
      const ls = world.localStats;
      run.stats.kills += ls.kills;
      run.stats.elites += ls.elites;
      run.stats.bosses += ls.bosses;
      run.stats.damage += ls.damage;
      run.stats.crumbs += ls.crumbs + (ls.harvest || 0);
      run.stats.moltBreaks += ls.moltBreaks;
      for (const k of Object.keys(ls.weaponDamage)) {
        run.stats.weaponDamage[k] = (run.stats.weaponDamage[k] || 0) + ls.weaponDamage[k];
      }
      run.kills = run.stats.kills;
      reached = wave;
      // Any run-over state is a loss, including a lethal hit on the same frame
      // the boss dies. Death always wins over a simultaneous wave clear.
      if (run.over) break;
      if (wave >= 20) {
        won = !!world.bossDefeated || (world.waveEnded && !world.boss);
        break;
      }

      // Auto level-ups.
      let guard = 0;
      while (run.pendingLevels > 0 && guard++ < 40) {
        const rs = new RNG((run.seed ^ (wave * 7919) ^ guard * 40503) >>> 0);
        const choices = Build.rollUpgrades(rs, Build.compute(CHARACTER_BY_ID[run.charId], run.items, run.weapons, run.levelMods, run.abilities || []).luck, 4);
        const pick = choices[Math.floor(rs.next() * choices.length)];
        for (const k of Object.keys(pick.mods)) run.levelMods[k] = (run.levelMods[k] || 0) + pick.mods[k];
        run.pendingLevels--;
      }
      this.simShop(run);
      // Reset per-wave world state for next iteration.
      run.hp = run.hp;
    }
    return { char: ch.id, seed, wave: reached, win: won, level: run.level, kills: run.stats.kills, damage: Math.round(run.stats.damage) };
  },

  // What a reasonable player buys first: a damaging weapon, then a trinket,
  // then utility (turrets/heals/orbits/mines).
  simOfferRank(o) {
    if (o.kind === 'ability') return -1;
    if (o.kind !== 'weapon') return 1;
    const def = WEAPON_BY_ID[o.id];
    const k = def && def.attack ? def.attack.kind : 'shot';
    return (k === 'turret' || k === 'heal' || k === 'orbit' || k === 'mine') ? 2 : 0;
  },

  simBuyAbility(run, o) {
    if (o.kind !== 'ability') return false;
    const ability = ABILITY_BY_ID[o.id];
    const owned = run.abilities || [];
    const haveRarity = owned.some((id) => ABILITY_BY_ID[id] && ABILITY_BY_ID[id].rarity === (ability && ability.rarity));
    if (ability && !haveRarity) {
      if (!Array.isArray(run.abilities)) run.abilities = [];
      run.crumbs -= o.price;
      run.abilities.push(o.id);
    }
    return true;
  },

  simShop(run) {
    // One shop visit per wave: 4 offers, then at most one paid reroll.
    // (Previously this looped twice, giving the bot 8-12 offers per wave and
    // wildly inflating its build compared with real play.)
    for (let pass = 0; pass < 1; pass++) {
      const stats = Build.compute(CHARACTER_BY_ID[run.charId], run.items, run.weapons, run.levelMods, run.abilities || []);
      const rng = new RNG((run.seed ^ (run.wave * 3571) ^ pass) >>> 0);
      let offers = Build.rollShop(rng, run.wave, stats, Save.profile, 4, run.abilities || []);
      // A competent shopper fills weapon slots before trinkets.
      offers = offers.slice().sort((a, b) => this.simOfferRank(a) - this.simOfferRank(b));
      for (const o of offers) {
        if (run.crumbs < o.price) continue;
        if (this.simBuyAbility(run, o)) continue;
        if (o.kind === 'weapon') {
          const dup = Build.combineIndex(run.weapons, o.id, o.tier || 1);
          if (run.weapons.length < 6) {
            run.crumbs -= o.price;
            run.weapons.push({ id: o.id, tier: o.tier || 1 });
          } else if (dup >= 0 && (o.tier || 1) < 4) {
            run.crumbs -= o.price;
            run.weapons[dup].tier = (o.tier || 1) + 1;
            let first = -1;
            for (let i = 0; i < run.weapons.length; i++) {
              if (i !== dup && run.weapons[i].id === o.id && run.weapons[i].tier === (o.tier || 1)) { first = i; break; }
            }
            if (first >= 0) run.weapons.splice(first, 1);
          }
        } else {
          const it = ITEM_BY_ID[o.id];
          if (!it) continue;
          const owned = run.items.filter((x) => x === o.id).length;
          if (owned >= it.max) continue;
          run.crumbs -= o.price;
          run.items.push(o.id);
        }
      }
    }
    // Spend leftovers on one reroll.
    const cost = Build.rerollCost(run.wave, 0);
    if (run.crumbs > cost + 40) {
      run.crumbs -= cost;
      const stats = Build.compute(CHARACTER_BY_ID[run.charId], run.items, run.weapons, run.levelMods, run.abilities || []);
      const rng = new RNG((run.seed ^ (run.wave * 9209)) >>> 0);
      const offers = Build.rollShop(rng, run.wave, stats, Save.profile, 4, run.abilities || [])
        .slice().sort((a, b) => this.simOfferRank(a) - this.simOfferRank(b));
      for (const o of offers) {
        if (run.crumbs < o.price) continue;
        if (this.simBuyAbility(run, o)) continue;
        if (o.kind === 'item') {
          const it = ITEM_BY_ID[o.id];
          const owned = run.items.filter((x) => x === o.id).length;
          if (owned < it.max) { run.crumbs -= o.price; run.items.push(o.id); }
        } else if (o.kind === 'weapon' && run.weapons.length < 6) {
          run.crumbs -= o.price;
          run.weapons.push({ id: o.id, tier: o.tier || 1 });
        }
      }
    }
  },

  simSummary() {
    const runs = this.simResults || [];
    const reached = runs.map((r) => r.wave);
    const rows = [];
    let survived = runs.length;
    for (let wave = 1; wave <= 20; wave++) {
      survived = reached.filter((w) => w >= wave).length;
      rows.push({ wave, survived, pct: Math.round((survived / Math.max(1, runs.length)) * 100) + '%' });
    }
    const avg = reached.reduce((a, b) => a + b, 0) / Math.max(1, runs.length);
    return {
      runs: runs.length,
      wins: runs.filter((r) => r.win).length,
      winRate: Math.round((runs.filter((r) => r.win).length / Math.max(1, runs.length)) * 100) + '%',
      avgWave: Math.round(avg * 10) / 10,
      medianWave: reached.slice().sort((a, b) => a - b)[Math.floor(reached.length / 2)] || 0,
      rows,
    };
  },
};

/* Draw dispatcher kept on Screens to avoid a circular reference. */
Screens.draw = function (g, dt) {
  switch (g.mode) {
    case 'title': this.title(g, dt); break;
    case 'chars': this.chars(g, dt); break;
    case 'weapons': this.weapons(g, dt); break;
    case 'shop': this.shop(g, dt); break;
    case 'levelup': this.levelup(g, dt); break;
    case 'cache': this.cache(g, dt); break;
    case 'pause': this.pause(g, dt); break;
    case 'death': this.death(g, dt); break;
    case 'victory': this.victory(g, dt); break;
    case 'collection': this.collection(g, dt); break;
    case 'settings': this.settings(g, dt); break;
    case 'stats': this.stats(g, dt); break;
    case 'credits': this.credits(g, dt); break;
    case 'play': break;
    default: break;
  }
};

/* Boot once all scripts are parsed. */
window.addEventListener('DOMContentLoaded', () => {
  try {
    Game.init();
  } catch (e) {
    console.error(e);
    const err = document.getElementById('bootErr');
    if (err) {
      err.style.display = 'block';
      err.textContent = 'CARAPACE failed to start:\n' + (e && e.stack ? e.stack : e);
    }
    const boot = document.getElementById('boot');
    if (boot) boot.textContent = 'FAILED TO HATCH — see console';
  }
});
