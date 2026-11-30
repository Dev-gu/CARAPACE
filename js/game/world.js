/* CARAPACE — the simulation.
   One World owns one run. Fixed 1/60 step, zero allocation in the hot loop,
   all randomness from named streams. Rendering lives in drawworld.js. */
'use strict';

class World {
  constructor(run, opts) {
    opts = opts || {};
    this.run = run;
    this.char = CHARACTER_BY_ID[run.charId] || CHARACTERS[0];
    this.headless = !!opts.headless;
    this.bot = !!opts.bot;
    this.rngSpawn = new RNG(run.seed ^ 0x9e3779b9);
    this.rngLoot = new RNG(run.seed ^ 0x85ebca6b);
    this.rngFx = new RNG(run.seed ^ 0xc2b2ae35);
    this.rngSim = new RNG(run.seed ^ 0x27d4eb2f);
    this.difficulty = DIFFICULTY_BY_ID[run.difficulty] || DIFFICULTIES[0];

    this.arenaW = Config.ARENA_W;
    this.arenaH = Config.ARENA_H;

    this.player = EntityFactory.player();
    this.player.x = run.playerX || this.arenaW / 2;
    this.player.y = run.playerY || this.arenaH / 2;
    this.player.px = this.player.x;
    this.player.py = this.player.y;

    this.pools = {
      enemy: new Pool(700, EntityFactory.enemy),
      projectile: new Pool(3200, EntityFactory.projectile),
      particle: new Pool(1500, EntityFactory.particle),
      pickup: new Pool(520, EntityFactory.pickup),
      text: new Pool(110, EntityFactory.damageText),
      decal: new Pool(64, EntityFactory.decal),
      cloud: new Pool(90, EntityFactory.cloud),
      turret: new Pool(20, EntityFactory.turret),
      orb: new Pool(40, EntityFactory.orb),
      mine: new Pool(40, EntityFactory.mine),
      marker: new Pool(140, EntityFactory.marker),
      fx: new Pool(100, EntityFactory.fx),
    };
    this.grid = new SpatialGrid(this.arenaW, this.arenaH, 96);

    this.stats = Build.compute(this.char, run.items, run.weapons, run.levelMods, run.abilities || []);
    this.player.maxHp = this.stats.maxHp;
    this.player.hp = Math.min(run.hp !== undefined ? run.hp : this.stats.maxHp, this.stats.maxHp);
    if (this.player.hp <= 0) this.player.hp = this.stats.maxHp;
    this.syncShells(true);

    this.wave = run.wave || 1;
    this.waveData = Waves.get(this.wave);
    this.waveMod = this.waveData.mod ? WAVE_MODS[this.waveData.mod] : null;
    // Daily challenges force a signature modifier on every non-boss wave.
    if (run.dailyMod && WAVE_MODS[run.dailyMod] && !this.waveData.boss) {
      this.waveMod = WAVE_MODS[run.dailyMod];
    }
    this.ecdysis = run.ecdysis || 0;
    this.waveTime = 0;
    this.waveDuration = this.waveData.duration;
    this.phase = 'intro';
    this.phaseTimer = 1.4;
    this.spawnAcc = 0;
    this.boss = null;
    this.bossIntro = 0;
    this.bossBar = 0;
    this.bossDefeated = false;
    this.waveEnded = false;
    this.levelQueue = [];
    this.caches = 0;
    this.banner = null;
    this.toast = null;
    this.hitStopTimer = 0;
    this.time = 0;
    this.killStreak = 0;
    this.killStreakTimer = 0;
    this.shotsFired = 0;
    this.damageThisWave = 0;
    this.noHitWave = true;
    this.softEver = false;
    this.firstShellBreak = false;
    this.tutorial = {
      move: false, auto: false, crumbs: false, shell: false, dash: false, soft: false, level: false, shop: false,
    };
    this.tutorialEnabled = !run.tutorialSeen && !this.headless;
    this.director = { nextSpawn: 0, bossSpawned: false, clears: 0 };
    this.localStats = {
      kills: 0, elites: 0, bosses: 0, damage: 0, crumbs: 0, moltBreaks: 0,
      buys: 0, rerolls: 0, time: 0, noHitWaves: 0,
      weaponDamage: {}, killsByWeapon: {},
    };
    this.fpsSample = 0;
    this.events = [];
    this.waveClearTimer = 0;
    this.botTarget = null;
    this.camX = this.player.x;
    this.camY = this.player.y;

    // Camera starts on the player.
    Gfx.cam.x = this.camX;
    Gfx.cam.y = this.camY;

    this.buildWeaponRuntime();
    this.abilityRuntime = [];
    this.lifestealBudget = 0;
    this.setupAbilities();
  }

  /* ------------------------------------------------------------------ *
   * BUILD / STATE
   * ------------------------------------------------------------------ */
  recompute() {
    const oldShells = this.player.shells.length;
    this.stats = Build.compute(this.char, this.run.items, this.run.weapons, this.run.levelMods, this.run.abilities || []);
    this.player.maxHp = this.stats.maxHp;
    this.player.hp = Math.min(this.player.hp, this.player.maxHp);
    this.player.pips = this.stats.pips;
    this.syncShells(false, oldShells);
    this.buildWeaponRuntime();
    this.run.maxHp = this.stats.maxHp;
  }

  buildWeaponRuntime() {
    const prev = this.weaponRuntime || [];
    this.weaponRuntime = this.run.weapons.map((w, i) => {
      const def = WEAPON_BY_ID[w.id];
      const old = prev.find((p) => p.id === w.id && p.tier === w.tier && !p.used);
      if (old) { old.used = true; old.slot = i; return old; }
      return { id: w.id, tier: w.tier, def, timer: 0.2, slot: i, used: false, shots: 0, wave: 0 };
    });
  }

  syncShells(full, oldCount) {
    const p = this.player;
    const max = this.stats.shells;
    p.shellMax = max;
    p.pips = this.stats.pips;
    if (full) {
      p.shells = [];
      for (let i = 0; i < max; i++) p.shells.push(p.pips);
      return;
    }
    // Grow: new layers are full. Shrink: remove from the end.
    while (p.shells.length < max) p.shells.push(p.pips);
    while (p.shells.length > max) p.shells.pop();
    for (let i = 0; i < p.shells.length; i++) {
      if (p.shells[i] > p.pips) p.shells[i] = p.pips;
    }
    if (oldCount !== undefined && p.shells.length > oldCount) {
      this.addFx('ring', p.x, p.y, { radius: 90, color: PAL.crumb, life: 0.4, width: 5 });
    }
  }

  /* ------------------------------------------------------------------ *
   * MAIN STEP
   * ------------------------------------------------------------------ */
  update(dt) {
    if (this.run.over) return;
    // Hit-stop pauses simulation for a few frames; it is a real time cost,
    // never applied to ordinary kills.
    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= dt;
      if (this.hitStopTimer <= 0) this.hitStopTimer = 0;
      return;
    }

    this.time += dt;
    this.localStats.time += dt;
    this.player.px = this.player.x;
    this.player.py = this.player.y;

    // Lifesteal has a per-second ceiling; otherwise a high-DPS build turns
    // every hit into a full heal and health stops mattering.
    this.lifestealBudget = 2.0 * dt;

    // Rebuild spatial hash.
    this.grid.clear();
    const enemies = this.pools.enemy.items;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.alive) this.grid.insert(e);
    }

    this.updatePlayer(dt);
    this.updateWeapons(dt);
    this.updateAbilities(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateMines(dt);
    this.updateClouds(dt);
    this.updateTurrets(dt);
    this.updateOrbs(dt);
    this.updateFx(dt);
    this.updateMarkers(dt);
    this.updatePickups(dt);
    this.updateParticles(dt);
    this.updateTexts(dt);
    this.updateDecals(dt);
    this.updateDirector(dt);
    this.updateCamera(dt);
    this.updateTutorial(dt);

    this.killStreakTimer -= dt;
    if (this.killStreakTimer <= 0) this.killStreak = 0;

    this.run.hp = this.player.hp;
    this.run.xp = this.run.xp;
    this.run.maxHp = this.player.maxHp;
    Gfx.updateShake(dt);
  }

  updateCamera(dt) {
    const p = this.player;
    const leadX = p.vx * 0.22, leadY = p.vy * 0.22;
    const tx = U.clamp(p.x + leadX, Config.W / 2, Math.max(Config.W / 2, this.arenaW - Config.W / 2));
    const ty = U.clamp(p.y + leadY, Config.H / 2, Math.max(Config.H / 2, this.arenaH - Config.H / 2));
    this.camX = U.damp(this.camX, tx, 8, dt);
    this.camY = U.damp(this.camY, ty, 8, dt);
    Gfx.cam.x = this.camX;
    Gfx.cam.y = this.camY;
  }

  /* ------------------------------------------------------------------ *
   * PLAYER
   * ------------------------------------------------------------------ */
  updatePlayer(dt) {
    const p = this.player;
    const s = this.stats;

    let ix = 0, iy = 0, mag = 0;
    if (this.bot) {
      const ax = this.botThink();
      ix = ax.x; iy = ax.y; mag = ax.mag;
    } else {
      const ax = Input.axis();
      ix = ax.x; iy = ax.y; mag = ax.mag;
    }

    const speed = s.moveSpeed * (p.soft > 0 ? 1.25 : 1);
    const needX = ix * speed * mag, needY = iy * speed * mag;

    // Snappy acceleration with a sharper reversal.
    let dvx = needX - p.vx, dvy = needY - p.vy;
    let dl = Math.sqrt(dvx * dvx + dvy * dvy);
    let accel = 3750;
    if (mag > 0.01 && (p.vx * needX + p.vy * needY) < 0) accel *= 2.2;
    if (mag < 0.01) accel = 5000;
    const step = accel * dt;
    if (dl > step) { p.vx += (dvx / dl) * step; p.vy += (dvy / dl) * step; }
    else { p.vx = needX; p.vy = needY; }

    // Dash.
    p.dashCd = Math.max(0, p.dashCd - dt);
    if (!this.bot && Input.pressed('dash') && p.dashCd <= 0 && p.dashing <= 0) this.startDash(ix, iy, mag);
    if (p.dashing > 0) {
      p.dashing -= dt;
      p.vx = p.dashDx * 1500;
      p.vy = p.dashDy * 1500;
      p.dashTrail -= dt;
      if (p.dashTrail <= 0) {
        p.dashTrail = 0.03;
        this.addParticles(p.x, p.y, 3, PAL.hero, 40, 12, 0.35, 'ring');
      }
      if (p.dashing <= 0) this.endDash();
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    // Slide along arena walls: independent axis clamping never sticks.
    const minX = p.r + 18, maxX = this.arenaW - p.r - 18;
    const minY = p.r + 18, maxY = this.arenaH - p.r - 18;
    if (p.x < minX) { p.x = minX; if (p.vx < 0) p.vx *= -0.15; }
    if (p.x > maxX) { p.x = maxX; if (p.vx > 0) p.vx *= -0.15; }
    if (p.y < minY) { p.y = minY; if (p.vy < 0) p.vy *= -0.15; }
    if (p.y > maxY) { p.y = maxY; if (p.vy > 0) p.vy *= -0.15; }

    const vlen = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    p.moving = vlen > 20 ? 1 : U.damp(p.moving, 0, 10, dt);
    if (vlen > 20) {
      p.aim = Math.atan2(p.vy, p.vx);
      p.faceX = U.damp(p.faceX, p.vx / vlen, 12, dt);
      p.faceY = U.damp(p.faceY, p.vy / vlen, 12, dt);
      p.walkPhase += vlen * dt * 0.035;
      p.lean = U.damp(p.lean, U.clamp(vlen / s.moveSpeed, 0, 1) * 0.18, 10, dt);
      p.dustTimer -= dt;
      if (p.dustTimer <= 0 && p.dashing <= 0) {
        p.dustTimer = 0.11;
        this.addParticles(p.x - p.faceX * 14, p.y - p.faceY * 14 + 14, 2, '#5c7a52', 26, 7, 0.4, 'circle');
      }
    } else {
      p.lean = U.damp(p.lean, 0, 8, dt);
      p.walkPhase = U.damp(p.walkPhase, 0, 6, dt);
    }
    // Squash & stretch from acceleration.
    const accelMag = Math.abs(needX - p.vx) + Math.abs(needY - p.vy);
    p.squash = U.damp(p.squash, mag > 0 ? U.clamp(accelMag / 1600, 0, 0.16) : 0, 9, dt);

    // Timers.
    p.invuln = Math.max(0, p.invuln - dt);
    p.soft = Math.max(0, p.soft - dt);
    p.flash = Math.max(0, p.flash - dt);
    p.hurtTimer = Math.max(0, p.hurtTimer - dt);
    p.blinkTimer -= dt;
    if (p.blinkTimer <= 0) { p.blink = 0.12; p.blinkTimer = 2.4 + this.rngFx.next() * 2.6; }
    p.blink = Math.max(0, p.blink - dt);

    // Regen.
    if (s.regen > 0 && p.hp > 0 && p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + s.regen * dt);
    }

    // Soft build interactions.
    this.softEver = this.softEver || p.soft > 0;

    // Player aura (Big Spoon etc.).
    const aura = s.specials.aura;
    if (aura && aura.dmg > 0) {
      this.auraTick = (this.auraTick || 0) + dt;
      if (this.auraTick >= 0.25) {
        this.auraTick = 0;
        const radius = aura.radius + s.range * 0.2;
        this.grid.query(p.x, p.y, radius, (e) => {
          this.damageEnemy(e, aura.dmg * 0.25, { color: PAL.gold, source: 'aura', noCrit: true, knock: 20 });
        });
        this.addFx('ring', p.x, p.y, { radius: radius, color: PAL.crumb, life: 0.25, width: 3 });
      }
    }

    // Thorns are handled when contact damage occurs.
  }

  startDash(ix, iy, mag) {
    const p = this.player;
    let dx = ix, dy = iy;
    if (mag < 0.1) { dx = p.faceX; dy = p.faceY; }
    const l = Math.sqrt(dx * dx + dy * dy) || 1;
    p.dashDx = dx / l; p.dashDy = dy / l;
    p.dashing = 0.15;
    p.invuln = Math.max(p.invuln, this.char.special.phaseDash ? 0.34 : 0.22);
    p.dashCd = p.dashCdMax = Math.max(0.6, this.stats.dashCd) * (1 - (this.stats.specials.dashCd || 0));
    p.dashCd = p.dashCdMax;
    if (this.char.special.dashRoll) { p.dashing = 0.28; p.invuln = Math.max(p.invuln, 0.32); }
    p.dustTimer = 0;
    this.addParticles(p.x, p.y, 10, PAL.creamDim, 90, 12, 0.3, 'circle');
    if (!this.headless) Audio.sfx('dash', { vol: 0.7 });
    if (this.stats.specials.webOnDash) {
      this.spawnCloud(p.x, p.y, this.stats.specials.webOnDash.radius || 100, this.stats.specials.webOnDash.life || 4,
        0, '#d7dfe5', true, this.stats.specials.webOnDash.slow || 0.5);
    }
  }

  endDash() {
    const p = this.player;
    const db = this.stats.specials.dashBlast;
    if (db) {
      this.grid.query(p.x, p.y, db.radius, (e) => {
        this.damageEnemy(e, db.dmg, { color: PAL.heroLt, source: 'dash', knock: 260 });
      });
      this.addFx('explosion', p.x, p.y, { radius: db.radius, color: PAL.heroLt, life: 0.28, width: 5 });
      this.addParticles(p.x, p.y, 14, PAL.heroLt, 220, 9, 0.4, 'shard');
      Gfx.addTrauma(0.12);
    }
    // Reset velocity so the dash does not copy into a normal run.
    p.vx *= 0.35;
    p.vy *= 0.35;
  }

  /* ------------------------------------------------------------------ *
   * WEAPONS
   * ------------------------------------------------------------------ */
  updateWeapons(dt) {
    const p = this.player;
    const s = this.stats;
    const weapons = this.weaponRuntime;
    const n = weapons.length;
    p.orbitAngle += dt * 0.9;
    const manual = !this.bot && Save.settings.manualAim;
    let mouseWorld = null;
    if (manual) {
      mouseWorld = Gfx.screenToWorld(Gfx.mouseX, Gfx.mouseY);
    }

    for (let i = 0; i < n; i++) {
      const w = weapons[i];
      const def = w.def;
      if (!def) continue;
      w.timer -= dt;
      const range = Build.range(def, s) + 10;
      const slotAngle = -Math.PI / 2 + (i / Math.max(1, n)) * U.TAU;
      const px = p.x + Math.cos(slotAngle) * 30;
      const py = p.y + Math.sin(slotAngle) * 30;

      let target = null;
      let aim = p.aim;
      if (def.attack.kind !== 'heal' && def.attack.kind !== 'turret') {
        // Bosses outrank the swarm: otherwise a screen full of adds means the
        // boss can never be targeted and the wave stalls forever.
        const b = this.boss;
        if (b && b.alive && U.dist(p.x, p.y, b.x, b.y) <= range + b.r) target = b;
        else target = this.grid.nearest(p.x, p.y, range, (e) => e.alive);
      }
      // Manual aim changes where the shot goes, not whether the weapon can
      // fire. Keep the target only as the eligibility check; otherwise turning
      // the setting on silently disabled every normal weapon.
      if (manual && mouseWorld) {
        aim = Math.atan2(mouseWorld.y - p.y, mouseWorld.x - p.x);
      } else if (target) {
        aim = Math.atan2(target.y - p.y, target.x - p.x);
      }
      if (w.timer <= 0) {
        if (def.attack.kind === 'heal') {
          if (p.hp < p.maxHp || this.shellPipsLow()) {
            this.fireWeapon(w, aim, px, py, target);
            w.timer = Build.cooldown(def, s, w.tier);
          } else {
            w.timer = 0.2;
          }
        } else if (def.attack.kind === 'turret') {
          this.fireWeapon(w, aim, px, py, target);
          w.timer = Build.cooldown(def, s, w.tier);
        } else if (target) {
          this.fireWeapon(w, aim, px, py, target);
          w.timer = Build.cooldown(def, s, w.tier);
        }
      }
    }
  }

  /* ------------------------------------------------------------------ *
   * RELIC ABILITIES
   * ------------------------------------------------------------------ */
  setupAbilities() {
    this.abilities = (this.run.abilities || []).map((id) => ABILITY_BY_ID[id]).filter(Boolean);
    this.abilityRuntime = this.abilities
      .filter((a) => a.effect && a.effect !== 'passive' && a.effect !== 'hive')
      .map((def, i) => ({ def, timer: 1.4 + i * 0.7 }));
    if (this.abilities.some((a) => a.effect === 'hive')) this.spawnHiveTurrets();
  }

  updateAbilities(dt) {
    if (this.phase !== 'fight' || this.waveEnded) return;
    for (let i = 0; i < this.abilityRuntime.length; i++) {
      const cast = this.abilityRuntime[i];
      cast.timer -= dt;
      cast.flash = Math.max(0, (cast.flash || 0) - dt);
      if (cast.timer <= 0) {
        cast.timer = Math.max(0.5, cast.def.cooldown || 10);
        cast.flash = 0.45;
        this.castAbility(cast.def);
      }
    }
  }

  abilityPower(def) {
    return (def.damage + (def.waveDamage || 0) * this.wave) *
      (1 + this.stats.dmgPct * 0.4 + this.stats.elemPct * 0.2);
  }

  castAbility(def) {
    if (!def) return;
    if (def.effect === 'stormcall' || def.effect === 'chain') this.castStormcall(def);
    else if (def.effect === 'singularity') this.castSingularity(def);
    else if (def.effect === 'eclipse') this.castEclipse(def);
    else if (def.effect === 'devour') this.castWorldeater(def);
    else if (def.effect === 'nova') this.castNova(def);
    else if (def.effect === 'meteor') this.castMeteor(def);
    else if (def.effect === 'mire') this.castMire(def);
    else if (def.effect === 'volley') this.castVolley(def);
    else if (def.effect === 'mend') this.castMend(def);
    else if (def.effect === 'execute') this.castExecute(def);
    else if (def.effect === 'feast') this.castFeast(def);
    else if (def.effect === 'summon') this.castSummon(def);
    else if (def.effect === 'pull') this.castPull(def);
  }

  castStormcall(def) {
    const p = this.player;
    const hit = {};
    let fromX = p.x, fromY = p.y;
    const dmg = this.abilityPower(def);
    const targets = def.targets || 6;
    for (let i = 0; i < targets; i++) {
      const target = this.grid.nearest(fromX, fromY, def.radius || 520, (e) => e.alive && !hit[e.uid]);
      if (!target) break;
      hit[target.uid] = true;
      const tx = target.x, ty = target.y;
      this.addFx('chain', fromX, fromY, { x2: tx, y2: ty, color: def.color, life: 0.18, width: 5 });
      this.addParticles(tx, ty, 7, def.color, 130, 7, 0.35, 'spark');
      target.slowPct = Math.max(target.slowPct || 0, def.slow != null ? def.slow : 0.45);
      target.slowTime = Math.max(target.slowTime || 0, def.slowTime || 1.2);
      this.damageEnemy(target, dmg, { color: def.color, source: def.id, knock: 70, noCrit: true });
      fromX = tx; fromY = ty;
    }
    this.addFx('ring', p.x, p.y, { radius: 42, color: def.color, life: 0.25, width: 4 });
    this.addParticles(p.x, p.y, 10, def.color, 120, 8, 0.35, 'spark');
    if (!this.headless) Audio.sfx('chain', { vol: 0.65, pitch: 1.25 });
  }

  castSingularity(def) {
    const p = this.player;
    const radius = def.radius || 520;
    const dmg = this.abilityPower(def);
    const targets = [];
    this.grid.query(p.x, p.y, radius, (e) => { if (e.alive) targets.push(e); });
    for (let i = 0; i < targets.length; i++) {
      const e = targets[i];
      if (!e.alive) continue;
      if (!e.boss) {
        const dx = p.x - e.x, dy = p.y - e.y;
        e.x += dx * 0.42;
        e.y += dy * 0.42;
      }
      e.slowPct = Math.max(e.slowPct || 0, 0.6);
      e.slowTime = Math.max(e.slowTime || 0, 1.5);
      this.damageEnemy(e, dmg, { color: def.color, source: 'singularity', knock: 220, noCrit: true });
    }
    this.addFx('ring', p.x, p.y, { radius, color: def.color, life: 0.5, width: 10 });
    this.addFx('ring', p.x, p.y, { radius: 90, color: PAL.cream, life: 0.32, width: 5 });
    this.addParticles(p.x, p.y, 30, def.color, 280, 11, 0.55, 'spark');
    Gfx.addTrauma(0.35);
    this.hitStopTimer = Math.max(this.hitStopTimer, 0.04);
    if (!this.headless) Audio.sfx('explode', { vol: 0.7, pitch: 0.8 });
  }

  castEclipse(def) {
    const p = this.player;
    const dmg = this.abilityPower(def);
    const radius = def.radius || 900;
    // Enemy projectiles dissolve in the dark.
    for (const pr of this.pools.projectile.items) {
      if (!pr.alive || pr.owner !== 2) continue;
      if (U.dist2(pr.x, pr.y, p.x, p.y) > radius * radius) continue;
      pr.alive = false;
      this.pools.projectile.live = Math.max(0, this.pools.projectile.live - 1);
      this.addParticles(pr.x, pr.y, 3, def.color, 80, 5, 0.3, 'circle');
    }
    this.grid.query(p.x, p.y, radius, (e) => {
      if (!e.alive) return;
      e.slowPct = Math.max(e.slowPct || 0, 0.7);
      e.slowTime = Math.max(e.slowTime || 0, 3);
      this.damageEnemy(e, dmg, { color: def.color, source: 'eclipse', knock: 180, noCrit: true });
    });
    this.addFx('explosion', p.x, p.y, { radius, color: def.color, life: 0.55, width: 12 });
    this.addFx('ring', p.x, p.y, { radius: 170, color: PAL.ink, life: 0.4, width: 8 });
    this.addParticles(p.x, p.y, 38, def.color, 320, 12, 0.7, 'spark');
    Gfx.addTrauma(0.55);
    this.hitStopTimer = Math.max(this.hitStopTimer, 0.06);
    if (!this.headless) Audio.sfx('killBig', { vol: 0.65, pitch: 0.8 });
  }

  castWorldeater(def) {
    const p = this.player;
    const radius = def.radius || 650;
    const candidates = [];
    this.grid.query(p.x, p.y, radius, (e) => { if (e.alive) candidates.push(e); });
    candidates.sort((a, b) => U.dist2(p.x, p.y, a.x, a.y) - U.dist2(p.x, p.y, b.x, b.y));
    const targets = def.targets || 6;
    let eaten = 0;
    const bossDmg = this.abilityPower(def);
    for (let i = 0; i < candidates.length && eaten < targets; i++) {
      const e = candidates[i];
      if (!e.alive) continue;
      const ex = e.x, ey = e.y;
      this.addFx('ring', ex, ey, { radius: 36, color: def.color, life: 0.3, width: 5 });
      this.addParticles(ex, ey, 12, def.color, 180, 8, 0.45, 'spark');
      if (e.boss) {
        this.damageEnemy(e, bossDmg, { color: def.color, source: 'worldeater', knock: 0, noCrit: true });
      } else if ((e.invuln || 0) <= 0) {
        this.addText(ex, ey - 24, 'DEVOURED', def.color, 20, false);
        this.killEnemy(e, { source: 'worldeater' });
        eaten++;
      }
    }
    const heal = p.maxHp * 0.10;
    p.hp = Math.min(p.maxHp, p.hp + heal);
    this.addText(p.x, p.y - 52, '+' + Math.round(heal), PAL.dew, 22, false);
    this.addFx('ring', p.x, p.y, { radius: 150, color: def.color, life: 0.4, width: 7 });
    Gfx.addTrauma(0.3);
    if (!this.headless) Audio.sfx('killBig', { vol: 0.65, pitch: 1.2 });
  }

  castNova(def) {
    const p = this.player;
    const dmg = this.abilityPower(def);
    const radius = def.radius || 360;
    let hits = 0;
    this.grid.query(p.x, p.y, radius, (e) => {
      if (!e.alive) return;
      if (def.slow) {
        e.slowPct = Math.max(e.slowPct || 0, def.slow);
        e.slowTime = Math.max(e.slowTime || 0, def.slowTime || 2);
      }
      if (this.damageEnemy(e, dmg, { color: def.color, source: def.id, knock: def.knock || 0, noCrit: true }) > 0) hits++;
    });
    this.addFx('explosion', p.x, p.y, { radius, color: def.color, life: 0.45, width: 10 });
    this.addFx('ring', p.x, p.y, { radius: Math.min(radius, 220), color: PAL.cream, life: 0.28, width: 4 });
    this.addParticles(p.x, p.y, 22, def.color, 240, 10, 0.5, 'spark');
    if (hits) this.addText(p.x, p.y - 64, Math.round(dmg) + ' NOVA', def.color, 22, false);
    Gfx.addTrauma(0.25);
    if (!this.headless) Audio.sfx('explode', { vol: 0.55, pitch: 1.1 });
  }

  castMeteor(def) {
    const p = this.player;
    const candidates = [];
    this.grid.query(p.x, p.y, Math.max(620, (def.radius || 180) * 3), (e) => { if (e.alive) candidates.push(e); });
    candidates.sort((a, b) => U.dist2(p.x, p.y, a.x, a.y) - U.dist2(p.x, p.y, b.x, b.y));
    const count = Math.min(def.targets || 3, candidates.length);
    const dmg = this.abilityPower(def);
    for (let i = 0; i < count; i++) {
      const target = candidates[i];
      if (!target || !target.alive) continue;
      const tx = target.x, ty = target.y;
      const radius = def.radius || 180;
      this.grid.query(tx, ty, radius, (e) => {
        if (e.alive) this.damageEnemy(e, dmg, { color: def.color, source: def.id, knock: 100, noCrit: true });
      });
      if (def.cloudDps) {
        this.spawnCloud(tx, ty, radius * 0.8, def.cloudTime || 3,
          def.cloudDps + (def.cloudWaveDps || 0) * this.wave, def.color, true, def.cloudSlow || 0);
      }
      this.addFx('explosion', tx, ty, { radius, color: def.color, life: 0.4, width: 8 });
      this.addParticles(tx, ty, 16, def.color, 220, 9, 0.45, 'spark');
    }
    if (count) {
      Gfx.addTrauma(0.3);
      if (!this.headless) Audio.sfx('explode', { vol: 0.6, pitch: 0.85 });
    }
  }

  castMire(def) {
    const p = this.player;
    const candidates = [];
    this.grid.query(p.x, p.y, def.radius || 620, (e) => { if (e.alive) candidates.push(e); });
    candidates.sort((a, b) => U.dist2(p.x, p.y, a.x, a.y) - U.dist2(p.x, p.y, b.x, b.y));
    const count = Math.min(def.targets || 3, candidates.length);
    for (let i = 0; i < count; i++) {
      const e = candidates[i];
      if (!e || !e.alive) continue;
      this.spawnCloud(e.x, e.y, def.cloudRadius || 90, def.cloudLife || 4,
        def.cloudDps + (def.cloudWaveDps || 0) * this.wave, def.color, true, def.cloudSlow || 0);
      this.addFx('ring', e.x, e.y, { radius: def.cloudRadius || 90, color: def.color, life: 0.32, width: 4 });
      this.addParticles(e.x, e.y, 8, def.color, 100, 6, 0.4, 'circle');
    }
    if (count && !this.headless) Audio.sfx('magic', { vol: 0.45, pitch: 0.85 });
  }

  castVolley(def) {
    const p = this.player;
    const dmg = this.abilityPower(def);
    const count = def.count || 8;
    const crit = { chance: this.stats.crit, mul: 2 + this.stats.critMult };
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * U.TAU + 0.15;
      this.spawnProjectile(p.x, p.y, angle, 680, dmg, {
        def, color: def.color, life: 0.8, size: 6, pierce: def.pierce || 0, crit,
      });
    }
    this.addFx('ring', p.x, p.y, { radius: 60, color: def.color, life: 0.25, width: 4 });
    this.addParticles(p.x, p.y, 12, def.color, 140, 7, 0.3, 'spark');
    if (!this.headless) Audio.sfx('shot', { vol: 0.55, pitch: 1.25 });
  }

  castMend(def) {
    const p = this.player;
    const heal = Math.max(2, Math.round(p.maxHp * (def.healPct || 0.12)));
    const before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + heal);
    if (p.shells.length < p.shellMax) {
      // Prefer restoring a missing layer; a full ring gets a pip refill.
      p.shells.push(Math.min(p.pips, def.pips || 1));
    } else if (p.shells.length > 0) {
      const i = p.shells.length - 1;
      p.shells[i] = Math.min(p.pips, p.shells[i] + (def.pips || 1));
    }
    this.addText(p.x, p.y - 48, '+' + Math.round(p.hp - before), PAL.dew, 24, false);
    this.addFx('ring', p.x, p.y, { radius: 110, color: def.color, life: 0.4, width: 6 });
    this.addParticles(p.x, p.y, 20, def.color, 150, 8, 0.5, 'spark');
    if (!this.headless) Audio.sfx('heal', { vol: 0.7 });
  }

  castExecute(def) {
    const p = this.player;
    const dmg = this.abilityPower(def);
    const radius = def.radius || 450;
    const threshold = def.executeBelow || 0.3;
    let killed = 0;
    this.grid.query(p.x, p.y, radius, (e) => {
      if (!e.alive) return;
      if (!e.boss && e.hp <= e.maxHp * threshold && (e.invuln || 0) <= 0) {
        this.addText(e.x, e.y - 28, 'MARKED', def.color, 18, false);
        this.killEnemy(e, { source: def.id });
        killed++;
      } else {
        this.damageEnemy(e, dmg, { color: def.color, source: def.id, knock: 150, noCrit: true });
      }
    });
    this.addFx('explosion', p.x, p.y, { radius, color: def.color, life: 0.4, width: 7 });
    if (killed) this.addText(p.x, p.y - 64, killed + ' EXECUTED', def.color, 22, false);
    if (!this.headless) Audio.sfx('crit', { vol: 0.55, pitch: 0.85 });
  }

  castFeast(def) {
    const p = this.player;
    const dmg = this.abilityPower(def);
    const radius = def.radius || 480;
    let hits = 0;
    this.grid.query(p.x, p.y, radius, (e) => {
      if (!e.alive) return;
      if (this.damageEnemy(e, dmg, { color: def.color, source: def.id, knock: 80, noCrit: true }) > 0) hits++;
    });
    const heal = p.maxHp * Math.min(def.healCap || 0.2, (def.healPerHit || 0.02) * hits);
    if (heal > 0) {
      p.hp = Math.min(p.maxHp, p.hp + heal);
      this.addText(p.x, p.y - 54, '+' + Math.round(heal), PAL.dew, 24, false);
    }
    this.addFx('ring', p.x, p.y, { radius, color: def.color, life: 0.45, width: 9 });
    this.addParticles(p.x, p.y, 26, def.color, 220, 9, 0.55, 'shard');
    Gfx.addTrauma(0.22);
    if (!this.headless) Audio.sfx('killBig', { vol: 0.5, pitch: 1.3 });
  }

  castSummon(def) {
    const p = this.player;
    const count = def.count || 3;
    const dmg = this.abilityPower(def);
    let spawned = 0;
    for (let i = 0; i < count; i++) {
      const t = this.pools.turret.spawn();
      if (!t) break;
      spawned++;
      const a = (i / count) * U.TAU;
      t.alive = true;
      t.x = U.clamp(p.x + Math.cos(a) * 76, 40, this.arenaW - 40);
      t.y = U.clamp(p.y + Math.sin(a) * 76, 40, this.arenaH - 40);
      t.px = t.x; t.py = t.y;
      t.life = 9999; t.maxLife = 9999;
      t.fireCd = 0.46; t.cd = 0.15 + i * 0.12;
      t.dmg = dmg; t.range = def.turretRange || 540; t.angle = 0;
      t.color = def.color; t.flash = 0; t.fromWeapon = def.id;
      t.critChance = this.stats.crit; t.critMul = 2 + this.stats.critMult;
      this.addParticles(t.x, t.y, 8, def.color, 100, 6, 0.4, 'spark');
    }
    this.addFx('ring', p.x, p.y, { radius: 110, color: def.color, life: 0.35, width: 5 });
    if (spawned < count) this.addText(p.x, p.y - 58, 'SENTRIES FULL', def.color, 16, false);
    if (!this.headless) Audio.sfx('support', { vol: 0.55, pitch: 1.25 });
  }

  castPull(def) {
    const p = this.player;
    const dmg = this.abilityPower(def);
    const radius = def.radius || 600;
    const pull = def.pull || 0.5;
    const targets = [];
    this.grid.query(p.x, p.y, radius, (e) => { if (e.alive) targets.push(e); });
    for (let i = 0; i < targets.length; i++) {
      const e = targets[i];
      if (!e.alive) continue;
      if (!e.boss) {
        e.x += (p.x - e.x) * pull;
        e.y += (p.y - e.y) * pull;
      }
      if (def.slow) {
        e.slowPct = Math.max(e.slowPct || 0, def.slow);
        e.slowTime = Math.max(e.slowTime || 0, def.slowTime || 2);
      }
      this.damageEnemy(e, dmg, { color: def.color, source: def.id, knock: 0, noCrit: true });
    }
    this.addFx('explosion', p.x, p.y, { radius, color: def.color, life: 0.4, width: 8 });
    this.addParticles(p.x, p.y, 24, def.color, 260, 10, 0.5, 'spark');
    Gfx.addTrauma(0.3);
    if (!this.headless) Audio.sfx('explode', { vol: 0.55, pitch: 0.75 });
  }

  spawnHiveTurrets() {
    const p = this.player;
    const dmg = (14 + this.wave * 2.2) * (1 + this.stats.dmgPct * 0.5);
    for (let i = 0; i < 2; i++) {
      const t = this.pools.turret.spawn();
      if (!t) continue;
      t.alive = true;
      t.x = U.clamp(p.x + (i === 0 ? -62 : 62), 60, this.arenaW - 60);
      t.y = U.clamp(p.y - 42, 60, this.arenaH - 60);
      t.px = t.x; t.py = t.y;
      // The swarm's world is recreated each wave, so these can safely last the
      // whole wave (including a long boss phase) without becoming permanent.
      t.life = 9999; t.maxLife = 9999;
      t.fireCd = 0.36; t.cd = 0.2 + i * 0.12;
      t.dmg = dmg; t.range = 560; t.angle = 0;
      t.color = '#ffd76a'; t.flash = 0; t.fromWeapon = 'hive_sovereign';
      t.critChance = this.stats.crit; t.critMul = 2 + this.stats.critMult;
    }
  }

  shellPipsLow() {
    const shells = this.player.shells;
    if (!shells.length) return false;
    return shells[0] < this.player.pips;
  }

  fireWeapon(w, angle, px, py, target) {
    const def = w.def;
    const s = this.stats;
    const tier = w.tier;
    const kind = def.attack.kind;
    const dmg = Build.damage(def, s, tier, this.player.shells.length);
    const crit = Build.crit(def, s);
    const knock = Build.knock(def, s);
    const range = Build.range(def, s);
    const color = def.color;
    const sfx = def.sfx;
    w.shots++;
    this.shotsFired++;

    // EveryNth: global shot counter across weapons.
    let huge = false;
    const every = s.specials.everyNth;
    if (every && every.n > 0) {
      this.shotCounter = (this.shotCounter || 0) + 1;
      if (this.shotCounter % every.n === 0) huge = true;
    }
    let finalDmg = dmg * (huge ? (every ? every.mult : 1) : 1);

    if (sfx && !this.headless) Audio.sfx(sfx, { vol: 0.7, pitch: 0.94 + tier * 0.03 });

    switch (kind) {
      case 'thrust': {
        const len = Math.min(range, (def.attack.len || range) + Math.max(0, s.range));
        const wid = def.attack.w || 40;
        const cx = px + Math.cos(angle) * len / 2;
        const cy = py + Math.sin(angle) * len / 2;
        this.grid.query(cx, cy, len / 2 + 30, (e) => {
          // Distance from the enemy to the thrust line.
          const ox = e.x - px, oy = e.y - py;
          const proj = ox * Math.cos(angle) + oy * Math.sin(angle);
          if (proj < -10 || proj > len + e.r) return;
          const perp = Math.abs(-ox * Math.sin(angle) + oy * Math.cos(angle));
          if (perp > wid / 2 + e.r) return;
          this.damageEnemy(e, finalDmg, { crit, knock, color, source: def.id, angle });
        });
        this.addFx('thrust', px, py, { angle, radius: len, width: wid, color, life: 0.16 });
        break;
      }
      case 'swing': {
        const radius = Math.min(range, (def.attack.radius || range) + Math.max(0, s.range));
        const arc = def.attack.arc || 2.2;
        const passes = def.attack.count || 1;
        for (let pass = 0; pass < passes; pass++) {
          const off = (pass - (passes - 1) / 2) * (def.attack.spread || 0.4);
          this.applyArcDamage(px, py, radius, angle + off, arc, finalDmg, crit, knock, def);
        }
        this.addFx('swing', px, py, { angle, arc, radius, color, life: 0.2, width: 7 });
        if (def.attack.cloud) {
          const cl = def.attack.cloud;
          this.spawnCloud(px + Math.cos(angle) * radius * 0.7, py + Math.sin(angle) * radius * 0.7, cl.radius, cl.life, cl.dps, PAL.acid, true, 0);
        }
        break;
      }
      case 'slam': {
        const radius = Math.min(range, (def.attack.radius || 96) + Math.max(0, s.range));
        this.grid.query(px, py, radius, (e) => {
          this.damageEnemy(e, finalDmg, { crit, knock, color, source: def.id, angle });
        });
        this.addFx('explosion', px, py, { radius, color, life: 0.28, width: 6 });
        this.addParticles(px, py, 10, color, 160, 8, 0.35, 'shard');
        Gfx.addTrauma(0.08);
        break;
      }
      case 'spin': {
        const f = this.addFx('spin', px, py, {
          radius: Math.min(range, (def.attack.radius || 108) + Math.max(0, s.range)), color, life: def.attack.duration || 0.55,
          damage: finalDmg, hitsLeft: def.attack.hits || 4, tickRate: (def.attack.duration || 0.55) / (def.attack.hits || 4),
        });
        if (f) { f.angle = angle; f.knock = knock; f.critChance = crit.chance; f.critMul = crit.mul; }
        break;
      }
      case 'cone': {
        const radius = Math.min(range, (def.attack.radius || range) + Math.max(0, s.range));
        const arc = def.attack.arc || 1.1;
        this.applyArcDamage(px, py, radius, angle, arc, finalDmg, crit, knock, def);
        this.addFx('swing', px, py, { angle, arc, radius, color, life: 0.24, width: 9 });
        this.addParticles(px + Math.cos(angle) * radius * 0.6, py + Math.sin(angle) * radius * 0.6, 12, color, 160, 7, 0.4, 'circle');
        break;
      }
      case 'chain': {
        this.fireChain(def, px, py, angle, target, finalDmg, crit, knock, color);
        break;
      }
      case 'cloud': {
        const a = def.attack;
        let cx = target ? target.x : px + Math.cos(angle) * (a.throwRange || 300);
        let cy = target ? target.y : py + Math.sin(angle) * (a.throwRange || 300);
        const d = U.dist(px, py, cx, cy);
        const maxD = a.throwRange || 300;
        if (d > maxD) { cx = px + (cx - px) / d * maxD; cy = py + (cy - py) / d * maxD; }
        this.spawnCloud(cx, cy, a.radius, a.life, a.dps, color, true, 0);
        this.addFx('ring', cx, cy, { radius: a.radius, color, life: 0.35, width: 4 });
        break;
      }
      case 'ring': {
        const count = def.attack.count || 8;
        for (let i = 0; i < count; i++) {
          const a = angle + (i / count) * U.TAU;
          this.spawnProjectile(px, py, a, def.attack.speed, finalDmg, {
            def, crit, knock, color, size: def.attack.size, life: def.attack.life, huge,
          });
        }
        break;
      }
      case 'spread': {
        const count = def.attack.count || 3;
        const spread = def.attack.spread || 0.3;
        for (let i = 0; i < count; i++) {
          const a = angle + (i - (count - 1) / 2) * (spread / Math.max(1, count - 1)) * 1.5;
          this.spawnProjectile(px, py, a, def.attack.speed, finalDmg, {
            def, crit, knock, color, size: def.attack.size, life: def.attack.life, huge,
          });
        }
        break;
      }
      case 'boomerang': {
        this.spawnProjectile(px, py, angle, def.attack.speed, finalDmg, {
          def, crit, knock, color, size: def.attack.size, life: def.attack.life,
          boomerang: 1, pierce: def.attack.pierce || 99, huge,
        });
        break;
      }
      case 'shot':
      case 'pierce': {
        this.spawnProjectile(px, py, angle, def.attack.speed, finalDmg, {
          def, crit, knock, color, size: def.attack.size, life: def.attack.life,
          pierce: def.attack.pierce || 0, bounce: def.attack.bounce || 0,
          homing: def.attack.homing || 0, slow: def.attack.slow, slowTime: def.attack.slowTime,
          huge,
        });
        break;
      }
      case 'lob': {
        const a = def.attack;
        // Lobbed shots target the enemy's current position.
        const speed = a.speed || 650;
        let dist = target ? U.dist(px, py, target.x, target.y) : 300;
        dist = Math.min(dist, range);
        const tx = target ? target.x : px + Math.cos(angle) * dist;
        const ty = target ? target.y : py + Math.sin(angle) * dist;
        const len = Math.max(40, U.dist(px, py, tx, ty));
        this.spawnProjectile(px, py, angle, speed, finalDmg, {
          def, crit, knock, color, size: a.size, life: len / speed,
          explode: a.explode || 80, cloud: a.cloud || null, splitInto: a.splitInto || 0, huge,
        });
        break;
      }
      case 'mine': {
        const a = def.attack;
        const mx = px + Math.cos(angle) * 46;
        const my = py + Math.sin(angle) * 46;
        const m = this.pools.mine.spawn();
        if (m) {
          m.x = mx; m.y = my; m.px = mx; m.py = my;
          m.r = 12; m.life = a.life || 14; m.maxLife = m.life;
          m.trigger = a.trigger || 52; m.explode = a.explode || 100;
          m.dmg = finalDmg; m.slowPct = a.slow || 0; m.slowTime = a.slowTime || 0;
          m.armed = 0.25; m.color = color; m.trait = a.slow ? 'web' : 'bomb';
        }
        break;
      }
      case 'turret': {
        const a = def.attack;
        let t = null;
        const items = this.pools.turret.items;
        for (let i = 0; i < items.length; i++) if (items[i].alive && items[i].fromWeapon === def.id) { t = items[i]; break; }
        if (!t) t = this.pools.turret.spawn();
        if (t) {
          if (!t.alive) t.alive = true;
          t.x = px; t.y = py; t.px = px; t.py = py;
          t.life = a.life || 12; t.maxLife = t.life;
          t.fireCd = 0.2; t.cd = a.fireCd || 0.55; t.dmg = finalDmg * 0.6;
          t.range = a.turretRange || 440; t.color = color; t.fromWeapon = def.id;
          t.critChance = crit.chance; t.critMul = crit.mul;
        }
        break;
      }
      case 'orbit': {
        const a = def.attack;
        let count = 0;
        for (const o of this.pools.orb.items) if (o.alive && o.fromWeapon === def.id) count++;
        if (count < (a.maxOrbs || 3)) {
          const o = this.pools.orb.spawn();
          if (o) {
            o.alive = true;
            o.angle = (count / (a.maxOrbs || 3)) * U.TAU;
            o.radius = a.radius || 130;
            o.speed = a.speed || 2.2;
            o.dmg = finalDmg;
            o.size = a.size || 15;
            o.color = color;
            o.fromWeapon = def.id;
            o.x = px; o.y = py;
            o.critChance = crit.chance;
            o.critMul = crit.mul;
            o.life = 9999;
          }
        } else {
          // Refresh duration on existing plates.
          for (const o of this.pools.orb.items) if (o.alive && o.fromWeapon === def.id) o.dmg = finalDmg;
        }
        break;
      }
      case 'heal': {
        const a = def.attack;
        if (this.player.hp < this.player.maxHp) {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + a.amount);
          this.addText(this.player.x, this.player.y - 40, '+' + a.amount, PAL.dew, 24, false);
        }
        if (a.alsoShield) {
          for (let i = 0; i < this.player.shells.length; i++) {
            if (this.player.shells[i] < this.player.pips) { this.player.shells[i]++; break; }
          }
        }
        this.addFx('ring', this.player.x, this.player.y, { radius: 70, color: PAL.dew, life: 0.4, width: 4 });
        this.addParticles(this.player.x, this.player.y - 10, 8, PAL.dew, 60, 7, 0.6, 'circle');
        if (!this.headless) Audio.sfx('heal', { vol: 0.6 });
        break;
      }
      default:
        break;
    }
  }

  applyArcDamage(x, y, radius, angle, arc, dmg, crit, knock, def) {
    this.grid.query(x, y, radius, (e) => {
      const a = Math.atan2(e.y - y, e.x - x);
      if (Math.abs(U.angleDiff(angle, a)) > arc / 2 + Math.atan2(e.r, Math.max(1, U.dist(x, y, e.x, e.y)))) return;
      this.damageEnemy(e, dmg, {
        crit, knock, color: def.color, source: def.id, angle,
        poison: def.attack.poison || 0,
      });
    });
  }

  fireChain(def, px, py, angle, target, dmg, crit, knock, color) {
    const a = def.attack;
    let fromX = px, fromY = py;
    let current = target;
    const max = a.chain || 3;
    const range = a.range || 240;
    const hit = new Set();
    for (let i = 0; i < max; i++) {
      if (!current) {
        current = this.grid.nearest(fromX, fromY, range, (e) => !hit.has(e.uid) && e.alive);
        if (!current) break;
      }
      hit.add(current.uid);
      this.damageEnemy(current, dmg, { crit, knock: knock * 0.5, color, source: def.id, angle });
      this.addFx('chain', fromX, fromY, {
        x2: current.x, y2: current.y, color, life: 0.18, width: 5,
      });
      fromX = current.x; fromY = current.y;
      current = this.grid.nearest(fromX, fromY, range, (e) => !hit.has(e.uid) && e.alive);
    }
    if (!this.headless) Audio.sfx('magic', { vol: 0.4 });
  }

  resetProjectile(p, owner) {
    // Pool slots are reused across both factions. Reset every field that can
    // leak state; otherwise a player shot can inherit owner 2 and hurt its
    // owner, or a fresh shot can inherit a returning/boomerang flag.
    p.owner = owner;
    p.r = 6; p.life = 1; p.maxLife = 1; p.dmg = 1;
    p.pierce = 0; p.bounce = 0; p.homing = 0; p.boomerang = 0;
    p.angle = 0; p.spin = 0; p.color = '#fff'; p.size = 3;
    p.kind = 'shot'; p.glow = false; p.trail = 0; p.trailTimer = 0;
    p.slowPct = 0; p.slowTime = 0; p.poison = 0; p.burn = 0;
    p.explode = 0; p.cloud = null; p.splitInto = 0; p.chain = 0;
    p.critChance = 0; p.critMul = 2; p.knock = 0;
    p.hitIds.length = 0; p.hitCount = 0; p.shape = 0; p.huge = false;
    p.shakeOnHit = 0; p.gravity = 0; p.z = 0;
    p.fromWeapon = ''; p.damageType = ''; p.bounced = 0;
    p.splitUsed = false; p.chainUsed = false; p.lob = 0;
    p.targetX = 0; p.targetY = 0; p.returning = 0; p.accel = 0; p.maxSpeed = 0;
  }

  spawnProjectile(x, y, angle, speed, dmg, opts) {
    opts = opts || {};
    const def = opts.def;
    const s = this.stats;
    const p = this.pools.projectile.spawn();
    if (!p) return null;
    this.resetProjectile(p, 1);
    const a = def.attack;
    p.x = x; p.y = y; p.px = x; p.py = y;
    p.vx = Math.cos(angle) * speed;
    p.vy = Math.sin(angle) * speed;
    p.angle = angle;
    p.life = opts.life || 1;
    p.maxLife = p.life;
    p.dmg = dmg;
    p.size = opts.size || 7;
    p.r = p.size + 3;
    p.color = opts.color || def.color;
    p.kind = a.kind;
    p.pierce = (opts.pierce || 0) + (s.specials.pierce || 0);
    p.bounce = (opts.bounce || 0) + (s.specials.bounce || 0);
    p.homing = opts.homing || (s.specials.homing || 0);
    p.boomerang = opts.boomerang || 0;
    p.slowPct = opts.slow || 0;
    p.slowTime = opts.slowTime || 0;
    p.poison = def.attack.poison || 0;
    p.burn = def.attack.burn || 0;
    p.explode = opts.explode || 0;
    p.cloud = opts.cloud || null;
    p.splitInto = opts.splitInto || 0;
    p.chain = (a.chain || 0) + (s.specials.chainAll || 0);
    p.critChance = opts.crit ? opts.crit.chance : s.crit;
    p.critMul = opts.crit ? opts.crit.mul : 2;
    p.knock = opts.knock || def.knock;
    p.fromWeapon = def.id;
    p.damageType = def.cls;
    p.huge = !!opts.huge;
    if (p.huge) { p.size *= 1.8; p.r = p.size + 3; }
    p.hitIds.length = 0;
    p.hitCount = 0;
    p.trail = 0;
    p.splitUsed = false;
    p.chainUsed = false;
    p.glow = def.cls === 'elemental' || def.cls === 'support';
    p.shape = 0;
    p.shakeOnHit = 0;
    p.gravity = 0;
    p.z = 0;
    p.lob = a.kind === 'lob' ? 1 : 0;
    return p;
  }

  enemyShotCount() {
    let n = 0;
    const items = this.pools.projectile.items;
    for (let i = 0; i < items.length; i++) {
      const p = items[i];
      if (p.alive && p.owner === 2) n++;
    }
    return n;
  }

  spawnEnemyProjectile(x, y, angle, speed, dmg, opts) {
    opts = opts || {};
    // A hard cap on simultaneous enemy shots keeps late waves readable. It is
    // deliberately generous: boss volleys still fill the screen, but not forever.
    if (this.enemyShotCount() >= Math.min(60, 28 + Math.round(this.wave * 1.5))) return null;
    const p = this.pools.projectile.spawn();
    if (!p) return null;
    this.resetProjectile(p, 2);
    p.x = x; p.y = y; p.px = x; p.py = y;
    p.vx = Math.cos(angle) * speed;
    p.vy = Math.sin(angle) * speed;
    p.angle = angle;
    p.life = opts.life || 3.2;
    p.maxLife = p.life;
    p.dmg = dmg;
    p.size = opts.size || 8;
    p.r = p.size + 2;
    p.color = PAL.danger;
    p.owner = 2;
    p.kind = 'enemy';
    p.pierce = 0; p.bounce = 0; p.homing = 0; p.boomerang = 0;
    p.explode = 0; p.cloud = null; p.splitInto = 0; p.chain = 0;
    p.glow = true;
    p.shape = 1;
    p.hitIds.length = 0;
    p.hitCount = 0;
    p.trail = 0.02;
    p.critChance = 0;
    return p;
  }

  /* ------------------------------------------------------------------ *
   * ENEMIES
   * ------------------------------------------------------------------ */
  resetEnemy(e) {
    // Enemy pool slots are reused indefinitely. Clear every status/charge
    // field that could survive a recycle; poisonDps/burnDps and boss farTimer
    // previously leaked into normal bugs and fresh bosses.
    e.vx = 0; e.vy = 0;
    e.hp = 10; e.maxHp = 10; e.speed = 100; e.dmg = 5; e.baseDmg = 5;
    e.type = ''; e.data = null; e.behavior = 'chaser'; e.shape = 'mite';
    e.color = '#fff'; e.accent = '#000';
    e.flash = 0; e.wobble = 0; e.wobbleSpeed = 6; e.phase = 0; e.scale = 1;
    e.state = 'idle'; e.timer = 0; e.cd = 0; e.touchCd = 0; e.touchHit = 0;
    e.elite = false; e.eliteMod = null; e.boss = false; e.bossPhase = 0;
    e.slowPct = 0; e.slowTime = 0; e.poison = 0; e.poisonDps = 0;
    e.burn = 0; e.burnDps = 0;
    e.chargeDx = 0; e.chargeDy = 0; e.chargeSpeed = 0; e.chargeDur = 0;
    e.fuse = 0; e.fuseMax = 1; e.explodes = false; e.explodeRadius = 0;
    e.spawnId = null; e.spawnCount = 0; e.spawnCd = 0; e.spawnRadius = 0;
    e.healCd = 0; e.healAmount = 0; e.healRadius = 0;
    e.burrowState = 0; e.burrowX = 0; e.burrowY = 0;
    e.aim = 0; e.shootCd = 0; e.orbitPhase = 0;
    e.crumbs = 2; e.value = 2; e.targetX = 0; e.targetY = 0;
    e.invuln = 0; e.hitStop = 0; e.phaseAnim = 0; e.attended = false;
    e.squash = 0; e.blinkTimer = 0; e.blink = 0; e.deadTimer = 0;
    e.bossName = ''; e.attack = ''; e.attackIndex = 0; e.telegraph = 0;
    e.hitOnce = 0; e.farTimer = 0;
  }

  spawnEnemy(typeId, x, y, opts) {
    opts = opts || {};
    const data = ENEMY_BY_ID[typeId];
    if (!data) return null;
    // One spawn authority: every direct path (nests, splits, boss summons)
    // respects the same ceiling as the wave director. Bosses themselves are
    // exempt so a locked boss can never be crowded out of its own arena.
    if (!data.boss && this.pools.enemy.count() >= this.enemyCap()) return null;
    const e = this.pools.enemy.spawn();
    if (!e) return null;
    this.resetEnemy(e);
    const wave = this.wave;
    const d = this.difficulty;
    const wf = data.boss
      ? 1 + 0.15 * (wave - 1)
      : 1 + 0.14 * (wave - 1) + 0.012 * (wave - 1) * (wave - 1);
    let hp = data.hp * wf * d.hp;
    if (data.boss) hp = data.hp * (1 + 0.15 * (wave - 1)) * (data.bossHpMul || 2) * Math.max(0.85, d.hp);
    let modMul = 1;
    if (this.waveMod && this.waveMod.hpMul) modMul *= this.waveMod.hpMul;
    hp *= modMul;

    e.uid = nextUid();
    e.x = x; e.y = y; e.px = x; e.py = y;
    e.vx = 0; e.vy = 0;
    e.type = data.id;
    e.data = data;
    e.behavior = data.behavior;
    e.shape = data.shape;
    e.color = data.color;
    e.accent = data.accent;
    e.speed = data.speed * d.speed * (this.waveMod && this.waveMod.speedMul ? this.waveMod.speedMul : 1);
    e.r = data.r;
    e.dmg = data.dmg * (1 + 0.06 * (wave - 1)) * d.dmg;
    e.baseDmg = e.dmg;
    e.maxHp = hp;
    e.hp = hp;
    e.elite = !!opts.elite;
    e.boss = !!data.boss;
    e.bossName = data.name;
    e.scale = 1;
    e.flash = 0; e.timer = 0; e.cd = 0; e.touchCd = 0;
    e.slowPct = 0; e.slowTime = 0; e.poison = 0; e.burn = 0;
    e.fuse = 0; e.explodes = false; e.explodeRadius = data.explodeRadius || 84;
    e.state = 'idle'; e.phase = 0; e.bossPhase = 0; e.attackIndex = 0;
    e.aim = 0; e.shootCd = 0.7 + this.rngSpawn.next() * 1.2;
    e.spawnCd = (data.spawn && data.spawn.cd) || 2.5;
    e.healCd = 1.2;
    e.wobble = this.rngSpawn.next() * 6.28;
    e.wobbleSpeed = 5 + this.rngSpawn.next() * 3;
    e.blinkTimer = 1 + this.rngSpawn.next() * 3;
    e.blink = 0; e.invuln = 0; e.phaseAnim = 0;
    e.burrowState = 0; e.hitOnce = 0;
    e.crumbs = data.crumbs ? this.rngSpawn.int(data.crumbs[0], data.crumbs[1]) : 2;

    if (e.elite) {
      const mod = ELITE_MODS[this.rngSpawn.int(0, ELITE_MODS.length - 1)];
      e.eliteMod = mod;
      e.hp *= 5.5; e.maxHp = e.hp;
      e.dmg *= 1.4;
      e.r *= 1.3;
      e.speed *= mod.speed || 1;
      e.hp *= mod.hp || 1;
      e.maxHp = e.hp;
      e.crumbs = Math.round(e.crumbs * 5 + 4);
      e.scale = 1.28;
    }
    if (!this.headless && data.id && !Save.profile.discovered.enemies[data.id]) {
      Save.profile.discovered.enemies[data.id] = 1;
    }
    if (e.boss) {
      e.scale = 1;
      e.invuln = 1.6;
      e.aim = 0;
      this.boss = e;
      this.bossIntro = 2.2;
      this.bossBar = 1;
      if (!this.headless) Audio.sfx('bossRoar', { vol: 1 });
      Gfx.addTrauma(0.5);
      this.banner = { text: data.name.toUpperCase(), sub: 'THE UNDERBOARD TREMBLES', time: 2.6, max: 2.6, color: PAL.danger };
      this.run.bossEncountered = true;
    }
    return e;
  }

  updateEnemies(dt) {
    const p = this.player;
    const items = this.pools.enemy.items;
    for (let i = 0; i < items.length; i++) {
      const e = items[i];
      if (!e.alive) continue;
      e.px = e.x; e.py = e.y;
      e.flash = Math.max(0, e.flash - dt);
      e.touchCd = Math.max(0, e.touchCd - dt);
      // Spawn protection / burrow protection expires. Bosses tick theirs in updateBoss.
      if (!e.boss && e.invuln > 0) e.invuln = Math.max(0, e.invuln - dt);
      e.blinkTimer -= dt;
      if (e.blinkTimer <= 0) { e.blink = 0.12; e.blinkTimer = 1.6 + (e.uid % 7) * 0.45; }
      e.blink = Math.max(0, e.blink - dt);

      // Status effects.
      if (e.slowTime > 0) e.slowTime -= dt; else e.slowPct = 0;
      if (e.poison > 0) {
        this.damageEnemy(e, e.poisonDps * dt, { source: 'poison', noText: true, color: PAL.acid });
        e.poison -= dt;
      }
      if (e.burn > 0) {
        this.damageEnemy(e, e.burnDps * dt, { source: 'burn', noText: true, color: '#ff9a4d' });
        e.burn -= dt;
      }
      if (!e.alive) continue;

      const dx = p.x - e.x, dy = p.y - e.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      e.aim = Math.atan2(dy, dx);
      const speedMul = 1 - (e.slowTime > 0 ? e.slowPct : 0);
      const spd = e.speed * speedMul;

      if (e.boss) {
        this.updateBoss(e, dt, dx / dist, dy / dist, dist);
      } else {
        switch (e.behavior) {
          case 'chaser':
          case 'tank':
            this.moveToward(e, dx / dist, dy / dist, spd, dt);
            break;
          case 'swarmer': {
            const jx = Math.sin(this.time * 3.1 + e.uid) * 0.35;
            const jy = Math.cos(this.time * 2.7 + e.uid * 1.7) * 0.35;
            this.moveToward(e, U.clamp(dx / dist + jx, -1, 1), U.clamp(dy / dist + jy, -1, 1), spd, dt);
            break;
          }
          case 'charger':
            this.updateCharger(e, dt, dx / dist, dy / dist, dist);
            break;
          case 'shooter':
            this.updateShooter(e, dt, dist, dx / dist, dy / dist);
            break;
          case 'exploder':
            this.moveToward(e, dx / dist, dy / dist, spd, dt);
            if (dist < e.r + p.r + 24 && !e.explodes) {
              e.explodes = true; e.fuse = e.data.fuse || 1.0;
            }
            if (e.explodes) {
              e.fuse -= dt;
              if (e.fuse <= 0) { this.explodeEnemy(e); continue; }
            }
            break;
          case 'spawner':
            e.vx = 0; e.vy = 0;
            e.spawnCd -= dt;
            if (e.spawnCd <= 0 && dist < 1100) {
              e.spawnCd = (e.data.spawn && e.data.spawn.cd) || 2.8;
              const spec = e.data.spawn;
              for (let k = 0; k < (spec ? spec.count : 2); k++) {
                const a = this.rngSim.angle();
                const rr = (spec ? spec.radius : 40) + 10;
                const bx = U.clamp(e.x + Math.cos(a) * rr, 40, this.arenaW - 40);
                const by = U.clamp(e.y + Math.sin(a) * rr, 40, this.arenaH - 40);
                const child = this.spawnEnemy(spec ? spec.id : 'mite', bx, by);
                if (child) {
                  child.invuln = 0.3;
                  this.addParticles(bx, by, 5, e.accent, 70, 6, 0.3, 'circle');
                }
              }
              this.addFx('ring', e.x, e.y, { radius: 54, color: e.accent, life: 0.3, width: 3 });
            }
            break;
          case 'healer': {
            // Hovers near the swarm, away from the player.
            const flee = dist < 260 ? -1 : 1;
            this.moveToward(e, dx / dist * flee, dy / dist * flee, spd * 0.85, dt);
            e.healCd -= dt;
            if (e.healCd <= 0) {
              e.healCd = (e.data.heal && e.data.heal.cd) || 2.6;
              const radius = (e.data.heal && e.data.heal.radius) || 190;
              const amount = (e.data.heal && e.data.heal.amount) || 14;
              this.grid.query(e.x, e.y, radius, (o) => {
                if (o === e || !o.alive || o.hp >= o.maxHp) return;
                // Bosses are not heal targets: otherwise a few nurses can
                // out-sustain a whole build and stall the wave forever.
                if (o.boss) return;
                o.hp = Math.min(o.maxHp, o.hp + amount * (1 + 0.1 * this.wave));
                this.addText(o.x, o.y - o.r - 10, '+' + Math.round(amount), PAL.dew, 15, false);
                this.addParticles(o.x, o.y, 2, PAL.dew, 30, 5, 0.4, 'circle');
              });
              this.addFx('ring', e.x, e.y, { radius, color: PAL.dew, life: 0.5, width: 3 });
            }
            break;
          }
          case 'burrower':
            this.updateBurrower(e, dt, dx, dy, dist);
            break;
          case 'erratic': {
            e.phase += dt * 2.2;
            const wob = Math.sin(e.phase) * 0.9;
            const nx = dx / dist, ny = dy / dist;
            this.moveToward(e, nx + -ny * wob, ny + nx * wob, spd, dt);
            break;
          }
          case 'splitter':
            this.moveToward(e, dx / dist, dy / dist, spd, dt);
            break;
          default:
            this.moveToward(e, dx / dist, dy / dist, spd, dt);
        }
      }

      // Separation: cheap, capped sampling to keep crowds organic.
      this.separate(e, dt);

      // Contact damage.
      const minD = e.r + p.r;
      const canTouch = !e.boss || (e.state === 'execute' && e.attack === 'charge');
      if (dist < minD && e.touchCd <= 0 && canTouch) {
        e.touchCd = 0.7;
        this.hurtPlayer(e.dmg, e);
        const thorns = this.stats.specials.thorns;
        if (thorns) this.damageEnemy(e, thorns, { color: PAL.mossLt, source: 'thorns', noCrit: true });
      }

      // Wake/dormancy culling for far enemies is deliberately absent: the
      // arena is only 2560x1600, so everything stays simulation-relevant.
    }

    // Track no-hit wave.
    if (!this.noHitWave) this.noHitWave = false;
  }

  moveToward(e, dx, dy, spd, dt) {
    const l = Math.sqrt(dx * dx + dy * dy) || 1;
    const tvx = (dx / l) * spd;
    const tvy = (dy / l) * spd;
    e.vx = U.damp(e.vx, tvx, 6, dt);
    e.vy = U.damp(e.vy, tvy, 6, dt);
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.x = U.clamp(e.x, e.r + 10, this.arenaW - e.r - 10);
    e.y = U.clamp(e.y, e.r + 10, this.arenaH - e.r - 10);
  }

  separate(e, dt) {
    let count = 0;
    const self = e;
    const mass = e.behavior === 'tank' ? 2.4 : e.boss ? 6 : 1;
    this.grid.query(e.x, e.y, e.r + 34, (o) => {
      if (o === self || count >= 6) return;
      const dx = e.x - o.x, dy = e.y - o.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
      const overlap = (e.r + o.r) * 0.92 - d;
      if (overlap <= 0) return;
      count++;
      const push = overlap * (0.5 + 0.5 / mass) * Math.min(1, dt * 16);
      e.x += (dx / d) * push;
      e.y += (dy / d) * push;
    });
    e.x = U.clamp(e.x, e.r + 10, this.arenaW - e.r - 10);
    e.y = U.clamp(e.y, e.r + 10, this.arenaH - e.r - 10);
  }

  updateCharger(e, dt, dx, dy, dist) {
    if (e.state === 'idle' || e.state === 'roam') {
      e.state = 'roam';
      this.moveToward(e, dx, dy, e.speed * 0.45, dt);
      const cfg = e.data.charge || { telegraph: 0.6, speed: 650, dur: 0.4 };
      if (dist < 520 && e.cd <= 0) {
        e.state = 'telegraph';
        e.timer = cfg.telegraph;
        e.chargeDx = dx; e.chargeDy = dy;
        e.chargeSpeed = cfg.speed * (this.difficulty.speed || 1);
        e.chargeDur = cfg.dur;
      }
    } else if (e.state === 'telegraph') {
      e.vx *= 0.85; e.vy *= 0.85;
      e.timer -= dt;
      // Keep tracking the player during the early telegraph, then lock.
      if (e.timer > 0.2) { e.chargeDx = U.damp(e.chargeDx, dx, 8, dt); e.chargeDy = U.damp(e.chargeDy, dy, 8, dt); }
      const l = Math.sqrt(e.chargeDx * e.chargeDx + e.chargeDy * e.chargeDy) || 1;
      e.chargeDx /= l; e.chargeDy /= l;
      if (e.timer <= 0) {
        e.state = 'dash'; e.timer = e.chargeDur;
        this.addParticles(e.x, e.y, 6, e.accent, 90, 7, 0.3, 'shard');
      }
    } else if (e.state === 'dash') {
      e.x += e.chargeDx * e.chargeSpeed * dt;
      e.y += e.chargeDy * e.chargeSpeed * dt;
      e.vx = e.chargeDx * e.chargeSpeed;
      e.vy = e.chargeDy * e.chargeSpeed;
      e.x = U.clamp(e.x, e.r + 10, this.arenaW - e.r - 10);
      e.y = U.clamp(e.y, e.r + 10, this.arenaH - e.r - 10);
      e.timer -= dt;
      if (e.timer <= 0) { e.state = 'recover'; e.timer = 0.7; e.cd = 2.2; }
    } else if (e.state === 'recover') {
      e.timer -= dt;
      e.vx *= 0.9; e.vy *= 0.9;
      if (e.timer <= 0) e.state = 'roam';
    }
    e.cd = Math.max(0, e.cd - dt);
  }

  updateShooter(e, dt, dist, dx, dy) {
    const cfg = e.data.shoot || { cd: 2, speed: 250, dmg: 6, range: 600, keep: 300, pattern: 'single', count: 1 };
    const keep = cfg.keep || 300;
    if (dist > keep + 130) this.moveToward(e, dx, dy, e.speed, dt);
    else if (dist < keep - 60) this.moveToward(e, -dx, -dy, e.speed * 0.9, dt);
    else {
      // Strafe around the player so shooters are not sitting ducks.
      e.x += -dy * e.speed * 0.35 * dt;
      e.y += dx * e.speed * 0.35 * dt;
    }
    e.shootCd -= dt;
    if (e.shootCd <= 0 && dist < (cfg.range || 620)) {
      e.shootCd = (cfg.cd || 2) * (0.9 + this.rngSim.next() * 0.2);
      const dmg = (cfg.dmg || 6) * (1 + 0.055 * (this.wave - 1)) * this.difficulty.dmg;
      const spd = cfg.speed || 250;
      const pattern = cfg.pattern || 'single';
      const count = cfg.count || 1;
      if (pattern === 'spread') {
        for (let i = 0; i < count; i++) {
          const a = e.aim + (i - (count - 1) / 2) * (cfg.spread || 0.4);
          this.spawnEnemyProjectile(e.x, e.y, a, spd, dmg, { size: 7 });
        }
      } else if (pattern === 'ring') {
        const n = cfg.count || 8;
        for (let i = 0; i < n; i++) {
          this.spawnEnemyProjectile(e.x, e.y, e.aim + (i / n) * U.TAU, spd, dmg, { size: 7 });
        }
      } else if (pattern === 'aimedSpread') {
        for (let i = 0; i < count; i++) {
          const a = e.aim + (i - (count - 1) / 2) * (cfg.spread || 0.3);
          this.spawnEnemyProjectile(e.x, e.y, a, spd, dmg, { size: 7 });
        }
      } else {
        this.spawnEnemyProjectile(e.x, e.y, e.aim, spd, dmg, { size: 8 });
      }
      this.addFx('ring', e.x, e.y, { radius: 22, color: PAL.danger, life: 0.18, width: 3 });
    }
  }

  updateBurrower(e, dt, dx, dy, dist) {
    const cfg = e.data.burrow || { vanish: 1, warn: 0.9 };
    e.timer -= dt;
    if (e.burrowState === 0) {
      this.moveToward(e, dx, dy, e.speed, dt);
      if (e.timer <= 0) { e.burrowState = 1; e.timer = cfg.vanish; e.invuln = 999; }
    } else if (e.burrowState === 1) {
      e.vx = 0; e.vy = 0;
      if (e.timer <= 0) {
        e.burrowState = 2; e.timer = cfg.warn;
        const a = this.rngSim.angle();
        const rr = 40 + this.rngSim.next() * 70;
        e.burrowX = U.clamp(this.player.x + Math.cos(a) * rr, 40, this.arenaW - 40);
        e.burrowY = U.clamp(this.player.y + Math.sin(a) * rr, 40, this.arenaH - 40);
        this.addFx('ring', e.burrowX, e.burrowY, { radius: e.r * 2.2, color: PAL.danger, life: cfg.warn, width: 4 });
      }
    } else if (e.burrowState === 2) {
      if (e.timer <= 0) {
        e.x = e.burrowX; e.y = e.burrowY; e.px = e.x; e.py = e.y;
        e.burrowState = 0; e.timer = 2.2 + this.rngSim.next() * 1.5;
        e.invuln = 0;
        this.addParticles(e.x, e.y, 12, e.accent, 120, 8, 0.4, 'shard');
        this.addFx('explosion', e.x, e.y, { radius: 44, color: e.accent, life: 0.25, width: 4 });
      }
    }
  }

  explodeEnemy(e) {
    const radius = e.explodeRadius || 84;
    this.grid.query(e.x, e.y, radius + this.player.r, (o) => {
      if (o === e) return;
      this.damageEnemy(o, e.dmg * 0.8, { color: '#ff9a4d', source: 'explosion', noCrit: true, knock: 80 });
    });
    const pd = U.dist(e.x, e.y, this.player.x, this.player.y);
    if (pd < radius + this.player.r) this.hurtPlayer(e.dmg, e, true);
    this.addParticles(e.x, e.y, 18, '#ff9a4d', 240, 10, 0.5, 'shard');
    this.addFx('explosion', e.x, e.y, { radius, color: '#ff9a4d', life: 0.3, width: 6 });
    Gfx.addTrauma(0.22);
    if (!this.headless) Audio.sfx('explode', { vol: 0.7 });
    // Exploders still drop crumbs, but no split.
    this.killEnemy(e, { source: 'explosion' });
  }

  /* ------------------------------------------------------------------ *
   * BOSS
   * ------------------------------------------------------------------ */
  updateBoss(e, dt, dx, dy, dist) {
    e.attackIndex = e.attackIndex || 0;
    if (e.invuln > 0) e.invuln -= dt;
    e.phaseAnim += dt;

    // A kiting player must never be able to stall a boss wave forever. If the
    // boss falls far behind, it burrows and re-emerges near the player.
    if (dist > 820) {
      e.farTimer = (e.farTimer || 0) + dt;
      if (e.farTimer > 2.2) {
        e.farTimer = 0;
        const a = this.rngSim.angle();
        e.x = U.clamp(this.player.x + Math.cos(a) * 270, e.r + 30, this.arenaW - e.r - 30);
        e.y = U.clamp(this.player.y + Math.sin(a) * 270, e.r + 30, this.arenaH - e.r - 30);
        e.px = e.x; e.py = e.y;
        e.state = 'idle';
        e.timer = 0.55;
        this.addFx('ring', e.x, e.y, { radius: 150, color: PAL.danger, life: 0.55, width: 7 });
        this.addParticles(e.x, e.y, 24, e.accent, 220, 11, 0.6, 'shard');
        this.banner = { text: 'THE BOSS CLOSES IN', sub: 'NO CORNER IS FAR ENOUGH', time: 1.4, max: 1.4, color: PAL.danger };
        Gfx.addTrauma(0.25);
        if (!this.headless) Audio.sfx('bossRoar', { vol: 0.6, pitch: 0.9 });
      }
    } else {
      e.farTimer = 0;
    }

    // Phase transitions at 66% and 33%.
    const frac = e.hp / e.maxHp;
    let phase = 0;
    if (frac <= 0.66) phase = 1;
    if (frac <= 0.33) phase = 2;
    if (phase > e.bossPhase) {
      e.bossPhase = phase;
      e.state = 'transition';
      e.timer = 1.4;
      e.invuln = 1.4;
      this.addFx('ring', e.x, e.y, { radius: 260, color: PAL.danger, life: 0.7, width: 10 });
      this.addParticles(e.x, e.y, 40, e.accent, 260, 12, 0.8, 'shard');
      Gfx.addTrauma(0.5);
      if (!this.headless) Audio.sfx('bossRoar', { vol: 0.9 });
      this.banner = { text: 'PHASE ' + (phase + 1), sub: e.data.name.toUpperCase() + ' SHEDS ITS PATIENCE', time: 1.5, max: 1.5, color: PAL.danger };
      return;
    }

    if (e.state === 'transition') {
      e.timer -= dt;
      e.vx *= 0.85; e.vy *= 0.85;
      if (e.timer <= 0) { e.state = 'idle'; e.timer = 0.5; }
      return;
    }

    if (e.state === 'idle') {
      // Slowly close distance and pick the next attack.
      if (dist > 200) this.moveToward(e, dx, dy, e.speed * 0.7, dt);
      else this.moveToward(e, -dy, dx, e.speed * 0.4, dt);
      e.timer -= dt;
      if (e.timer <= 0) {
        const attacks = e.data.attacks || ['ring'];
        e.attack = attacks[e.attackIndex % attacks.length];
        e.attackIndex++;
        e.state = 'telegraph';
        e.telegraph = this.bossTelegraph(e.attack);
        e.timer = e.telegraph;
        e.chargeDx = dx; e.chargeDy = dy;
        if (!this.headless) Audio.sfx('bossRoar', { vol: 0.35, pitch: 1.3 });
      }
      return;
    }

    if (e.state === 'telegraph') {
      e.vx *= 0.8; e.vy *= 0.8;
      e.timer -= dt;
      if (e.attack === 'charge' || e.attack === 'slam') {
        e.chargeDx = U.damp(e.chargeDx, dx, 2.5, dt);
        e.chargeDy = U.damp(e.chargeDy, dy, 2.5, dt);
      }
      if (e.timer <= 0) {
        e.state = 'execute';
        e.timer = this.bossExecute(e, dx, dy, dist);
      }
      return;
    }

    if (e.state === 'execute') {
      e.timer -= dt;
      if (e.attack === 'charge' && e.timer > 0) {
        const spd = 900 * (e.bossPhase >= 1 ? 1.15 : 1);
        e.x += e.chargeDx * spd * dt;
        e.y += e.chargeDy * spd * dt;
        e.x = U.clamp(e.x, e.r + 20, this.arenaW - e.r - 20);
        e.y = U.clamp(e.y, e.r + 20, this.arenaH - e.r - 20);
        this.addParticles(e.x, e.y, 2, e.accent, 80, 8, 0.35, 'shard');
      }
      if (e.timer <= 0) {
        e.state = 'recover';
        e.timer = 0.7 - e.bossPhase * 0.12;
      }
      return;
    }

    if (e.state === 'recover') {
      e.timer -= dt;
      if (e.timer <= 0) { e.state = 'idle'; e.timer = 0.9 - e.bossPhase * 0.15; }
    }
  }

  bossTelegraph(attack) {
    switch (attack) {
      case 'ring': return 0.7;
      case 'summon': return 0.9;
      case 'slam': return 1.0;
      case 'spit': return 0.6;
      case 'charge': return 0.85;
      case 'hazard': return 0.8;
      case 'shockwave': return 1.0;
      default: return 0.7;
    }
  }

  bossExecute(e, dx, dy, dist) {
    const dmg = e.dmg;
    switch (e.attack) {
      case 'ring': {
        const n = 12 + e.bossPhase * 4;
        for (let i = 0; i < n; i++) {
          this.spawnEnemyProjectile(e.x, e.y, (i / n) * U.TAU + e.phaseAnim, 220, dmg * 0.5, { size: 9, life: 3.5 });
        }
        this.addParticles(e.x, e.y, 18, PAL.danger, 160, 9, 0.4, 'circle');
        Gfx.addTrauma(0.18);
        return 0.45;
      }
      case 'summon': {
        const count = 3 + e.bossPhase;
        const id = e.bossPhase >= 1 ? 'grub' : 'maggot';
        for (let i = 0; i < count; i++) {
          const a = (i / count) * U.TAU;
          const sx = U.clamp(e.x + Math.cos(a) * 130, 50, this.arenaW - 50);
          const sy = U.clamp(e.y + Math.sin(a) * 130, 50, this.arenaH - 50);
          this.spawnEnemy(id, sx, sy);
          this.addParticles(sx, sy, 8, e.accent, 100, 7, 0.4, 'circle');
        }
        return 0.5;
      }
      case 'slam': {
        // Telegraphed circle is drawn at the locked target point.
        const tx = this.player.x, ty = this.player.y;
        const radius = 170;
        this.grid.query(tx, ty, radius, (o) => this.damageEnemy(o, dmg * 1.2, { color: PAL.danger, source: 'boss_slam', noCrit: true, knock: 300 }));
        if (U.dist(tx, ty, this.player.x, this.player.y) < radius + this.player.r) this.hurtPlayer(dmg * 1.4, e);
        this.addFx('explosion', tx, ty, { radius, color: PAL.danger, life: 0.45, width: 10 });
        this.addParticles(tx, ty, 26, PAL.danger, 300, 12, 0.6, 'shard');
        Gfx.addTrauma(0.55);
        if (!this.headless) Audio.sfx('explode', { vol: 1 });
        return 0.9;
      }
      case 'spit': {
        for (let i = -1; i <= 1; i++) {
          this.spawnEnemyProjectile(e.x, e.y, e.aim + i * 0.22, 280, dmg * 0.5, { size: 10, life: 3 });
        }
        return 0.55;
      }
      case 'charge': {
        return 0.75;
      }
      case 'hazard': {
        for (let i = 0; i < 3; i++) {
          const a = this.rngSim.angle();
          const rr = 80 + this.rngSim.next() * 180;
          this.spawnCloud(
            U.clamp(this.player.x + Math.cos(a) * rr, 80, this.arenaW - 80),
            U.clamp(this.player.y + Math.sin(a) * rr, 80, this.arenaH - 80),
            100, 7, 12, PAL.acid, false, 0, true
          );
        }
        return 0.5;
      }
      case 'shockwave': {
        const n = 18;
        for (let i = 0; i < n; i++) {
          this.spawnEnemyProjectile(e.x, e.y, (i / n) * U.TAU, 180 + (i % 2) * 100, dmg * 0.5, { size: 8, life: 4 });
        }
        this.addFx('ring', e.x, e.y, { radius: 420, color: PAL.danger, life: 0.6, width: 12 });
        Gfx.addTrauma(0.4);
        return 0.7;
      }
      default:
        return 0.5;
    }
  }

  /* ------------------------------------------------------------------ *
   * DAMAGE
   * ------------------------------------------------------------------ */
  damageEnemy(e, dmg, opts) {
    if (!e || !e.alive || dmg <= 0) return 0;
    opts = opts || {};
    if (e.invuln > 0 && !opts.ignoreInvuln) return 0;

    let final = dmg;
    let crit = false;
    if (!opts.noCrit && opts.crit && opts.crit.chance > 0 && this.rngSim.next() < opts.crit.chance) {
      crit = true;
      final *= opts.crit.mul;
    }
    // Armour-less enemies, but bosses take 15% less from DoT to avoid cheese.
    if (opts.source === 'poison' || opts.source === 'burn') final *= e.boss ? 0.5 : 1;

    e.hp -= final;
    e.flash = 0.07;
    this.localStats.damage += final;
    this.damageThisWave += final;
    if (opts.source && WEAPON_BY_ID[opts.source]) {
      this.localStats.weaponDamage[opts.source] = (this.localStats.weaponDamage[opts.source] || 0) + final;
    }
    if (this.stats.lifesteal > 0 && final > 0 && this.lifestealBudget > 0) {
      const heal = Math.min(final * this.stats.lifesteal, this.lifestealBudget);
      const before = this.player.hp;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      // Only spend the allowance on health actually restored; a full-health
      // hit must not consume the next hit's healing budget.
      this.lifestealBudget -= Math.max(0, this.player.hp - before);
    }
    if (opts.knock && !e.boss) {
      const a = opts.angle !== undefined ? opts.angle : Math.atan2(e.y - this.player.y, e.x - this.player.x);
      const kb = opts.knock / (e.behavior === 'tank' ? 2.2 : 1);
      e.x += Math.cos(a) * kb * 0.06;
      e.y += Math.sin(a) * kb * 0.06;
    }
    if (opts.poison) {
      e.poison = Math.max(e.poison, 3);
      e.poisonDps = Math.max(e.poisonDps || 0, opts.poison / 3);
    }
    if (opts.color && !opts.noText) {
      const col = crit ? PAL.gold : (opts.color || PAL.cream);
      this.addText(e.x, e.y - e.r - 12, Math.round(final), col, crit ? 34 : 22, crit, e.uid);
    } else if (opts.noText) {
      // damage-over-time numbers are merged into occasional ticks
      this.dotTextTimer = (this.dotTextTimer || 0) + final;
      if (this.dotTextTimer > 30) {
        this.addText(e.x, e.y - e.r - 8, Math.round(this.dotTextTimer), PAL.acid, 18, false);
        this.dotTextTimer = 0;
      }
    }
    if (crit) {
      this.hitStopTimer = 0.035;
      Gfx.addTrauma(0.08);
      if (!this.headless) Audio.sfx('crit', { vol: 0.7 });
      const splash = this.stats.specials.critSplash;
      if (splash) {
        this.grid.query(e.x, e.y, splash.radius, (o) => {
          if (o === e) return;
          this.damageEnemy(o, final * splash.mult, { source: 'crit_splash', noCrit: true, noText: true, color: PAL.gold });
        });
        this.addFx('ring', e.x, e.y, { radius: splash.radius, color: PAL.gold, life: 0.25, width: 4 });
      }
      if (this.stats.specials.lifestealCrit) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.stats.specials.lifestealCrit);
      }
    } else if (!this.headless && opts.source && opts.source !== 'poison' && opts.source !== 'burn') {
      Audio.sfx('hit', { vol: 0.35 });
    }
    if (this.stats.specials.poisonHit && !opts.poison && opts.source !== 'poison') {
      e.poison = Math.max(e.poison, 3);
      e.poisonDps = Math.max(e.poisonDps || 0, this.stats.specials.poisonHit / 3);
    }
    if (this.stats.specials.freezeHit && this.rngSim.next() < (this.stats.specials.freezeHit.chance || 0.12)) {
      e.slowPct = 0.5; e.slowTime = 1.2;
    }
    if (opts.knock) {
      this.addParticles(e.x, e.y, crit ? 9 : 4, opts.color || PAL.cream, 120, 6, 0.25, 'shard');
    }
    if (e.hp <= 0) this.killEnemy(e, opts);
    return final;
  }

  killEnemy(e, opts) {
    if (!e.alive) return;
    opts = opts || {};
    // Snapshot the victim FIRST: spawning splitters/children can recycle this
    // pooled object before the rest of the kill handler runs.
    const kx = e.x, ky = e.y, kr = e.r, kColor = e.color, kAccent = e.accent;
    const kCrumbs = e.crumbs, kElite = e.elite, kEliteMod = e.eliteMod;
    const kBoss = e.boss, kMaxHp = e.maxHp, kData = e.data, kUid = e.uid;
    e.dying = true;
    e.alive = false;
    this.pools.enemy.live = Math.max(0, this.pools.enemy.live - 1);
    this.localStats.kills++;
    this.killStreak++;
    this.killStreakTimer = 2.4;
    if (opts.source && WEAPON_BY_ID[opts.source]) {
      this.localStats.killsByWeapon[opts.source] = (this.localStats.killsByWeapon[opts.source] || 0) + 1;
    }
    this.run.kills = (this.run.kills || 0) + 1;
    this.emit('kill', { x: kx, y: ky, data: kData, elite: kElite, boss: kBoss, uid: kUid });

    if (kBoss) {
      this.localStats.bosses++;
      this.boss = null;
      this.bossBar = 0;
      this.bossDefeated = true;
      // Boss rewards.
      for (let i = 0; i < 14; i++) {
        const a = this.rngLoot.angle();
        this.dropPickup(kx, ky, 'crumb', 3 + this.rngLoot.int(0, 3), a, 240);
      }
      for (let i = 0; i < 3; i++) this.dropPickup(kx, ky, 'cache', 1, this.rngLoot.angle(), 200);
      this.addParticles(kx, ky, 60, kAccent, 340, 14, 1.0, 'shard');
      this.addParticles(kx, ky, 30, PAL.crumb, 260, 10, 0.9, 'circle');
      this.addDecal(kx, ky, 90, kAccent);
      Gfx.addTrauma(0.8);
      this.hitStopTimer = 0.31;
      this.addText(kx, ky - 60, 'SLAIN', PAL.gold, 46, true);
      if (!this.headless) {
        Audio.sfx('killBig', { vol: 1 });
        Audio.sfx('waveClear', { vol: 0.8 });
      }
      this.banner = { text: 'BOSS SLAIN', sub: (kData ? kData.name.toUpperCase() : 'THE BOSS') + ' HAS BEEN FILED AWAY', time: 2.4, max: 2.4, color: PAL.gold };
      if (this.onBossKilled) this.onBossKilled({ x: kx, y: ky, data: kData });
    } else {
      const big = kMaxHp > 90 || kElite;
      if (!this.headless) Audio.sfx(big ? 'killBig' : 'kill', { vol: big ? 0.55 : 0.3, pitch: kElite ? 0.8 : U.clamp(1.5 - kr / 60, 0.7, 1.5) });
      this.addParticles(kx, ky, kElite ? 22 : Math.round(6 + kr * 0.2), kColor, 120 + kr * 2, 6 + kr * 0.15, 0.45, 'shard');
      this.addDecal(kx, ky, kr * 0.9, kColor);
      if (kElite) {
        this.localStats.elites++;
        this.addText(kx, ky - kr - 20, 'ELITE', PAL.violet, 30, true);
        Gfx.addTrauma(0.3);
        this.hitStopTimer = 0.05;
        this.dropPickup(kx, ky, 'cache', 1, this.rngLoot.angle(), 160);
        for (let i = 0; i < 4; i++) this.dropPickup(kx, ky, 'crumb', 2, this.rngLoot.angle(), 180);
        if (kEliteMod && kEliteMod.id === 'splitting') {
          for (let i = 0; i < 2; i++) {
            const a = this.rngSim.angle();
            this.spawnEnemy('mite', kx + Math.cos(a) * 30, ky + Math.sin(a) * 30);
          }
        }
      }
    }

    // Split on death. Cache the recipe: the parent object may be recycled.
    const splitData = kData && kData.split;
    if (splitData && splitData.count > 0 && splitData.id) {
      for (let i = 0; i < splitData.count; i++) {
        const a = (i / splitData.count) * U.TAU;
        const c = this.spawnEnemy(splitData.id, kx + Math.cos(a) * 20, ky + Math.sin(a) * 20);
        if (c) { c.invuln = 0.2; c.x += Math.cos(a) * 14; c.y += Math.sin(a) * 14; }
      }
    }

    // Drops.
    const crumbMul = (this.waveMod && this.waveMod.crumbMul ? this.waveMod.crumbMul : 1) * this.difficulty.crumbs;
    let count = Math.max(1, Math.round(kCrumbs * crumbMul));
    if (kBoss) count = 0;
    // Higher waves drop more crumbs in bigger denominations.
    for (let i = 0; i < Math.min(10, count); i++) {
      this.dropPickup(kx, ky, 'crumb', 1, this.rngLoot.angle(), 130);
    }
    // Rare dewdrop.
    const dewChance = 0.06 + this.stats.luck * 0.0015;
    if (!kBoss && this.rngLoot.next() < dewChance) this.dropPickup(kx, ky, 'dew', 18, this.rngLoot.angle(), 90);
    if (!kBoss && !kElite && this.rngLoot.next() < 0.006) this.dropPickup(kx, ky, 'cache', 1, this.rngLoot.angle(), 90);

    // On-kill item effects.
    const sp = this.stats.specials;
    if (sp.onKillBurst) {
      this.grid.query(kx, ky, sp.onKillBurst.radius || 90, (o) => {
        this.damageEnemy(o, sp.onKillBurst.dmg || 14, { source: 'onkill', noCrit: true, noText: true, color: PAL.gold });
      });
      this.addFx('explosion', kx, ky, { radius: sp.onKillBurst.radius || 90, color: PAL.gold, life: 0.25, width: 4 });
    }
    if (sp.onKillHeal) this.player.hp = Math.min(this.player.maxHp, this.player.hp + sp.onKillHeal);
    if (sp.killHeal) this.player.hp = Math.min(this.player.maxHp, this.player.hp + sp.killHeal);
    if (sp.killSpeed) this.speedBuff = Math.min(0.4, (this.speedBuff || 0) + sp.killSpeed);
    // Ecdysis meter.
    const gain = (kBoss ? 50 : kElite ? 22 : 7) * (1 + (this.stats.ecdysis || 0));
    this.addEcdysis(gain);
    this.addXpKill();
    this.run.ecdysis = this.ecdysis || 0;
    e.dying = false;
  }

  addEcdysis(n) {
    this.ecdysis = (this.ecdysis || 0) + n;
    if (this.ecdysis >= 100) {
      this.ecdysis = 0;
      const p = this.player;
      let regrew = false;
      if (p.shells.length < this.stats.shells) {
        p.shells.push(p.pips);
        regrew = true;
      } else if (p.shells.length) {
        let low = 0;
        for (let i = 1; i < p.shells.length; i++) if (p.shells[i] < p.shells[low]) low = i;
        if (p.shells[low] < p.pips) { p.shells[low] = p.pips; regrew = true; }
      }
      if (regrew) {
        this.addFx('ring', p.x, p.y, { radius: 105, color: PAL.crumb, life: 0.5, width: 6 });
        this.addParticles(p.x, p.y, 14, PAL.crumb, 100, 8, 0.5, 'circle');
        if (!this.headless) Audio.sfx('shield', { vol: 0.7 });
        this.addText(p.x, p.y - 50, 'NEW SHELL', PAL.crumb, 22, false);
      } else {
        this.run.crumbs += 3;
        this.localStats.crumbs += 3;
      }
    }
  }

  addXpKill() {
    // Kills give a small trickle of XP so levels do not rely only on pickups.
    // Tuned so a winning run lands around level 38-45 rather than 90.
    this.gainXp(0.7);
  }

  addText(x, y, text, color, size, crit, targetUid) {
    if (this.headless && !this.showText) return;
    // Combat numbers respect the accessibility toggle; level-up/status text still shows.
    if (targetUid && !Save.settings.dmgNumbers) return;
    const pool = this.pools.text;
    // Merge repeated numbers on the same target within a short window.
    if (targetUid) {
      for (let i = 0; i < pool.size; i++) {
        const t = pool.items[i];
        if (t.alive && t.targetUid === targetUid && t.life > t.maxLife - 0.35 && !t.crit) {
          t.merge += (typeof text === 'number' ? text : 1);
          t.maxLife = Math.max(t.maxLife, 0.85);
          t.life = t.maxLife;
          t.scale = Math.min(1.35, t.scale + 0.12);
          t.text = '+' + Math.round(t.merge);
          return;
        }
      }
    }
    const t = pool.spawn();
    if (!t) return;
    t.x = x + (this.rngFx.next() - 0.5) * 16;
    t.y = y;
    t.px = t.x; t.py = t.y;
    t.life = 0.85; t.maxLife = 0.85;
    t.text = String(text);
    t.color = color;
    t.size = size;
    t.crit = !!crit;
    t.scale = 0;
    t.vy = crit ? -120 : -85;
    t.targetUid = targetUid || 0;
    t.merge = typeof text === 'number' ? text : 0;
    t.offsetX = (this.rngFx.next() - 0.5) * 18;
  }

  hurtPlayer(amount, source, bypassShell) {
    const p = this.player;
    if (p.dead || p.invuln > 0) return;
    this.lastDamageSource = source && source.data ? source.data.name : (source && source.bossName) || 'the swarm';
    if (!this.headless) Audio.sfx('hurt', { vol: 0.6 });

    // Dodge first.
    if (this.rngSim.next() < this.stats.dodge) {
      this.addText(p.x, p.y - 40, 'DODGE', PAL.dew, 20, false);
      p.invuln = 0.15;
      return;
    }

    let dmg = amount;
    if (p.soft > 0) dmg *= 1.2;
    const armor = this.stats.armor;
    if (armor >= 0) dmg *= 1 - Math.min(0.7, armor / (armor + 75));
    // Negative armour hurts, but on a bounded linear curve: at the −40 floor
    // it adds about 73% damage taken instead of multiplying it by 3.7.
    else dmg *= 1 + Math.min(0.8, -armor / 55);

    this.noHitWave = false;
    this.run.noHitWave = false;

    // Shell layers absorb the hit, but a quarter of the impact cracks through.
    // Without this, a high-layer build could ignore every enemy damage source.
    if (!bypassShell && p.shells.length > 0) {
      const idx = p.shells.length - 1;
      const chip = Math.max(1, dmg * 0.25);
      p.shells[idx]--;
      p.hp -= chip;
      this.localStats.damageTaken = (this.localStats.damageTaken || 0) + chip;
      p.invuln = 0.5;
      p.flash = 0.12;
      p.hurtTimer = 0.35;
      this.addParticles(p.x, p.y, 8, PAL.heroLt, 130, 7, 0.35, 'shard');
      this.addText(p.x, p.y - 46, 'SHELL', PAL.heroLt, 18, false);
      Gfx.addTrauma(0.14);
      if (!this.headless) Audio.sfx('shield', { vol: 0.55 });
      if (p.hp <= 0) { this.playerDown(); return; }
      if (p.shells[idx] <= 0) this.breakShell(idx);
      return;
    }

    p.hp -= dmg;
    p.flash = 0.18;
    p.hurtTimer = 0.5;
    p.invuln = 0.6;
    this.localStats.damageTaken = (this.localStats.damageTaken || 0) + dmg;
    // Leeching elites heal themselves from the damage they deal.
    if (source && source.alive && source.eliteMod && source.eliteMod.id === 'vampiric') {
      source.hp = Math.min(source.maxHp, source.hp + dmg * 0.6);
      if (!this.headless) this.addParticles(source.x, source.y, 4, PAL.danger, 70, 5, 0.3, 'circle');
    }
    this.addText(p.x, p.y - 44, '-' + Math.round(dmg), PAL.danger, 26, false);
    this.addParticles(p.x, p.y, 10, PAL.danger, 160, 8, 0.4, 'shard');
    Gfx.addTrauma(0.32);
    this.hitStopTimer = Math.max(this.hitStopTimer, 0.02);
    if (!this.headless) Audio.sfx('hurt', { vol: 0.85, pitch: 0.9 });
    if (p.hp <= 0) this.playerDown();
  }

  breakShell(idx) {
    const p = this.player;
    p.shells.splice(idx, 1);
    p.soft = 2.5;
    p.invuln = Math.max(p.invuln, 0.5);
    this.localStats.moltBreaks++;
    this.softEver = true;
    if (!this.firstShellBreak) this.showTutorial('soft');
    if (!this.headless) Audio.sfx('shellBreak', { vol: 0.85 });

    // Molt Burst.
    const sp = this.stats.specials;
    const burstDmg = (18 + this.wave * 3) * Math.max(0.2, 1 + (this.stats.burstDmg || 0) + (sp.burstDmg || 0));
    const radius = 120 + this.stats.range * 0.15;
    this.grid.query(p.x, p.y, radius, (e) => {
      this.damageEnemy(e, burstDmg, { color: PAL.heroLt, source: 'molt', knock: 340, noCrit: true });
    });
    this.addFx('explosion', p.x, p.y, { radius, color: PAL.heroLt, life: 0.4, width: 8 });
    this.addParticles(p.x, p.y, 26, PAL.heroLt, 280, 11, 0.6, 'shard');
    this.addParticles(p.x, p.y, 8, PAL.cream, 180, 9, 0.5, 'circle');
    Gfx.addTrauma(0.4);
    this.hitStopTimer = 0.06;

    if (sp.shellBreakHeal) {
      p.hp = Math.min(p.maxHp, p.hp + sp.shellBreakHeal);
      this.addText(p.x, p.y - 60, '+' + sp.shellBreakHeal, PAL.dew, 22, false);
    }
    if (sp.shellBreakCloud) {
      const c = sp.shellBreakCloud;
      this.spawnCloud(p.x, p.y, c.radius || 110, c.life || 3, c.dps || 9, PAL.acid, true, c.slow || 0.35);
    }
    this.addText(p.x, p.y - 80, 'MOLT!', PAL.heroLt, 34, true);
    this.emit('shellBreak');
  }

  playerDown() {
    const p = this.player;
    const sp = this.stats.specials;
    // A lethal chip hit skips the normal breakShell path. Remove exhausted
    // pips so a revive cannot absorb a hit with a zero-pip layer.
    for (let i = p.shells.length - 1; i >= 0; i--) {
      if (p.shells[i] <= 0) p.shells.splice(i, 1);
    }
    if (!p.reviveUsed && sp.revive) {
      p.reviveUsed = true;
      p.hp = p.maxHp * 0.4;
      p.invuln = 2.2;
      this.addFx('ring', p.x, p.y, { radius: 220, color: PAL.crumb, life: 0.9, width: 10 });
      this.addParticles(p.x, p.y, 30, PAL.crumb, 260, 12, 0.9, 'shard');
      this.addText(p.x, p.y - 70, 'SECOND SPRING', PAL.gold, 32, true);
      Gfx.addTrauma(0.5);
      if (!this.headless) Audio.sfx('levelup', { vol: 0.8 });
      return;
    }
    // Death always wins over a simultaneous wave clear.
    p.dead = true;
    p.hp = 0;
    this.run.over = true;
    this.run.won = false;
    this.phase = 'dead';
    this.run.killedBy = this.lastDamageSource || 'the swarm';
    this.addParticles(p.x, p.y, 40, PAL.hero, 240, 12, 0.9, 'shard');
    Gfx.addTrauma(0.8);
    this.hitStopTimer = 0.2;
    if (!this.headless) Audio.sfx('killBig', { vol: 1, pitch: 0.7 });
    if (this.onDeath) this.onDeath();
  }

  /* ------------------------------------------------------------------ *
   * PROJECTILES
   * ------------------------------------------------------------------ */
  updateProjectiles(dt) {
    const items = this.pools.projectile.items;
    const p = this.player;
    for (let i = 0; i < items.length; i++) {
      const pr = items[i];
      if (!pr.alive) continue;
      pr.px = pr.x; pr.py = pr.y;
      pr.life -= dt;
      if (pr.life <= 0) {
        this.expireProjectile(pr);
        continue;
      }
      if (pr.homing > 0) {
        const t = this.grid.nearest(pr.x, pr.y, 420, (e) => e.alive);
        if (t) {
          const want = Math.atan2(t.y - pr.y, t.x - pr.x);
          const cur = Math.atan2(pr.vy, pr.vx);
          const na = U.rotToward(cur, want, pr.homing * dt);
          const spd = Math.sqrt(pr.vx * pr.vx + pr.vy * pr.vy);
          pr.vx = Math.cos(na) * spd;
          pr.vy = Math.sin(na) * spd;
        }
      }
      if (pr.boomerang) {
        pr.returning = pr.life < pr.maxLife * 0.55 ? 1 : 0;
        if (pr.returning) {
          const want = Math.atan2(p.y - pr.y, p.x - pr.x);
          const cur = Math.atan2(pr.vy, pr.vx);
          const na = U.rotToward(cur, want, 7 * dt);
          const spd = Math.sqrt(pr.vx * pr.vx + pr.vy * pr.vy);
          pr.vx = U.damp(pr.vx, Math.cos(na) * spd, 6, dt);
          pr.vy = U.damp(pr.vy, Math.sin(na) * spd, 6, dt);
          if (U.dist2(pr.x, pr.y, p.x, p.y) < 34 * 34) { pr.life = 0; this.expireProjectile(pr, true); continue; }
        }
      }
      // Compose the lob arc visually with a z height.
      if (pr.lob) {
        pr.z = Math.sin((1 - pr.life / pr.maxLife) * Math.PI) * 60;
      }
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.angle += pr.spin * dt;

      // Wall behaviour.
      const margin = 20 + pr.size;
      if (pr.x < margin || pr.x > this.arenaW - margin) {
        if (pr.bounce > 0) {
          pr.bounce--;
          pr.vx *= -1;
          pr.x = U.clamp(pr.x, margin, this.arenaW - margin);
          this.addParticles(pr.x, pr.y, 3, pr.color, 60, 5, 0.25, 'spark');
          if (!this.headless) Audio.sfx('tick', { vol: 0.2 });
        } else { this.expireProjectile(pr); continue; }
      }
      if (pr.y < margin || pr.y > this.arenaH - margin) {
        if (pr.bounce > 0) {
          pr.bounce--;
          pr.vy *= -1;
          pr.y = U.clamp(pr.y, margin, this.arenaH - margin);
          this.addParticles(pr.x, pr.y, 3, pr.color, 60, 5, 0.25, 'spark');
        } else { this.expireProjectile(pr); continue; }
      }

      if (pr.owner === 2) {
        // Enemy projectile vs player.
        if (p.invuln <= 0 && U.dist2(pr.x, pr.y, p.x, p.y) < (pr.r + p.r) * (pr.r + p.r)) {
          this.hurtPlayer(pr.dmg, null, false);
          this.expireProjectile(pr);
          continue;
        }
      } else {
        // Player projectile vs enemies.
        let hitSomething = false;
        this.grid.query(pr.x, pr.y, pr.r + 6, (e) => {
          if (!pr.alive || !e.alive) return;
          for (let h = 0; h < pr.hitCount; h++) if (pr.hitIds[h] === e.uid) return;
          hitSomething = true;
          this.hitProjectileEnemy(pr, e);
        });
        if (hitSomething && !pr.alive) continue;
      }

      // Trail particles (culled when there are already a lot of shots).
      if (pr.glow) {
        pr.trailTimer -= dt;
        if (pr.trailTimer <= 0) {
          pr.trailTimer = 0.05;
          if (this.pools.projectile.live < 700 || this.rngFx.next() < 0.25) {
            this.addParticles(pr.x, pr.y, 1, pr.color, 18, pr.size * 0.6, 0.22, 'circle');
          }
        }
      }
    }
  }

  hitProjectileEnemy(pr, e) {
    pr.hitIds[pr.hitCount] = e.uid;
    pr.hitCount = Math.min(11, pr.hitCount + 1);
    this.damageEnemy(e, pr.dmg, {
      crit: { chance: pr.critChance, mul: pr.critMul },
      knock: pr.knock, color: pr.color, source: pr.fromWeapon,
      angle: Math.atan2(pr.vy, pr.vx), poison: pr.poison,
    });
    if (pr.slowPct > 0) { e.slowPct = Math.max(e.slowPct, pr.slowPct); e.slowTime = Math.max(e.slowTime, pr.slowTime); }
    if (pr.burn) { e.burn = Math.max(e.burn, 2.2); e.burnDps = Math.max(e.burnDps || 0, pr.burn / 2); }
    if (pr.chain > 0 && !pr.chainUsed) {
      pr.chainUsed = true;
      let from = e;
      const hit = new Set([e.uid]);
      for (let i = 0; i < pr.chain; i++) {
        const t = this.grid.nearest(from.x, from.y, 240, (o) => !hit.has(o.uid) && o.alive);
        if (!t) break;
        hit.add(t.uid);
        this.damageEnemy(t, pr.dmg * 0.5, { color: PAL.gold, source: pr.fromWeapon, knock: 20, noCrit: true });
        this.addFx('chain', from.x, from.y, { x2: t.x, y2: t.y, color: PAL.gold, life: 0.16, width: 4 });
        from = t;
      }
    }
    if (pr.splitInto && !pr.splitUsed) {
      pr.splitUsed = true;
      for (let s = -1; s <= 1; s += 2) {
        const a = Math.atan2(pr.vy, pr.vx) + s * 0.6;
        const child = this.pools.projectile.spawn();
        if (child) {
          child.x = pr.x; child.y = pr.y; child.px = pr.x; child.py = pr.y;
          child.vx = Math.cos(a) * 380; child.vy = Math.sin(a) * 380;
          child.life = 0.5; child.maxLife = 0.5;
          child.dmg = pr.dmg * 0.45; child.size = 6; child.r = 8;
          child.color = pr.color; child.owner = 1; child.kind = 'shot';
          child.hitIds.length = 0; child.hitCount = 0;
          child.critChance = pr.critChance; child.critMul = pr.critMul;
          child.knock = 20; child.fromWeapon = pr.fromWeapon;
          child.glow = false; child.trail = 0; child.trailTimer = 0; child.shape = 0;
        }
      }
    }
    if (pr.explode > 0) {
      this.explodeProjectile(pr);
      return;
    }
    if (pr.pierce > 0) {
      pr.pierce--;
    } else {
      pr.alive = false;
      this.pools.projectile.live--;
    }
  }

  explodeProjectile(pr) {
    const radius = pr.explode;
    this.grid.query(pr.x, pr.y, radius, (e) => {
      this.damageEnemy(e, pr.dmg, { color: pr.color, source: pr.fromWeapon, knock: 120, noText: true });
    });
    this.addFx('explosion', pr.x, pr.y, { radius, color: pr.color, life: 0.32, width: 6 });
    this.addParticles(pr.x, pr.y, 14, pr.color, 200, 8, 0.4, 'shard');
    Gfx.addTrauma(0.12);
    if (!this.headless) Audio.sfx('explode', { vol: 0.5 });
    if (pr.splitInto) {
      for (let i = 0; i < pr.splitInto; i++) {
        const a = (i / pr.splitInto) * U.TAU + this.rngSim.next();
        const c = this.spawnEnemy('maggot', pr.x + Math.cos(a) * 26, pr.y + Math.sin(a) * 26);
        if (c) c.invuln = 0.25;
      }
    }
    if (pr.cloud) {
      this.spawnCloud(pr.x, pr.y, pr.cloud.radius, pr.cloud.life, pr.cloud.dps, pr.color, true, 0);
    }
    pr.alive = false;
    this.pools.projectile.live--;
  }

  expireProjectile(pr, hitPlayer) {
    if (!pr.alive) return;
    if (pr.explode > 0) { this.explodeProjectile(pr); return; }
    if (pr.cloud) {
      this.spawnCloud(pr.x, pr.y, pr.cloud.radius, pr.cloud.life, pr.cloud.dps, pr.color, true, 0);
    }
    pr.alive = false;
    this.pools.projectile.live--;
  }

  /* ------------------------------------------------------------------ *
   * SUPPORT ENTITIES
   * ------------------------------------------------------------------ */
  updateMines(dt) {
    const p = this.player;
    for (const m of this.pools.mine.items) {
      if (!m.alive) continue;
      m.life -= dt;
      m.armed = Math.max(0, m.armed - dt);
      m.pulse += dt;
      if (m.life <= 0) { m.alive = false; continue; }
      if (m.armed > 0) continue;
      let triggered = false;
      this.grid.query(m.x, m.y, m.trigger, (e) => { if (e.alive) triggered = true; });
      if (triggered) {
        this.grid.query(m.x, m.y, m.explode, (e) => {
          this.damageEnemy(e, m.dmg, { color: m.color, source: 'mine', knock: 160, noText: true });
          if (m.slowPct > 0) { e.slowPct = Math.max(e.slowPct, m.slowPct); e.slowTime = Math.max(e.slowTime, m.slowTime); }
        });
        this.addFx('explosion', m.x, m.y, { radius: m.explode, color: m.color, life: 0.35, width: 6 });
        this.addParticles(m.x, m.y, 16, m.color, 220, 9, 0.45, 'shard');
        if (m.slowPct > 0) this.spawnCloud(m.x, m.y, m.explode * 0.9, 2.2, 0, '#d7dfe5', true, m.slowPct);
        Gfx.addTrauma(0.18);
        if (!this.headless) Audio.sfx('explode', { vol: 0.5 });
        m.alive = false;
      }
    }
  }

  spawnCloud(x, y, r, life, dps, color, friendly, slowPct, hostile) {
    const c = this.pools.cloud.spawn();
    if (!c) return null;
    c.x = x; c.y = y; c.r = r; c.life = life; c.maxLife = life;
    c.dps = dps; c.color = color; c.slowPct = slowPct || 0;
    c.hostile = !!hostile; c.tick = 0; c.seed = this.rngFx.next() * 10;
    c.kind = friendly ? 'spore' : 'acid';
    return c;
  }

  updateClouds(dt) {
    const p = this.player;
    for (const c of this.pools.cloud.items) {
      if (!c.alive) continue;
      c.life -= dt;
      c.pulse += dt;
      if (c.life <= 0) { c.alive = false; continue; }
      c.tick -= dt;
      if (c.tick <= 0) {
        c.tick = 0.4;
        if (c.hostile) {
          // Environmental damage bypasses shells: standing in acid hurts.
          if (U.dist2(p.x, p.y, c.x, c.y) < (c.r + p.r) * (c.r + p.r)) this.hurtPlayer(c.dps * 0.4, null, true);
        } else {
          this.grid.query(c.x, c.y, c.r, (e) => {
            this.damageEnemy(e, c.dps * 0.4, { source: 'cloud', noCrit: true, noText: true, color: c.color });
            if (c.slowPct) { e.slowPct = Math.max(e.slowPct, c.slowPct); e.slowTime = Math.max(e.slowTime, 0.6); }
          });
        }
      }
    }
  }

  updateTurrets(dt) {
    for (const t of this.pools.turret.items) {
      if (!t.alive) continue;
      t.life -= dt;
      t.flash = Math.max(0, t.flash - dt);
      if (t.life <= 0) { t.alive = false; continue; }
      t.cd -= dt;
      const target = this.grid.nearest(t.x, t.y, t.range, (e) => e.alive);
      if (target) {
        t.angle = Math.atan2(target.y - t.y, target.x - t.x);
        if (t.cd <= 0) {
          t.cd = t.fireCd;
          t.flash = 0.08;
          const pr = this.pools.projectile.spawn();
          if (pr) {
            // Turrets share the projectile pool with every weapon and enemy shot.
            // A stale slot can otherwise inherit poison, explosions, splitting or
            // an enemy owner from its previous life.
            this.resetProjectile(pr, 1);
            pr.x = t.x; pr.y = t.y; pr.px = t.x; pr.py = t.y;
            pr.vx = Math.cos(t.angle) * 720; pr.vy = Math.sin(t.angle) * 720;
            pr.angle = t.angle;
            pr.life = 0.8; pr.maxLife = 0.8; pr.dmg = t.dmg; pr.size = 5; pr.r = 8;
            pr.color = t.color; pr.kind = 'shot'; pr.glow = false;
            pr.critChance = t.critChance || 0; pr.critMul = t.critMul || 2;
            pr.knock = 10; pr.fromWeapon = t.fromWeapon || 'mite_turret';
          }
          if (!this.headless) Audio.sfx('shot', { vol: 0.2, pitch: 1.4 });
        }
      }
    }
  }

  updateOrbs(dt) {
    const p = this.player;
    for (const o of this.pools.orb.items) {
      if (!o.alive) continue;
      o.px = o.x; o.py = o.y;
      o.angle += o.speed * dt;
      o.spin += dt * 5;
      o.x = p.x + Math.cos(o.angle) * o.radius;
      o.y = p.y + Math.sin(o.angle) * o.radius * 0.82;
      o.hitCd = Math.max(0, o.hitCd - dt);
      if (o.hitCd > 0) continue;
      this.grid.query(o.x, o.y, o.size + 8, (e) => {
        if (!e.alive) return;
        this.damageEnemy(e, o.dmg, {
          crit: { chance: o.critChance || 0, mul: o.critMul || 2 },
          color: o.color, source: 'orbit', knock: 90, angle: o.spin,
        });
        o.hitCd = 0.22;
      });
    }
  }

  updateFx(dt) {
    for (const f of this.pools.fx.items) {
      if (!f.alive) continue;
      f.life -= dt;
      if (f.type === 'spin') {
        f.x = this.player.x; f.y = this.player.y;
        f.tickTimer -= dt;
        if (f.tickTimer <= 0 && f.hitsLeft > 0) {
          f.tickTimer = f.tickRate;
          f.hitsLeft--;
          this.grid.query(f.x, f.y, f.radius, (e) => {
            this.damageEnemy(e, f.damage, {
              crit: { chance: f.critChance || 0, mul: f.critMul || 2 },
              color: f.color, source: 'spin', knock: f.knock || 40, angle: f.angle,
            });
          });
          this.addFx('ring', f.x, f.y, { radius: f.radius, color: f.color, life: 0.12, width: 3 });
        }
      }
      if (f.life <= 0) f.alive = false;
    }
  }

  /* ------------------------------------------------------------------ *
   * PICKUPS, PARTICLES, DECALS, TEXT
   * ------------------------------------------------------------------ */
  dropPickup(x, y, type, value, angle, speed) {
    const pk = this.pools.pickup.spawn();
    if (!pk) return;
    pk.x = x; pk.y = y; pk.px = x; pk.py = y;
    pk.type = type;
    pk.value = value;
    pk.magnet = 0;
    pk.age = 0;
    pk.seed = this.rngFx.next() * 10;
    pk.forced = false;
    pk.vx = Math.cos(angle !== undefined ? angle : this.rngLoot.angle()) * (speed || 120) * (0.4 + this.rngLoot.next());
    pk.vy = Math.sin(angle !== undefined ? angle : this.rngLoot.angle()) * (speed || 120) * (0.4 + this.rngLoot.next());
    pk.bob = this.rngFx.next() * 6.28;
  }

  updatePickups(dt) {
    const p = this.player;
    const range = this.stats.pickup + (this.waveEnding ? 10000 : 0);
    for (const pk of this.pools.pickup.items) {
      if (!pk.alive) continue;
      pk.px = pk.x; pk.py = pk.y;
      pk.age += dt;
      pk.bob += dt * 3;
      const d = U.dist(pk.x, pk.y, p.x, p.y);
      if (pk.forced || d < range) {
        pk.magnet = Math.min(1, pk.magnet + dt * 2.4);
        const speed = 220 + pk.magnet * 900;
        const a = Math.atan2(p.y - pk.y, p.x - pk.x);
        // Accelerate into the player for a satisfying snap.
        pk.vx = U.damp(pk.vx, Math.cos(a) * speed, 8, dt);
        pk.vy = U.damp(pk.vy, Math.sin(a) * speed, 8, dt);
      } else {
        pk.vx *= 0.94;
        pk.vy *= 0.94;
      }
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      pk.x = U.clamp(pk.x, 10, this.arenaW - 10);
      pk.y = U.clamp(pk.y, 10, this.arenaH - 10);
      if (d < p.r + 14) this.collectPickup(pk);
    }
  }

  collectPickup(pk) {
    const p = this.player;
    pk.alive = false;
    this.pools.pickup.live = Math.max(0, this.pools.pickup.live - 1);
    if (pk.type === 'crumb') {
      let value = pk.value;
      const bank = this.run.bank || 0;
      if (bank > 0) {
        value *= 2;
        this.run.bank = Math.max(0, bank - pk.value);
      }
      value *= 1 + (this.stats.specials.crumbBonus || 0);
      this.run.crumbs += value;
      this.localStats.crumbs += value;
      this.gainXp(value * 0.5);
      this.pickupStreak = (this.pickupStreak || 0) + 1;
      if (this.pickupStreak > 24) this.pickupStreak = 0;
      if (!this.headless) Audio.sfx('pickup', { vol: 0.4, step: Math.min(12, this.pickupStreak) });
      this.addParticles(pk.x, pk.y, 2, PAL.crumb, 40, 5, 0.3, 'circle');
    } else if (pk.type === 'dew') {
      p.hp = Math.min(p.maxHp, p.hp + pk.value);
      this.addText(p.x, p.y - 40, '+' + pk.value, PAL.dew, 24, false);
      this.addParticles(pk.x, pk.y, 8, PAL.dew, 80, 6, 0.5, 'circle');
      if (!this.headless) Audio.sfx('heal', { vol: 0.6 });
    } else if (pk.type === 'cache') {
      this.caches++;
      this.run.caches = (this.run.caches || 0) + 1;
      this.addText(p.x, p.y - 50, 'CACHE!', PAL.gold, 26, true);
      this.addParticles(pk.x, pk.y, 14, PAL.gold, 130, 8, 0.6, 'shard');
      if (!this.headless) Audio.sfx('buy', { vol: 0.7, pitch: 1.2 });
    }
  }

  gainXp(amount) {
    const gain = amount * (1 + (this.stats.xpGain || 0));
    this.run.xp += gain;
    let leveled = 0;
    while (this.run.xp >= this.xpToNext()) {
      this.run.xp -= this.xpToNext();
      this.run.level++;
      leveled++;
      if (this.run.level > (this.run.maxLevel || 0)) this.run.maxLevel = this.run.level;
    }
    if (leveled > 0) {
      this.run.pendingLevels = (this.run.pendingLevels || 0) + leveled;
      this.levelQueue.push(leveled);
      this.addFx('ring', this.player.x, this.player.y, { radius: 150, color: PAL.crumb, life: 0.6, width: 8 });
      this.addParticles(this.player.x, this.player.y, 20, PAL.crumb, 160, 9, 0.7, 'circle');
      this.addText(this.player.x, this.player.y - 60, 'LEVEL ' + this.run.level, PAL.gold, 30, true);
      if (!this.headless) Audio.sfx('levelup', { vol: 0.8 });
      this.emit('levelup');
    }
  }

  xpToNext() {
    const l = Math.max(1, this.run.level);
    return Math.round(10 + 6 * l + 1.9 * Math.pow(l, 1.4));
  }

  addParticles(x, y, count, color, speed, size, life, type) {
    if (this.headless) return;
    const reduce = Save.settings.reduceFx;
    if (reduce) count = Math.ceil(count * 0.4);
    if (this.pools.particle.live > 1200) count = Math.ceil(count * 0.3);
    for (let i = 0; i < count; i++) {
      const pt = this.pools.particle.spawn();
      if (!pt) break;
      const a = this.rngFx.angle();
      const sp = speed * (0.3 + this.rngFx.next() * 0.9);
      pt.x = x + (this.rngFx.next() - 0.5) * 8;
      pt.y = y + (this.rngFx.next() - 0.5) * 8;
      pt.px = pt.x; pt.py = pt.y;
      pt.vx = Math.cos(a) * sp;
      pt.vy = Math.sin(a) * sp;
      pt.life = life * (0.7 + this.rngFx.next() * 0.6);
      pt.maxLife = pt.life;
      pt.size = size * (0.6 + this.rngFx.next() * 0.8);
      pt.color = color;
      pt.type = type || 'circle';
      pt.rot = this.rngFx.angle();
      pt.spin = (this.rngFx.next() - 0.5) * 10;
      pt.drag = type === 'spark' ? 0.86 : 0.93;
      pt.grav = type === 'shard' ? 120 : 0;
      pt.alpha = 1;
    }
  }

  updateParticles(dt) {
    for (const pt of this.pools.particle.items) {
      if (!pt.alive) continue;
      pt.px = pt.x; pt.py = pt.y;
      pt.life -= dt;
      if (pt.life <= 0) { pt.alive = false; continue; }
      pt.vy += pt.grav * dt;
      const drag = Math.pow(pt.drag, dt * 60);
      pt.vx *= drag; pt.vy *= drag;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rot += pt.spin * dt;
    }
  }

  addDecal(x, y, r, color) {
    if (this.headless) return;
    const d = this.pools.decal.spawn();
    if (!d) return;
    d.x = x; d.y = y; d.r = r * (0.8 + this.rngFx.next() * 0.5);
    d.color = color;
    d.life = 7; d.maxLife = 7;
    d.seed = this.rngFx.next() * 10;
    d.alpha = 0.24;
  }

  updateDecals(dt) {
    for (const d of this.pools.decal.items) {
      if (!d.alive) continue;
      d.life -= dt;
      if (d.life <= 0) d.alive = false;
    }
  }

  updateTexts(dt) {
    for (const t of this.pools.text.items) {
      if (!t.alive) continue;
      t.px = t.x; t.py = t.y;
      t.life -= dt;
      if (t.life <= 0) { t.alive = false; continue; }
      t.vy += 150 * dt;
      t.y += t.vy * dt;
      t.x += t.offsetX * dt;
    }
  }

  addFx(type, x, y, opts) {
    if (this.headless) return null;
    opts = opts || {};
    const f = this.pools.fx.spawn();
    if (!f) return null;
    f.type = type;
    f.x = x; f.y = y; f.px = x; f.py = y;
    f.angle = opts.angle || 0;
    f.arc = opts.arc || 1;
    f.radius = opts.radius || 80;
    f.x2 = opts.x2 || 0;
    f.y2 = opts.y2 || 0;
    f.life = opts.life || 0.25;
    f.maxLife = f.life;
    f.color = opts.color || PAL.cream;
    f.width = opts.width || 4;
    f.damage = opts.damage || 0;
    f.hitsLeft = opts.hitsLeft || 0;
    f.tickTimer = 0;
    f.tickRate = opts.tickRate || 0.12;
    f.knock = 0;
    f.seed = this.rngFx.next() * 10;
    return f;
  }

  /* ------------------------------------------------------------------ *
   * WAVE DIRECTOR
   * ------------------------------------------------------------------ */
  updateDirector(dt) {
    if (this.phase === 'intro') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = 'fight';
        this.waveTime = 0;
        this.banner = {
          text: 'WAVE ' + this.wave, sub: this.waveMod ? this.waveMod.name + ' — ' + this.waveMod.desc : 'DEFEND THE HOARD',
          time: 1.6, max: 1.6, color: PAL.cream,
        };
        if (!this.headless) Audio.sfx('waveStart', { vol: 0.7 });
        if (this.waveData.boss) this.spawnBoss();
      }
      return;
    }

    if (this.phase === 'fight') {
      this.waveTime += dt;
      const t = this.waveTime / this.waveDuration;
      // Ease spawns off in the last fifth of the wave so the player can finish
      // the stragglers instead of meeting peak density at the clear line.
      let bt = U.clamp(t, 0, 1);
      if (bt > 0.78) bt = U.lerp(1, 0.3, (bt - 0.78) / 0.22);
      const budget = U.lerp(this.waveData.budget[0], this.waveData.budget[1], bt);
      this.spawnAcc += budget * dt * (this.waveMod && this.waveMod.spawnMul ? this.waveMod.spawnMul : 1);
      while (this.spawnAcc >= 1) {
        this.spawnAcc -= 1;
        this.issueSpawn();
      }
      // Boss waves require the boss to die.
      if (this.waveData.boss) {
        if (this.boss && this.waveTime >= this.waveDuration) {
          this.waveTime = this.waveDuration;
          if (!this.bossRemainWarned) {
            this.bossRemainWarned = true;
            this.banner = { text: 'THE BOSS REMAINS', sub: 'THE WAVE WILL NOT END UNTIL IT DOES', time: 2, max: 2, color: PAL.danger };
          }
        }
        if (!this.boss && (this.waveDefeated || this.bossDefeated)) this.beginWaveClear();
      } else if (this.waveTime >= this.waveDuration) {
        this.beginWaveClear();
      }
      // Ambient hazards for rain waves.
      if (this.waveMod && this.waveMod.rain) {
        this.rainTimer = (this.rainTimer || 0) - dt;
        if (this.rainTimer <= 0) {
          this.rainTimer = 3.4;
          const a = this.rngSim.angle();
          const rr = 120 + this.rngSim.next() * 260;
          this.spawnCloud(
            U.clamp(this.player.x + Math.cos(a) * rr, 80, this.arenaW - 80),
            U.clamp(this.player.y + Math.sin(a) * rr, 80, this.arenaH - 80),
            84, 6, 10, PAL.acid, false, 0, true
          );
        }
      }
      return;
    }

    if (this.phase === 'clearing') {
      this.waveClearTimer -= dt;
      // Chain-pop remaining enemies in bursts.
      this.chainPopTimer = (this.chainPopTimer || 0) - dt;
      if (this.chainPopTimer <= 0) {
        this.chainPopTimer = 0.05;
        let killed = 0;
        for (const e of this.pools.enemy.items) {
          if (!e.alive) continue;
          if (e.boss) continue;
          this.addParticles(e.x, e.y, 3, e.color, 60, 6, 0.3, 'shard');
          e.alive = false;
          this.pools.enemy.live = Math.max(0, this.pools.enemy.live - 1);
          killed++;
          if (killed >= 6) break;
        }
      }
      if (this.waveClearTimer <= 0) this.finishWave();
    }
  }

  spawnBoss() {
    if (this.director.bossSpawned) return;
    this.director.bossSpawned = true;
    const bx = U.clamp(this.player.x, 200, this.arenaW - 200);
    const by = U.clamp(this.player.y - 420, 150, this.arenaH - 150);
    const boss = this.spawnEnemy(this.waveData.boss, bx, by);
    if (boss) {
      this.addFx('ring', bx, by, { radius: 200, color: PAL.danger, life: 0.8, width: 8 });
      this.addParticles(bx, by, 30, PAL.danger, 200, 10, 0.7, 'shard');
    }
  }

  enemyCap() {
    // A hard ceiling keeps a slow clear from turning into a wall of bugs.
    return Math.min(90, 28 + Math.round(this.wave * 3));
  }

  issueSpawn() {
    if (this.pools.enemy.count() + this.pools.marker.count() >= this.enemyCap()) return;
    const mix = this.waveData.mix || [];
    if (!mix.length) return;
    const pick = this.rngSpawn.weighted(mix);
    if (!pick) return;
    const data = ENEMY_BY_ID[pick.id];
    if (!data) return;
        // Telegraph markers appear 0.9s before the bug itself.
    const pos = this.findSpawnPoint(420);
    const mk = this.pools.marker.spawn();
    if (!mk) return;
    mk.x = pos.x; mk.y = pos.y;
    mk.life = 0.9; mk.maxLife = 0.9;
    mk.enemyType = pick.id;
    mk.r = Math.max(26, data.r * 1.5);
    mk.elite = this.rngSpawn.next() < this.eliteChance();
    mk.seed = this.rngSpawn.next() * 10;
  }

  eliteChance() {
    let c = (this.waveData.elite || 0);
    if (this.waveMod && this.waveMod.eliteAdd) c += this.waveMod.eliteAdd;
    c += this.difficulty.tier * 0.008;
    return Math.min(0.5, c);
  }

  findSpawnPoint(minDist) {
    const p = this.player;
    for (let i = 0; i < 14; i++) {
      const a = this.rngSpawn.angle();
      const rr = 720 + this.rngSpawn.next() * 460;
      const x = U.clamp(p.x + Math.cos(a) * rr, 60, this.arenaW - 60);
      const y = U.clamp(p.y + Math.sin(a) * rr, 60, this.arenaH - 60);
      if (U.dist2(x, y, p.x, p.y) >= minDist * minDist) return { x, y };
    }
    return { x: U.clamp(p.x + 800, 60, this.arenaW - 60), y: U.clamp(p.y, 60, this.arenaH - 60) };
  }

  updateMarkers(dt) {
    const markers = this.pools.marker.items;
    for (let i = 0; i < markers.length; i++) {
      const mk = markers[i];
      if (!mk.alive) continue;
      mk.life -= dt;
      if (mk.life <= 0) {
        mk.alive = false;
        if (this.pools.enemy.count() >= this.enemyCap()) continue;
        const e = this.spawnEnemy(mk.enemyType, mk.x, mk.y, { elite: mk.elite });
        if (e) {
          e.invuln = 0.25;
          this.addParticles(mk.x, mk.y, 10, e.color, 90, 7, 0.4, 'circle');
          this.addFx('ring', mk.x, mk.y, { radius: e.r * 2, color: e.color, life: 0.3, width: 3 });
        }
      }
    }
  }

  beginWaveClear() {
    if (this.phase === 'clearing' || this.player.dead) return;
    this.phase = 'clearing';
    this.waveEnding = true;
    this.waveClearTimer = 1.7;
    this.bossBar = 0;
    this.banner = { text: 'WAVE CLEAR', sub: 'THE HOARD HOLDS', time: 1.6, max: 1.6, color: PAL.crumb };
    if (!this.headless) Audio.sfx('waveClear', { vol: 0.9 });
    // All pickups fly to the player.
    for (const pk of this.pools.pickup.items) if (pk.alive) pk.forced = true;
    this.noHitWaveDone = this.noHitWave;
  }

  finishWave() {
    if (this.waveEnded || this.player.dead) return;
    this.waveEnded = true;
    this.phase = 'shopping';
    this.run.playerX = this.player.x;
    this.run.playerY = this.player.y;
    // Bank leftover crumbs on the floor.
    let leftover = 0;
    for (const pk of this.pools.pickup.items) {
      if (pk.alive && pk.type === 'crumb') { leftover += pk.value; pk.alive = false; }
    }
    this.run.bank = (this.run.bank || 0) + leftover;
    // Harvest income.
    const harvest = Math.floor(this.stats.harvest);
    if (harvest > 0) this.run.crumbs += harvest;
    this.localStats.harvest = harvest;
    this.run.killsThisWave = this.localStats.kills;
    this.run.noHitWave = this.noHitWaveDone !== false;
    // Recover a slice of max HP between waves. Without this, chip damage from
    // eight waves of contact and stray shots compounds into an unavoidable death.
    const heal = Math.max(2, Math.round(this.player.maxHp * 0.04));
    const before = this.player.hp;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
    this.run.hp = this.player.hp;
    this.run.lastWaveHeal = Math.round(this.player.hp - before);
    this.localStats.healed = (this.localStats.healed || 0) + this.run.lastWaveHeal;
    if (this.onWaveEnd) this.onWaveEnd();
  }

  /* ------------------------------------------------------------------ *
   * TUTORIAL, EVENTS, MISC
   * ------------------------------------------------------------------ */
  showTutorial(id) {
    if (!this.tutorialEnabled) return;
    if (this.tutorial[id]) return;
    const step = TUTORIAL_STEPS.find((s) => s.id === id);
    if (!step) return;
    this.tutorial[id] = true;
    this.toast = { text: step.text, sub: step.sub, time: 3.4, max: 3.4 };
  }

  updateTutorial(dt) {
    if (!this.tutorialEnabled) return;
    if (this.phase !== 'fight' && this.phase !== 'intro') return;
    for (const step of TUTORIAL_STEPS) {
      if (step.at < 0 || this.tutorial[step.id]) continue;
      if (this.wave !== 1) { this.tutorial[step.id] = true; continue; }
      if (this.time >= step.at) this.showTutorial(step.id);
    }
    if (this.toast) {
      this.toast.time -= dt;
      if (this.toast.time <= 0) this.toast = null;
    }
  }

  emit(name, payload) {
    this.events.push({ name, payload });
    if (this.events.length > 32) this.events.shift();
  }

  /* ------------------------------------------------------------------ *
   * HEADLESS BOT (balance simulations)
   * ------------------------------------------------------------------ */
  botThink() {
    const p = this.player;
    let threatX = 0, threatY = 0, threatCount = 0;
    let nearest = null, nearestD = 1e9;
    this.grid.query(p.x, p.y, 480, (e) => {
      const dx = e.x - p.x, dy = e.y - p.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d < 430) {
        threatX -= (dx / d) * (430 - d);
        threatY -= (dy / d) * (430 - d);
        threatCount++;
      }
      if (d < nearestD) { nearestD = d; nearest = e; }
    });
    // Enemy projectiles are threats too. A human reads these; the bot must too.
    for (const pr of this.pools.projectile.items) {
      if (!pr.alive || pr.owner !== 2) continue;
      const dx = pr.x - p.x, dy = pr.y - p.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d < 220) {
        threatX -= (dx / d) * (220 - d) * 1.5;
        threatY -= (dy / d) * (220 - d) * 1.5;
        threatCount++;
      }
    }

    // Collect nearby pickups.
    let pickX = 0, pickY = 0, pickCount = 0;
    for (const pk of this.pools.pickup.items) {
      if (!pk.alive) continue;
      const d = U.dist(pk.x, pk.y, p.x, p.y);
      if (d < 520) { pickX += (pk.x - p.x) / (d + 40); pickY += (pk.y - p.y) / (d + 40); pickCount++; }
    }
    // A melee build has to close the distance or it never deals damage. The
    // bot leans toward the nearest bug when melee weapons dominate.
    let melee = 0, totalW = 0;
    for (const wr of this.weaponRuntime) {
      totalW++;
      if (wr.def && wr.def.cls === 'melee') melee++;
    }
    const meleeFocus = totalW ? Math.min(1, melee / Math.max(1, Math.min(3, totalW))) : 0;
    const nx0 = nearest ? (nearest.x - p.x) / nearestD : 0;
    const ny0 = nearest ? (nearest.y - p.y) / nearestD : 0;
    // When the swarm closes in, survival outweighs collecting.
    const threatWeight = (threatCount > 3 ? 2.6 : 1.6) * (1 - 0.3 * meleeFocus);
    const pickWeight = threatCount > 3 ? 0.7 : 1.6;
    let mx = threatX * threatWeight + pickX * pickWeight;
    let my = threatY * threatWeight + pickY * pickWeight;
    // Straight repulsion cancels in a symmetric surround. Strafe around the
    // nearest bug so the bot circles the swarm instead of standing still.
    if (nearest && threatCount > 2) {
      mx += -ny0 * (2.2 + 0.9 * meleeFocus);
      my += nx0 * (2.2 + 0.9 * meleeFocus);
    }
    if (nearest && meleeFocus > 0 && nearestD > 190) {
      mx += nx0 * 3.4 * meleeFocus;
      my += ny0 * 3.4 * meleeFocus;
    }
    // Stay inside the arena.
    if (p.x < 160) mx += 2;
    if (p.x > this.arenaW - 160) mx -= 2;
    if (p.y < 160) my += 2;
    if (p.y > this.arenaH - 160) my -= 2;
    if (nearest && nearestD > 340 && pickCount === 0) { mx += (nearest.x - p.x) / nearestD * 0.4; my += (nearest.y - p.y) / nearestD * 0.4; }
    const l = Math.sqrt(mx * mx + my * my);
    if (l < 0.001) return { x: 0, y: 0, mag: 0 };
    return { x: mx / l, y: my / l, mag: 1 };
  }

  updateBotExtras(dt) {
    // The bot uses dash when surrounded and heals via normal means.
    this.player.dashCd = Math.max(0, this.player.dashCd - 0);
  }
}
