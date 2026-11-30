/* CARAPACE — all screens outside the wave.
   Immediate mode: every screen draws itself and handles its own clicks via the
   UI toolkit. Game state transitions live in main.js. */
'use strict';

const Screens = {
  /* ------------------------------ helpers ------------------------------ */
  overlay(a, tint) {
    Gfx.rect(0, 0, Config.W, Config.H, tint || 'rgba(8,6,14,' + a + ')');
  },

  backdrop(g, dt) {
    const c = Gfx.ctx;
    const gr = c.createLinearGradient(0, 0, 0, Config.H);
    gr.addColorStop(0, '#1b2724');
    gr.addColorStop(0.55, '#222f2a');
    gr.addColorStop(1, '#141d1b');
    c.fillStyle = gr;
    c.fillRect(0, 0, Config.W, Config.H);
    // Drifting silhouettes keep menus alive.
    const rng = new RNG(99);
    for (let i = 0; i < 9; i++) {
      const speed = 10 + rng.next() * 18;
      const x = ((rng.next() * Config.W + g.menuTime * speed) % (Config.W + 240)) - 120;
      const y = 80 + rng.next() * (Config.H - 160) + Math.sin(g.menuTime * 0.6 + i) * 18;
      const s = 0.35 + rng.next() * 0.5;
      c.save();
      c.globalAlpha = 0.09;
      c.translate(x, y);
      BugArt.draw(['ant', 'roach', 'weevil', 'moth', 'beetle'][i % 5], 26 * s, '#9fb8a8', '#c9d3da', 1, 0, g.menuTime * 2 + i, { blink: 0, legs: false });
      c.restore();
    }
    // Warm bulb glow.
    const g2 = c.createRadialGradient(Config.W * 0.78, 120, 20, Config.W * 0.78, 120, 720);
    g2.addColorStop(0, 'rgba(246,196,83,0.16)');
    g2.addColorStop(1, 'rgba(246,196,83,0)');
    c.fillStyle = g2;
    c.fillRect(0, 0, Config.W, Config.H);
  },

  header(title, sub, rightText) {
    Gfx.text(title, 80, 92, { size: 48, color: PAL.cream, weight: 900, outline: 6, shadow: 6 });
    if (sub) Gfx.text(sub, 82, 124, { size: 19, color: PAL.creamDim, weight: 600 });
    if (rightText) {
      Gfx.text(rightText, Config.W - 80, 92, { size: 20, color: PAL.creamDim, align: 'right', weight: 700 });
    }
  },

  backButton(g, target, label) {
    if (UI.button('back_' + target, 60, Config.H - 86, 210, 56, label || 'BACK', { icon: 'arrow', size: 20, kind: 'plain' })) {
      g.goto(target);
    }
  },

  statValue(s, key) {
    const def = STAT_DEFS.find((d) => d.key === key);
    if (!def) return '-';
    return def.fmt(s[key] || 0);
  },

  statGrid(g, x, y, w, cols, keys, stats) {
    const colW = w / cols;
    const rows = Math.ceil(keys.length / cols);
    for (let i = 0; i < keys.length; i++) {
      const def = STAT_DEFS.find((d) => d.key === keys[i]);
      if (!def) continue;
      const cx = x + (i % cols) * colW;
      const cy = y + Math.floor(i / cols) * 34;
      Gfx.icon(def.icon, cx + 11, cy + 14, 18, def.color);
      Gfx.text(def.name, cx + 26, cy + 20, { size: 16, color: PAL.creamDim, weight: 600 });
      let val = def.fmt(stats[def.key] || 0);
      if (def.key === 'maxHp') val = Math.round(stats.maxHp);
      Gfx.text(val, cx + colW - 16, cy + 20, { size: 17, color: PAL.cream, align: 'right', weight: 800 });
      if (UI.hit(cx, cy, colW - 8, 30)) {
        UI.tip(def.name, def.desc + ' (current: ' + val + ')');
      }
    }
    return rows * 34;
  },

  abilityRow(g, run, x, y, w) {
    const abilities = run.abilities || [];
    Gfx.text('ABILITIES (' + abilities.length + '/3)', x + 4, y, { size: 14, color: PAL.creamDim, weight: 800 });
    const gap = 6;
    const cw = (w - gap * 2) / 3;
    for (let i = 0; i < ABILITY_RARITY_ORDER.length; i++) {
      const rarity = ABILITY_RARITY_ORDER[i];
      const color = RARITY[rarity].color;
      const ability = abilities.map((id) => ABILITY_BY_ID[id]).find((a) => a && a.rarity === rarity);
      const cx = x + i * (cw + gap);
      const cy = y + 8;
      Gfx.rr(cx, cy, cw, 30, 7, U.rgba(color, ability ? 0.14 : 0.04), U.rgba(color, ability ? 0.5 : 0.2), 1.4);
      if (ability) Gfx.icon(ability.icon, cx + 15, cy + 15, 15, ability.color);
      let label = ability ? ability.name : 'EMPTY ' + rarity.toUpperCase();
      while (Gfx.measure(label, 12, 700) > cw - (ability ? 34 : 24) && label.length > 5) label = label.slice(0, -2) + '…';
      Gfx.text(label, cx + (ability ? 27 : 12), cy + 20, { size: 12, color: ability ? PAL.cream : 'rgba(244,236,216,0.35)', weight: 700 });
      if (UI.hit(cx, cy, cw, 30)) {
        if (ability) UI.tip(ability.name, ability.desc + '\n' + ability.flavor);
        else UI.tip(rarity.toUpperCase() + ' ABILITY SLOT', 'Rare shop offers can fill this slot. One ability per rarity.');
      }
    }
    return 44;
  },

  buildPanel(g, x, y, w, h, opts) {
    opts = opts || {};
    UI.panel(x, y, w, h, { header: opts.header || 'YOUR BUILD' });
    const run = g.run;
    const stats = Build.compute(CHARACTER_BY_ID[run.charId], run.items, run.weapons, run.levelMods, run.abilities || []);
    // Weapons.
    Gfx.text('WEAPONS', x + 22, y + 82, { size: 14, color: PAL.creamDim, weight: 800 });
    for (let i = 0; i < 6; i++) {
      const wi = run.weapons[i];
      const ry = y + 96 + i * 40;
      Gfx.rr(x + 18, ry, w - 36, 34, 8, 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.08)', 1.5);
      if (wi) {
        const def = WEAPON_BY_ID[wi.id];
        UI.weaponArt(def, x + 40, ry + 17, 30);
        Gfx.text(def.name, x + 62, ry + 22, { size: 16, color: PAL.cream, weight: 700 });
        // Tier pips.
        for (let t = 0; t < 4; t++) {
          Gfx.circle(x + w - 92 + t * 15, ry + 17, 5, t < wi.tier ? TIER_COLOR[wi.tier - 1] : 'rgba(255,255,255,0.12)', PAL.ink, 1.5);
        }
        Gfx.text(def.cls.toUpperCase(), x + w - 38, ry + 22, { size: 11, color: PAL.creamDim, align: 'right', weight: 700 });
      } else {
        Gfx.text('empty slot', x + 40, ry + 22, { size: 15, color: 'rgba(244,236,216,0.25)', weight: 600 });
      }
    }
    // Abilities.
    let iy = y + 96 + 6 * 40 + 12;
    this.abilityRow(g, run, x + 18, iy, w - 36);
    iy += 48;
    Gfx.text('ITEMS (' + run.items.length + ')', x + 22, iy, { size: 14, color: PAL.creamDim, weight: 800 });
    const counts = {};
    for (const id of run.items) counts[id] = (counts[id] || 0) + 1;
    let cx = x + 18, cy = iy + 12;
    for (const id of Object.keys(counts)) {
      const it = ITEM_BY_ID[id];
      if (!it) continue;
      const label = it.name + (counts[id] > 1 ? ' ×' + counts[id] : '');
      const cw = Gfx.measure(label, 14, 700) + 38;
      if (cx + cw > x + w - 18) { cx = x + 18; cy += 30; }
      if (cy > y + h - 20) break;
      Gfx.rr(cx, cy, cw, 26, 7, U.rgba(RARITY[it.rarity].color, 0.12), U.rgba(RARITY[it.rarity].color, 0.4), 1.5);
      Gfx.icon(it.icon, cx + 12, cy + 13, 15, it.color);
      Gfx.text(label, cx + 24, cy + 18, { size: 13, color: PAL.cream, weight: 700 });
      if (UI.hit(cx, cy, cw, 26)) UI.tip(it.name, it.desc + '\n' + it.flavor);
      cx += cw + 6;
    }
    if (!run.items.length) {
      Gfx.text('No items yet. The shop sells them.', x + 22, iy + 34, { size: 15, color: 'rgba(244,236,216,0.3)', weight: 600 });
    }
  },

  bugPreview(char, x, y, scale, t, silhouette) {
    const c = Gfx.ctx;
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    if (silhouette) {
      BugArt.draw(char.look.shape, 46, '#3a3448', '#4a4360', 0, 0, t, { blink: 1, legs: true, mask: true });
    } else {
      BugArt.draw(char.look.shape, 46, char.look.body, char.look.accent, Math.sin(t * 0.8) * 0.4, 0.7, t * 1.6, {
        blink: (Math.sin(t * 1.3) > 0.96) ? 1 : 0,
        mask: char.look.mask,
      });
    }
    c.restore();
  },

  /* ------------------------------- TITLE ------------------------------- */
  title(g, dt) {
    this.backdrop(g, dt);
    const c = Gfx.ctx;
    const bob = Math.sin(g.menuTime * 1.4) * 8;
    // Logo.
    c.save();
    c.translate(520, 240 + bob);
    const chars = 'CARAPACE'.split('');
    const totalW = 760;
    let x = -totalW / 2;
    for (let i = 0; i < chars.length; i++) {
      const wob = Math.sin(g.menuTime * 2 + i * 0.5) * 3;
      Gfx.text(chars[i], x, wob, {
        size: 132, color: i === 4 ? PAL.crumb : PAL.cream, weight: 900, outline: 14, shadow: 12,
      });
      x += Gfx.measure(chars[i], 132, 900) * 0.95;
    }
    c.restore();
    Gfx.text('A SKITTERING SURVIVAL', 520, 300, {
      size: 22, color: PAL.creamDim, align: 'center', weight: 700,
    });
    // Hero and friends on the right.
    this.bugPreview(CHARACTER_BY_ID.clank, 1480, 340 + Math.sin(g.menuTime * 2) * 14, 2.5, g.menuTime, false);
    const c2 = Gfx.ctx;
    c2.save();
    c2.globalAlpha = 0.5;
    for (let i = 0; i < 3; i++) {
      const ex = 1310 + i * 150;
      const ey = 560 + Math.sin(g.menuTime * 1.4 + i * 1.7) * 20;
      c2.save();
      c2.translate(ex, ey);
      BugArt.draw(['roach', 'weevil', 'tick'][i], 30, ['#5e4a3a', '#7a6b4a', '#6b4a4a'][i], '#ffd76a', -1, 0, g.menuTime * 3 + i, { blink: 0 });
      c2.restore();
    }
    c2.restore();

    // Menu.
    const bx = 150, bw = 390, bh = 54, gap = 12;
    let y = 360;
    const save = Save.loadRun();
    if (save) {
      if (UI.button('t_continue', bx, y, bw, bh, 'CONTINUE — WAVE ' + save.wave, { kind: 'primary', size: 20 })) {
        g.continueRun(save);
      }
      y += bh + gap;
    }
    if (UI.button('t_new', bx, y, bw, bh, 'NEW RUN', { kind: 'primary', size: 22 })) g.goto('chars');
    y += bh + gap;
    if (UI.button('t_daily', bx, y, bw, bh, 'DAILY CHALLENGE', { size: 20, sub: Screens.dailyLabel() })) g.startDaily();
    y += bh + gap + 6;
    const halfW = (bw - gap) / 2;
    if (UI.button('t_chars', bx, y, halfW, bh, 'BUGS', { size: 18 })) g.goto('chars');
    if (UI.button('t_coll', bx + halfW + gap, y, halfW, bh, 'CODEX', { size: 18 })) g.goto('collection');
    y += bh + gap;
    if (UI.button('t_stats', bx, y, halfW, bh, 'STATS', { size: 18 })) g.goto('stats');
    if (UI.button('t_set', bx + halfW + gap, y, halfW, bh, 'SETTINGS', { size: 18 })) g.goto('settings');
    y += bh + gap;
    if (UI.button('t_credits', bx, y, bw, bh, 'CREDITS', { size: 18 })) g.goto('credits');

    Gfx.text('v1.0  •  ' + ACHIEVEMENTS.length + ' achievements  •  ' + ITEMS.length + ' items  •  ' + ABILITIES.length + ' abilities  •  ' + WEAPONS.length + ' weapons',
      150, Config.H - 84, { size: 15, color: 'rgba(244,236,216,0.35)', weight: 600 });
    if (Save.notice) {
      Gfx.text(Save.notice, 150, Config.H - 58, { size: 15, color: PAL.danger, weight: 700 });
    }
    Gfx.text('F3 — debug  •  ESC — pause', Config.W - 60, Config.H - 58, {
      size: 15, color: 'rgba(244,236,216,0.3)', align: 'right', weight: 600,
    });
  },

  dailyLabel() {
    const d = new Date();
    const key = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    const daily = Save.profile.daily || {};
    if (daily.completedDate === key) return 'completed today';
    if (daily.completed) return 'seed ' + key;
    return 'seed ' + key;
  },

  /* --------------------------- CHARACTER SELECT --------------------------- */
  chars(g, dt) {
    this.backdrop(g, dt);
    this.header('CHOOSE YOUR BUG', 'Twelve carapaces. One hoard. Pick the one that fits your hands.', '');
    // Difficulty pills.
    const unlocked = g.unlockedDifficulties();
    const diffY = 1080 - 214;
    Gfx.text('DANGER LEVEL', 80, diffY - 12, { size: 15, color: PAL.creamDim, weight: 800 });
    for (let i = 0; i < DIFFICULTIES.length; i++) {
      const d = DIFFICULTIES[i];
      const open = unlocked.includes(d.id);
      const px = 80 + i * 198;
      const sel = g.difficulty === d.id;
      if (UI.button('diff_' + d.id, px, diffY, 182, 48, d.name.toUpperCase(), {
        size: 16, fill: sel ? U.rgba(d.color, 0.35) : 'rgba(255,255,255,0.05)',
        fillHover: U.rgba(d.color, 0.25), disabled: !open,
        tip: [d.name, d.desc + (open ? '' : '\nUnlocks at ' + d.unlockWins + ' total wins.')],
      })) g.setDifficulty(d.id);
      if (!open) Gfx.text('🔒', px + 166, diffY + 29, { size: 14, color: PAL.creamDim, align: 'center' });
    }
    // Seed.
    const sx = 1320, sy = diffY - 26;
    UI.panel(sx, sy, 520, 74, { fill: 'rgba(22,20,32,0.9)' });
    Gfx.text('RUN SEED', sx + 18, sy + 24, { size: 13, color: PAL.creamDim, weight: 800 });
    Gfx.text(g.seedEditing ? (g.seedText || '') + '|' : (g.seedText || 'random'), sx + 18, sy + 54, {
      size: 22, color: g.seedEditing ? PAL.crumb : PAL.cream, weight: 800,
    });
    if (UI.button('seed_btn', sx + 360, sy + 14, 142, 46, g.seedEditing ? 'DONE' : 'EDIT', { size: 16 })) {
      g.toggleSeedEdit();
    }
    if (g.seedEditing) {
      const t = Input.typed.replace(/[^a-zA-Z0-9_-]/g, '');
      if (t) g.seedText = (g.seedText + t).slice(0, 18);
      if (Input.pressed('confirm') || Input.pressed('back')) g.seedEditing = false;
    }

    // Cards.
    const cols = 4, cw = 410, chh = 208;
    for (let i = 0; i < CHARACTERS.length; i++) {
      const ch = CHARACTERS[i];
      const cx = 80 + (i % cols) * 442;
      const cy = 164 + Math.floor(i / cols) * 232;
      const isLocked = !g.isCharUnlocked(ch);
      const sel = g.selectedChar === ch.id;
      const hover = UI.hit(cx, cy, cw, chh);
      const c = Gfx.ctx;
      c.save();
      c.globalAlpha = 0.35;
      Gfx.rr(cx + 4, cy + 7, cw, chh, 16, '#000');
      c.restore();
      Gfx.rr(cx, cy, cw, chh, 16, sel ? 'rgba(246,196,83,0.14)' : hover ? 'rgba(255,255,255,0.08)' : 'rgba(34,30,46,0.94)', sel ? PAL.crumb : PAL.ink, sel ? 4 : 3);
      this.bugPreview(ch, cx + 88, cy + 104, 1.1, g.menuTime + i, isLocked);
      Gfx.text(isLocked ? '???' : ch.name, cx + 172, cy + 52, { size: 30, color: isLocked ? '#6d6878' : PAL.cream, weight: 900 });
      Gfx.text(ch.species, cx + 172, cy + 78, { size: 15, color: PAL.creamDim, weight: 600 });
      if (isLocked) {
        Gfx.text('LOCKED', cx + 172, cy + 112, { size: 14, color: PAL.danger, weight: 900 });
        const ach = ACHIEVEMENT_BY_ID[ch.unlock];
        Gfx.textBlock(ach ? ach.desc : ch.unlockText || 'Keep playing.', cx + 172, cy + 138, cw - 192, {
          size: 15, color: PAL.creamDim, weight: 600, lineHeight: 19,
        });
      } else {
        for (let b = 0; b < Math.min(3, ch.bonuses.length); b++) {
          Gfx.text('+ ' + ch.bonuses[b].replace(/^\+/, ''), cx + 172, cy + 108 + b * 21, { size: 14, color: PAL.mossLt, weight: 700 });
        }
        for (let b = 0; b < Math.min(1, ch.drawbacks.length); b++) {
          Gfx.text('− ' + ch.drawbacks[b].replace(/^−/, ''), cx + 172, cy + 174, { size: 14, color: '#e08080', weight: 700 });
        }
        Gfx.text('HP ' + ch.hp + '  ·  Arm ' + (ch.armor > 0 ? '+' : '') + ch.armor + '  ·  ' + ch.shells + ' shell' + (ch.shells === 1 ? '' : 's') + ' × ' + ch.pips + ' hits',
          cx + 16, cy + 197, { size: 12, color: 'rgba(244,236,216,0.55)', weight: 600 });
      }
      if (hover && !isLocked) {
        UI.tip(ch.name + ' — ' + ch.species, ch.bio + '\n\nBonuses: ' + ch.bonuses.join(', ') +
          (ch.drawbacks.length ? '\nDrawbacks: ' + ch.drawbacks.join(', ') : '\nNo drawbacks.') +
          '\n\nBase: ' + ch.hp + ' HP · ' + (ch.armor > 0 ? '+' : '') + ch.armor + ' Armour · ' + ch.shells + ' shell' + (ch.shells === 1 ? '' : 's') + ' × ' + ch.pips + ' hits per shell.');
        if (Input.mouse.pressed) {
          g.selectedChar = ch.id;
          g.selectedWeapon = ch.startWeapons[0];
          Audio.sfx('click');
        }
      }
      if (sel) {
        Gfx.text('SELECTED', cx + cw - 22, cy + 30, { size: 12, color: PAL.crumb, align: 'right', weight: 900 });
      }
      // Keyboard/gamepad-selectable confirm for each unlocked bug.
      if (!isLocked && UI.smallButton('pick_' + ch.id, cx + cw - 100, cy + chh - 38, 84, 26, sel ? 'PICKED' : 'PICK', {
        size: 12, fill: sel ? PAL.crumb : '#3a3550', color: sel ? PAL.ink2 : PAL.cream,
      })) {
        g.selectedChar = ch.id;
        g.selectedWeapon = ch.startWeapons[0];
        Audio.sfx('click');
      }
    }

    this.backButton(g, 'title', 'BACK');
    const ch = CHARACTER_BY_ID[g.selectedChar];
    if (UI.button('to_weapons', Config.W - 330, Config.H - 86, 270, 56, 'WEAPON ›', { kind: 'primary', size: 20 })) {
      if (ch && g.isCharUnlocked(ch)) g.goto('weapons');
      else Audio.sfx('deny');
    }
  },

  /* ---------------------------- WEAPON SELECT ---------------------------- */
  weapons(g, dt) {
    this.backdrop(g, dt);
    const ch = CHARACTER_BY_ID[g.selectedChar];
    this.header('PICK A STARTING WEAPON', ch.name + ' the ' + ch.species + ' — ' + ch.tagline);
    const ids = ch.startWeapons;
    for (let i = 0; i < ids.length; i++) {
      const w = WEAPON_BY_ID[ids[i]];
      const cw = 420, chh = 480;
      const cx = 250 + i * 480, cy = 240;
      const sel = g.selectedWeapon === w.id;
      const hover = UI.hit(cx, cy, cw, chh);
      Gfx.rr(cx, cy, cw, chh, 20, sel ? 'rgba(246,196,83,0.14)' : hover ? 'rgba(255,255,255,0.07)' : 'rgba(34,30,46,0.95)', sel ? PAL.crumb : PAL.ink, 4);
      Gfx.rr(cx + 16, cy + 16, cw - 32, 170, 14, 'rgba(0,0,0,0.25)', 'rgba(255,255,255,0.06)', 2);
      UI.weaponArt(w, cx + cw / 2, cy + 100, 130);
      Gfx.text(w.name, cx + 24, cy + 228, { size: 28, color: PAL.cream, weight: 900 });
      Gfx.text(w.cls.toUpperCase(), cx + 24, cy + 252, { size: 14, color: SET_BONUSES[w.cls].color, weight: 800 });
      Gfx.textBlock(w.desc, cx + 24, cy + 286, cw - 48, { size: 18, color: PAL.creamDim, weight: 600, lineHeight: 24 });
      Gfx.text('Damage ' + Math.round(w.dmg) + '   •   Cooldown ' + w.cd.toFixed(2) + 's', cx + 24, cy + 372, {
        size: 16, color: PAL.cream, weight: 700,
      });
      Gfx.text('Range ' + Math.round(w.range), cx + 24, cy + 396, { size: 16, color: PAL.creamDim, weight: 600 });
      const scaleNames = { melee: 'Melee', ranged: 'Ranged', elem: 'Elemental', elemental: 'Elemental', atkSpeed: 'Attack Speed', dmg: 'Damage' };
      const scaleKeys = Object.keys(w.scale || {}).map((k) => scaleNames[k]).filter(Boolean);
      const scaleText = scaleKeys.length ? scaleKeys.join(' + ') : SET_BONUSES[w.cls].name;
      Gfx.text('Scaling: ' + scaleText, cx + 24, cy + 420, { size: 13, color: SET_BONUSES[w.cls].color, weight: 700 });
      if (hover) {
        UI.tip(w.name, w.flavor);
        if (Input.mouse.pressed) { g.selectedWeapon = w.id; Audio.sfx('click'); }
      }
      if (sel) {
        Gfx.rr(cx + cw - 128, cy + 20, 108, 30, 8, PAL.crumb);
        Gfx.text('SELECTED', cx + cw - 74, cy + 42, { size: 13, color: PAL.ink2, align: 'center', weight: 900 });
      }
      if (UI.smallButton('wpick_' + w.id, cx + cw - 116, cy + chh - 52, 92, 28, sel ? 'CHOSEN' : 'CHOOSE', {
        size: 12, fill: sel ? PAL.crumb : '#3a3550', color: sel ? PAL.ink2 : PAL.cream,
      })) {
        g.selectedWeapon = w.id;
        Audio.sfx('click');
      }
    }
    this.backButton(g, 'chars', 'BACK');
    if (UI.button('begin_run', Config.W - 380, Config.H - 86, 320, 56, 'BEGIN THE SHIFT', { kind: 'primary', size: 20 })) {
      g.beginRun();
    }
  },

  /* -------------------------------- SHOP -------------------------------- */
  shop(g, dt) {
    const run = g.run;
    if (!run) return;
    const c = Gfx.ctx;
    this.backdrop(g, dt);
    this.overlay(0.5);
    const stats = Build.compute(CHARACTER_BY_ID[run.charId], run.items, run.weapons, run.levelMods, run.abilities || []);
    // Header.
    Gfx.text('THE CRUMB MARKET', 60, 86, { size: 44, color: PAL.cream, weight: 900, outline: 6, shadow: 6 });
    const recovered = run.lastWaveHeal || 0;
    Gfx.text('WAVE ' + run.wave + ' CLEARED — ' + (recovered > 0 ? '+' + recovered + ' HP RECOVERED' : 'NO RECOVERY NEEDED'), 62, 116, {
      size: 17, color: recovered > 0 ? '#9bdc8d' : PAL.creamDim, weight: 700,
    });
    UI.money(Config.W - 330, 86, Math.round(UI.countUp('shopcrumb', run.crumbs, dt, 10)), { size: 34 });
    Gfx.text('NEXT: WAVE ' + (run.wave + 1), Config.W - 70, 124, { size: 16, color: PAL.creamDim, align: 'right', weight: 700 });

    // Offers.
    const shop = run.shop;
    if (!shop) return;
    const cardW = 282, cardH = 418;
    for (let i = 0; i < shop.offers.length; i++) {
      const o = shop.offers[i];
      const ox = 40 + i * 296;
      const oy = 156;
      this.offerCard(g, o, ox, oy, cardW, cardH, i, stats);
    }

    // Shopkeeper + quote.
    const kx = 220, ky = 780;
    c.save();
    c.globalAlpha = 0.9;
    Gfx.ellipse(kx, ky + 54, 92, 18, 'rgba(0,0,0,0.4)');
    c.restore();
    const wood = { look: { shape: 'pillbug', body: '#8a8f9a', accent: '#d7dfe5' } };
    c.save();
    c.translate(kx - 46, ky - 30);
    BugArt.draw('pillbug', 52, '#8a8f9a', '#d7dfe5', 0.2, 0.9, g.menuTime * 1.4, { blink: (Math.sin(g.menuTime) > 0.95) ? 1 : 0 });
    c.restore();
    // Tiny hat.
    Gfx.icon('crown', kx + 8, ky - 92, 34, PAL.gold);
    const quotes = [
      'No refunds. No exceptions. No, not even then.',
      'Fresh from the boards. Slightly damp. Very affordable.',
      'That one? A customer returned it. It bit him.',
      'Buy two, hit things twice as hard. That is the whole pitch.',
      'I am legally a woodlouse. I cannot be sued.',
      'Crumbs in, violence out. A simple economy.',
    ];
    const q = quotes[run.wave % quotes.length];
    Gfx.textBlock('"' + q + '"', kx - 110, ky + 100, 420, { size: 18, color: PAL.creamDim, weight: 600, lineHeight: 23 });

    // Buttons.
    const rerollCost = g.rerollCost();
    if (UI.button('reroll', 60, 980, 260, 58, 'REROLL', {
      size: 20, icon: 'dice', disabled: run.crumbs < rerollCost,
      sub: rerollCost === 0 ? 'FREE' : rerollCost + ' crumbs',
      tip: ['Reroll', 'Replaces unlocked offers. The price rises each reroll this shop.'],
    })) g.rerollShop();
    if (UI.button('next_wave', Config.W - 380, 980, 320, 58, 'NEXT WAVE ›', {
      kind: 'primary', size: 22, sub: g.nextWaveLabel(),
    })) g.nextWave();
    if (UI.button('shop_stats', 340, 980, 220, 58, 'ALL STATS', { size: 18, icon: 'eye' })) g.shopStatsOpen = true;

    // Owned build panel.
    const px = 1240, py = 156, pw = 640, ph = 800;
    UI.panel(px, py, pw, ph, { header: 'YOUR BUILD' });
    // Key stats.
    const keyStats = ['maxHp', 'dmgPct', 'atkSpeed', 'crit', 'armor', 'dodge', 'speedPct', 'luck'];
    this.statGrid(g, px + 18, py + 70, pw - 36, 2, keyStats, stats);

    // Weapons list with sell/combine.
    let wy = py + 232;
    Gfx.text('WEAPONS (' + run.weapons.length + '/6)', px + 22, wy, { size: 14, color: PAL.creamDim, weight: 800 });
    wy += 12;
    for (let i = 0; i < 6; i++) {
      const wi = run.weapons[i];
      const ry = wy + i * 44;
      Gfx.rr(px + 18, ry, pw - 36, 38, 8, 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.07)', 1.5);
      if (wi) {
        const def = WEAPON_BY_ID[wi.id];
        UI.weaponArt(def, px + 38, ry + 19, 28);
        Gfx.text(def.name, px + 60, ry + 24, { size: 15, color: PAL.cream, weight: 700 });
        for (let t = 0; t < 4; t++) {
          Gfx.circle(px + 330 + t * 13, ry + 19, 4.5, t < wi.tier ? TIER_COLOR[wi.tier - 1] : 'rgba(255,255,255,0.12)', PAL.ink, 1.2);
        }
        const dup = Build.combineIndex(run.weapons, wi.id, wi.tier);
        if (dup >= 0 && wi.tier < 4) {
          if (UI.smallButton('comb_' + i, px + 392, ry + 6, 92, 26, 'MERGE', { size: 13, fill: '#5a4a7a', color: PAL.cream })) {
            g.combineWeapon(i);
          }
        }
        if (UI.smallButton('sell_' + i, px + 492, ry + 6, 66, 26, 'SELL', { size: 13, fill: '#5a3038', color: '#ffb3bd' })) {
          g.sellWeapon(i);
        }
        if (UI.hit(px + 18, ry, 360, 38)) UI.tip(def.name, def.desc + '\n' + def.flavor);
      } else {
        Gfx.text('empty', px + 36, ry + 24, { size: 14, color: 'rgba(244,236,216,0.25)', weight: 600 });
      }
    }
    // Abilities.
    const ay = wy + 6 * 44 + 14;
    this.abilityRow(g, run, px + 18, ay, pw - 36);
    // Items.
    const iy = ay + 50;
    Gfx.text('ITEMS (' + run.items.length + ')', px + 22, iy, { size: 14, color: PAL.creamDim, weight: 800 });
    const counts = {};
    for (const id of run.items) counts[id] = (counts[id] || 0) + 1;
    // Pre-compute the flow so the area can scroll instead of clipping late runs.
    const chips = [];
    let cx2 = 0, cy2 = 0;
    const innerW = pw - 36;
    for (const id of Object.keys(counts)) {
      const it = ITEM_BY_ID[id];
      if (!it) continue;
      const label = it.name + (counts[id] > 1 ? ' ×' + counts[id] : '');
      const cw = Gfx.measure(label, 13, 700) + 34;
      if (cx2 + cw > innerW) { cx2 = 0; cy2 += 28; }
      chips.push({ it, id, label, cw, x: cx2, y: cy2 });
      cx2 += cw + 5;
    }
    const areaX = px + 10, areaY = iy + 14;
    const areaW = pw - 20, areaH = py + ph - 18 - areaY;
    const contentH = chips.length ? cy2 + 24 : 0;
    const maxScroll = Math.max(0, contentH - areaH);
    if (UI.hit(areaX, areaY, areaW, areaH) && Input.mouse.wheel) {
      g.shopItemScroll = (g.shopItemScroll || 0) + Input.mouse.wheel * 0.55;
    }
    g.shopItemScroll = U.clamp(g.shopItemScroll || 0, 0, maxScroll);
    const c0 = Gfx.ctx;
    c0.save();
    c0.beginPath();
    c0.rect(areaX, areaY, areaW, areaH);
    c0.clip();
    for (const chip of chips) {
      const ccx = areaX + 8 + chip.x;
      const ccy = areaY + chip.y - g.shopItemScroll;
      if (ccy + 24 < areaY || ccy > areaY + areaH) continue;
      Gfx.rr(ccx, ccy, chip.cw, 24, 6, U.rgba(RARITY[chip.it.rarity].color, 0.12), U.rgba(RARITY[chip.it.rarity].color, 0.35), 1.2);
      Gfx.text(chip.label, ccx + 8, ccy + 17, { size: 12, color: PAL.cream, weight: 700 });
      if (ccy >= areaY && ccy + 24 <= areaY + areaH && UI.hit(ccx, ccy, chip.cw, 24)) {
        UI.tip(chip.it.name, chip.it.desc + '\n' + chip.it.flavor);
      }
    }
    c0.restore();
    if (maxScroll > 0) {
      const trackX = px + pw - 12;
      Gfx.rr(trackX, areaY, 5, areaH, 2.5, 'rgba(255,255,255,0.07)');
      const thumbH = Math.max(26, areaH * (areaH / contentH));
      const thumbY = areaY + (areaH - thumbH) * (g.shopItemScroll / maxScroll);
      Gfx.rr(trackX, thumbY, 5, thumbH, 2.5, 'rgba(246,196,83,0.55)');
      Gfx.text('scroll', px + pw - 24, areaY + areaH + 10, { size: 10, color: 'rgba(244,236,216,0.35)', align: 'right', weight: 700 });
    }

    // All-stats modal.
    if (g.shopStatsOpen) this.statsModal(g, stats);

    // Weapon-full modal.
    if (shop.modal) this.weaponModal(g, shop.modal, stats);
  },

  offerCard(g, o, x, y, w, h, index, stats) {
    const run = g.run;
    const isWeapon = o.kind === 'weapon';
    const isAbility = o.kind === 'ability';
    const entry = isWeapon ? WEAPON_BY_ID[o.id] : isAbility ? ABILITY_BY_ID[o.id] : ITEM_BY_ID[o.id];
    if (!entry) return;
    const c = Gfx.ctx;
    const rarity = !isWeapon ? RARITY[entry.rarity].color : TIER_COLOR[(o.tier || 1) - 1];
    const hover = UI.hit(x, y, w, h);
    const affordable = run.crumbs >= o.price && !o.sold;
    Gfx.rr(x, y, w, h, 16, hover ? 'rgba(48,43,62,0.98)' : 'rgba(34,30,46,0.97)', PAL.ink, 3);
    Gfx.rr(x + 10, y + 10, w - 20, 6, 3, rarity);
    if (o.sold) {
      Gfx.rr(x, y, w, h, 16, 'rgba(10,8,14,0.7)');
      const age = o.soldAt ? UI.time - o.soldAt : 9;
      const wob = age < 0.5 ? Math.max(0, 1 - age / 0.5) : 0;
      c.save();
      c.translate(x + w / 2, y + h / 2);
      c.rotate(Math.sin(UI.time * 34) * 0.11 * wob);
      c.scale(1 + wob * 0.14, 1 + wob * 0.14);
      Gfx.text('SOLD', 0, 0, { size: 34, color: PAL.creamDim, align: 'center', weight: 900, outline: 5 });
      c.restore();
      return;
    }
    c.save();
    c.globalAlpha = 0.18;
    Gfx.circle(x + w / 2, y + 112, 70, rarity);
    c.restore();
    if (o.kind === 'weapon') {
      UI.weaponArt(entry, x + w / 2, y + 108, 104);
      Gfx.text(entry.cls.toUpperCase(), x + w / 2, y + 168, { size: 12, color: rarity, align: 'center', weight: 900 });
    } else {
      Gfx.icon(entry.icon, x + w / 2, y + 108, 86, entry.color);
      Gfx.text(entry.rarity.toUpperCase() + (isAbility ? ' ABILITY' : ''), x + w / 2, y + 168, { size: 12, color: rarity, align: 'center', weight: 900 });
    }
    const nameLines = Gfx.wrap(entry.name, w - 28, 22, 900);
    Gfx.text(nameLines[0], x + w / 2, y + 206, { size: 22, color: PAL.cream, align: 'center', weight: 900 });
    if (o.kind === 'weapon') {
      for (let t = 0; t < 4; t++) {
        Gfx.circle(x + w / 2 - 22 + t * 15, y + 224, 4, t < o.tier ? TIER_COLOR[o.tier - 1] : 'rgba(255,255,255,0.12)', PAL.ink, 1);
      }
      const statText = 'DMG ' + Math.round(entry.dmg) + '  •  CD ' + entry.cd.toFixed(2) + 's';
      Gfx.text(statText, x + w / 2, y + 248, { size: 12, color: PAL.creamDim, align: 'center', weight: 700 });
    } else if (isAbility) {
      const filled = (run.abilities || []).some((id) => ABILITY_BY_ID[id] && ABILITY_BY_ID[id].rarity === entry.rarity);
      Gfx.text(filled ? 'SLOT FILLED' : 'EMPTY ' + entry.rarity.toUpperCase() + ' SLOT', x + w / 2, y + 248, {
        size: 12, color: filled ? PAL.danger : rarity, align: 'center', weight: 800,
      });
    } else {
      const max = ITEM_BY_ID[entry.id].max || 1;
      const owned = run.items.filter((i) => i === entry.id).length;
      Gfx.text(owned >= max ? 'MAX OWNED' : 'OWNED ' + owned + '/' + max, x + w / 2, y + 248, {
        size: 12, color: owned >= max ? PAL.danger : PAL.creamDim, align: 'center', weight: 800,
      });
    }
    const descLines = Gfx.wrap(entry.desc, w - 30, 15, 600);
    for (let i = 0; i < Math.min(4, descLines.length); i++) {
      Gfx.text(descLines[i], x + 15, y + 280 + i * 19, { size: 15, color: PAL.cream, weight: 600 });
    }
    // Price + buy.
    const canBuy = affordable;
    if (UI.button('buy_' + index, x + 16, y + h - 68, w - 32, 52, '', {
      disabled: !canBuy, fill: canBuy ? PAL.crumb : 'rgba(50,46,60,0.9)', fillHover: U.shade(PAL.crumb, 0.1), r: 10,
    })) g.buyOffer(index);
    Gfx.icon('crumb', x + w / 2 - 50, y + h - 41, 24, canBuy ? PAL.ink2 : '#6d6878');
    Gfx.text(String(o.price), x + w / 2 + 6, y + h - 34, { size: 24, color: canBuy ? PAL.ink2 : '#8b8496', align: 'center', weight: 900 });
    if (!canBuy) {
      Gfx.text('NEED ' + (o.price - run.crumbs), x + w / 2, y + h - 78, { size: 11, color: PAL.danger, align: 'center', weight: 800 });
    }
    // Lock.
    const lockW = 40;
    if (UI.button('lock_' + index, x + w - lockW - 8, y + 18, lockW, 30, o.locked ? 'HELD' : 'LOCK', {
      size: 11, fill: o.locked ? 'rgba(246,196,83,0.25)' : 'rgba(0,0,0,0.25)', fillHover: 'rgba(246,196,83,0.25)',
      tip: ['Lock offer', 'Locked offers stay in the shop after a reroll and into the next shop.'],
    })) g.lockOffer(index);
    if (hover) {
      let extra = entry.desc + '\n\n' + entry.flavor;
      if (isAbility) {
        extra += '\n\nOne ability per rarity slot. Abilities are rare shop offers; their damage scales with Damage% and Elemental%.';
      } else if (o.kind === 'item') {
        const max = entry.max || 1;
        const owned = run.items.filter((i) => i === entry.id).length;
        extra += '\n\nOwned ' + owned + ' / ' + max;
      } else {
        const scaleNames = { melee: 'Melee', ranged: 'Ranged', elem: 'Elemental', elemental: 'Elemental', atkSpeed: 'Attack Speed', dmg: 'Damage' };
        const scaleKeys = Object.keys(entry.scale || {}).map((k) => scaleNames[k]).filter(Boolean);
        extra += '\n\nScaling: ' + (scaleKeys.length ? scaleKeys.join(' + ') : SET_BONUSES[entry.cls].name) + '.';
        extra += '\nBase cooldown ' + entry.cd.toFixed(2) + 's. Tier ' + (o.tier || 1) + ' multiplies damage by ' + TIER_MUL[(o.tier || 1) - 1] + '.';
      }
      UI.tip(entry.name + (o.kind === 'weapon' && o.tier > 1 ? ' — Tier ' + o.tier : ''), extra);
    }
  },

  statsModal(g, stats) {
    this.overlay(0.7);
    const c = Gfx.ctx;
    const w = 1200, h = 760, x = (Config.W - w) / 2, y = (Config.H - h) / 2;
    UI.panel(x, y, w, h, { header: 'COMPLETE STAT SHEET', headerColor: 'rgba(246,196,83,0.14)' });
    const keys = STAT_DEFS.map((d) => d.key);
    for (let i = 0; i < keys.length; i++) {
      const def = STAT_DEFS[i];
      const col = i % 3;
      const row = Math.floor(i / 3);
      const cx = x + 26 + col * 388;
      const cy = y + 80 + row * 36;
      Gfx.icon(def.icon, cx + 12, cy + 14, 20, def.color);
      Gfx.text(def.name, cx + 30, cy + 20, { size: 17, color: PAL.creamDim, weight: 600 });
      let val = def.fmt(stats[def.key] || 0);
      if (def.key === 'maxHp') val = Math.round(stats.maxHp) + '';
      Gfx.text(val, cx + 352, cy + 20, { size: 18, color: PAL.cream, align: 'right', weight: 900 });
      if (UI.hit(cx, cy, 372, 30)) UI.tip(def.name, def.desc);
    }
    // How the numbers stack.
    const howY = y + 356;
    Gfx.text('HOW THE NUMBERS STACK', x + 26, howY, { size: 14, color: PAL.creamDim, weight: 800 });
    const rules = [
      'Damage = weapon base × (1 + Damage% + matching class% + set bonus). All sources add together before speed and crit.',
      'Attack Speed divides cooldown: +100% means twice as many attacks. Crit Chance is capped at 90%.',
      'Positive Armour reduces damage (cap 70%); negative Armour adds damage taken, up to +73% at the −40 floor. Dodge is rolled first.',
      'Regen is capped at 1.2 HP/s; life-steal healing is capped at 2 HP/s. Shell pips are capped at 6.',
      'Your shell layers absorb hits, but 25% of the impact chips through. When a layer breaks, MOLT bursts and leaves you SOFT for 2.5s (+25% speed, +20% damage taken).',
      'Kills fill Ecdysis. At 100% one shell layer regrows. HP recovery happens after every wave.',
    ];
    for (let i = 0; i < rules.length; i++) {
      Gfx.text('•', x + 30, howY + 30 + i * 30, { size: 16, color: PAL.crumb, weight: 900 });
      Gfx.text(rules[i], x + 52, howY + 30 + i * 30, { size: 15, color: PAL.cream, weight: 600 });
    }
    Gfx.text('These values already include your bug, items, level cards and active set bonuses.', x + 26, y + 548, {
      size: 14, color: 'rgba(244,236,216,0.42)', weight: 600,
    });
    // Set bonuses. Only show active ones; four +0% chips are noise.
    const sb = stats.setBonus;
    const activeSets = Object.keys(sb).filter((k) => sb[k] > 0);
    Gfx.text('SET BONUSES', x + 26, y + h - 76, { size: 14, color: PAL.creamDim, weight: 800 });
    if (!activeSets.length) {
      Gfx.text('None active — equip 2, 4 or 6 weapons of the same class.', x + 26, y + h - 43, {
        size: 15, color: 'rgba(244,236,216,0.5)', weight: 600,
      });
    }
    let sx = x + 26;
    for (const k of activeSets) {
      const label = k.charAt(0).toUpperCase() + k.slice(1) + ' +' + Math.round(sb[k] * 100) + '%';
      const cw = Gfx.measure(label, 15, 700) + 26;
      Gfx.rr(sx, y + h - 62, cw, 28, 7, U.rgba(SET_BONUSES[k].color, 0.12), U.rgba(SET_BONUSES[k].color, 0.4), 1.5);
      Gfx.text(label, sx + 13, y + h - 43, { size: 15, color: PAL.cream, weight: 700 });
      sx += cw + 8;
    }
    if (UI.button('stats_close', x + w - 150, y + h - 66, 120, 44, 'CLOSE', { size: 17 })) g.shopStatsOpen = false;
  },

  weaponModal(g, modal, stats) {
    this.overlay(0.72);
    const run = g.run;
    const entry = WEAPON_BY_ID[modal.weaponId];
    const w = 780, h = 620, x = (Config.W - w) / 2, y = (Config.H - h) / 2;
    UI.panel(x, y, w, h, { header: 'ALL SIX SLOTS ARE FULL' });
    Gfx.text('Buying ' + entry.name + ' (Tier ' + modal.tier + ')', x + 26, y + 92, { size: 22, color: PAL.cream, weight: 800 });
    Gfx.text('Merge it into an identical weapon, or replace something you already carry.', x + 26, y + 120, {
      size: 16, color: PAL.creamDim, weight: 600,
    });
    // Combine option.
    const dup = Build.combineIndex(run.weapons, modal.weaponId, modal.tier);
    if (dup >= 0 && modal.tier < 4) {
      const def = run.weapons[dup];
      if (UI.button('modal_combine', x + 26, y + 150, w - 52, 64, 'MERGE INTO TIER ' + (modal.tier + 1), {
        kind: 'primary', size: 20, icon: 'shell',
        sub: 'Consumes the new copy and your existing ' + WEAPON_BY_ID[def.id].name,
      })) g.resolveWeaponModal('combine');
    }
    Gfx.text('REPLACE A WEAPON', x + 26, y + 246, { size: 14, color: PAL.creamDim, weight: 800 });
    for (let i = 0; i < 6; i++) {
      const wi = run.weapons[i];
      if (!wi) continue;
      const def = WEAPON_BY_ID[wi.id];
      const ry = y + 258 + i * 46;
      Gfx.rr(x + 26, ry, w - 52, 40, 8, 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.08)', 1.5);
      UI.weaponArt(def, x + 50, ry + 20, 28);
      Gfx.text(def.name, x + 74, ry + 25, { size: 16, color: PAL.cream, weight: 700 });
      Gfx.text('Tier ' + wi.tier, x + w - 150, ry + 25, { size: 14, color: TIER_COLOR[wi.tier - 1], align: 'right', weight: 800 });
      if (UI.button('modal_replace_' + i, x + w - 130, ry + 5, 96, 30, 'REPLACE', { size: 12, fill: '#5a3038', color: '#ffb3bd' })) {
        g.resolveWeaponModal('replace', i);
      }
    }
    if (UI.button('modal_cancel', x + w / 2 - 90, y + h - 68, 180, 46, 'CANCEL', { size: 17 })) {
      run.shop.modal = null;
    }
  },

  /* ------------------------------- LEVEL UP ------------------------------- */
  levelup(g, dt) {
    const run = g.run;
    this.overlay(0.78);
    const w = 1480, h = 720, x = (Config.W - w) / 2, y = 180;
    UI.panel(x, y, w, h, { fill: 'rgba(26,23,38,0.98)' });
    Gfx.text('LEVEL ' + run.level, Config.W / 2, y + 74, {
      size: 54, color: PAL.gold, align: 'center', weight: 900, outline: 7, shadow: 6,
    });
    Gfx.text('CHOOSE AN ADAPTATION', Config.W / 2, y + 112, {
      size: 20, color: PAL.creamDim, align: 'center', weight: 700,
    });
    const choices = g.levelChoices || [];
    const cw = 326, chh = 420;
    for (let i = 0; i < choices.length; i++) {
      const u = choices[i];
      const cx = x + 34 + i * (cw + 16);
      const cy = y + 150;
      const rarity = RARITY[u.rarity].color;
      const hover = UI.hit(cx, cy, cw, chh);
      Gfx.rr(cx, cy, cw, chh, 16, hover ? 'rgba(58,52,76,0.99)' : 'rgba(38,34,52,0.98)', rarity, hover ? 4 : 3);
      Gfx.rr(cx + 14, cy + 14, cw - 28, 120, 12, U.rgba(rarity, 0.10), U.rgba(rarity, 0.25), 2);
      Gfx.icon(u.icon, cx + cw / 2, cy + 74, 68, u.color || rarity);
      Gfx.text(u.rarity.toUpperCase(), cx + cw / 2, cy + 152, { size: 12, color: rarity, align: 'center', weight: 900 });
      Gfx.text(u.name, cx + cw / 2, cy + 186, { size: 23, color: PAL.cream, align: 'center', weight: 900 });
      const lines = Gfx.wrap(u.desc, cw - 44, 18, 600);
      for (let k = 0; k < lines.length; k++) {
        Gfx.text(lines[k], cx + cw / 2, cy + 226 + k * 24, { size: 18, color: PAL.creamDim, align: 'center', weight: 600 });
      }
      if (UI.button('lv_' + i, cx + 24, cy + chh - 66, cw - 48, 48, 'TAKE IT', {
        kind: 'primary', size: 18,
      })) g.chooseUpgrade(u);
      if (hover) UI.tip(u.name, u.desc);
    }
    const cost = g.levelRerollCost();
    if (UI.button('lv_reroll', Config.W / 2 - 340, y + h - 70, 300, 50, 'REROLL OFFERS', {
      size: 17, icon: 'dice', disabled: run.crumbs < cost,
      sub: cost + ' crumbs',
    })) g.rerollLevelUp();
    Gfx.text('LEVELS WAITING: ' + Math.max(0, run.pendingLevels), Config.W / 2 + 40, y + h - 40, {
      size: 16, color: PAL.creamDim, weight: 700,
    });
  },

  /* -------------------------------- CACHE -------------------------------- */
  cache(g, dt) {
    const run = g.run;
    this.overlay(0.78);
    const w = 1200, h = 600, x = (Config.W - w) / 2, y = 220;
    UI.panel(x, y, w, h, { fill: 'rgba(26,23,38,0.98)', header: 'CACHE OPENED' });
    Gfx.text('ELITE LOOT — TAKE ONE, FREE', Config.W / 2, y + 96, {
      size: 22, color: PAL.gold, align: 'center', weight: 800,
    });
    const choices = g.cacheChoices || [];
    for (let i = 0; i < choices.length; i++) {
      const it = ITEM_BY_ID[choices[i]];
      const cw = 330, chh = 380;
      const cx = x + 58 + i * (cw + 28);
      const cy = y + 130;
      const rarity = RARITY[it.rarity].color;
      const hover = UI.hit(cx, cy, cw, chh);
      Gfx.rr(cx, cy, cw, chh, 16, hover ? 'rgba(58,52,76,0.99)' : 'rgba(38,34,52,0.98)', rarity, 3);
      Gfx.rr(cx + 14, cy + 14, cw - 28, 116, 12, U.rgba(rarity, 0.1));
      Gfx.icon(it.icon, cx + cw / 2, cy + 72, 70, it.color);
      Gfx.text(it.rarity.toUpperCase(), cx + cw / 2, cy + 150, { size: 12, color: rarity, align: 'center', weight: 900 });
      Gfx.text(it.name, cx + cw / 2, cy + 184, { size: 22, color: PAL.cream, align: 'center', weight: 900 });
      const lines = Gfx.wrap(it.desc, cw - 44, 17, 600);
      for (let k = 0; k < lines.length; k++) {
        Gfx.text(lines[k], cx + cw / 2, cy + 222 + k * 22, { size: 17, color: PAL.creamDim, align: 'center', weight: 600 });
      }
      if (UI.button('cache_' + i, cx + 22, cy + chh - 62, cw - 44, 46, 'TAKE', { kind: 'primary', size: 18 })) {
        g.takeCache(it.id);
      }
      if (hover) UI.tip(it.name, it.flavor);
    }
  },

  /* -------------------------------- PAUSE -------------------------------- */
  pause(g, dt) {
    const run = g.run;
    this.overlay(0.72);
    const w = 1420, h = 800, x = 250, y = 140;
    UI.panel(x, y, w, h, { header: 'PAUSED — ' + (CHARACTER_BY_ID[run.charId] || {}).name, headerColor: 'rgba(255,255,255,0.06)' });
    const stats = Build.compute(CHARACTER_BY_ID[run.charId], run.items, run.weapons, run.levelMods, run.abilities || []);
    Gfx.text('WAVE ' + run.wave + '  •  LEVEL ' + run.level + '  •  ' + U.time(g.runTime), x + 28, y + 90, {
      size: 18, color: PAL.creamDim, weight: 700,
    });
    const keys = STAT_DEFS.map((d) => d.key);
    this.statGrid(g, x + 24, y + 116, 640, 2, keys.slice(0, 20), stats);
    this.buildPanel(g, x + 700, y + 80, w - 730, 620);
    if (UI.button('resume', x + 24, y + h - 76, 240, 54, 'RESUME', { kind: 'primary', size: 20 })) g.resume();
    if (UI.button('pause_settings', x + 284, y + h - 76, 200, 54, 'SETTINGS', { size: 18 })) {
      g.settingsReturn = 'pause';
      g.goto('settings');
    }
    if (UI.button('abandon', x + w - 264, y + h - 76, 240, 54, 'ABANDON RUN', { kind: 'danger', size: 17 })) {
      g.confirmAbandon = true;
    }
    if (g.confirmAbandon) {
      this.overlay(0.7);
      UI.panel(Config.W / 2 - 340, Config.H / 2 - 130, 680, 260);
      Gfx.text('ABANDON THIS RUN?', Config.W / 2, Config.H / 2 - 60, {
        size: 28, color: PAL.danger, align: 'center', weight: 900,
      });
      Gfx.text('Progress in this run will be lost. Profile stats stay.', Config.W / 2, Config.H / 2 - 22, {
        size: 16, color: PAL.creamDim, align: 'center', weight: 600,
      });
      if (UI.button('abandon_yes', Config.W / 2 - 250, Config.H / 2 + 30, 220, 52, 'ABANDON', { kind: 'danger', size: 18 })) {
        g.confirmAbandon = false;
        g.abandonRun();
      }
      if (UI.button('abandon_no', Config.W / 2 + 30, Config.H / 2 + 30, 220, 52, 'KEEP PLAYING', { kind: 'primary', size: 18 })) {
        g.confirmAbandon = false;
      }
    }
  },

  /* -------------------------------- DEATH -------------------------------- */
  death(g, dt) {
    const run = g.run;
    if (!run) { this.title(g, dt); return; }
    this.overlay(0.82, 'rgba(22,6,12,0.86)');
    const c = Gfx.ctx;
    const w = 1460, h = 820, x = 230, y = 120;
    UI.panel(x, y, w, h, { fill: 'rgba(28,18,26,0.98)', stroke: '#5a2230' });
    Gfx.text('DEFEATED ON WAVE ' + run.wave, Config.W / 2, y + 90, {
      size: 56, color: PAL.danger, align: 'center', weight: 900, outline: 8, shadow: 8,
    });
    Gfx.text('KILLED BY ' + String(run.killedBy || 'THE SWARM').toUpperCase(), Config.W / 2, y + 126, {
      size: 18, color: PAL.creamDim, align: 'center', weight: 700,
    });
    this.bugPreview(CHARACTER_BY_ID[run.charId], x + 120, y + 240, 1.5, g.menuTime, false);
    Gfx.text(CHARACTER_BY_ID[run.charId].name, x + 60, y + 340, { size: 26, color: PAL.cream, weight: 900 });
    // Stat blocks.
    const blocks = [
      ['WAVE', run.wave], ['LEVEL', run.level], ['KILLS', run.stats.kills | 0],
      ['CRUMBS', U.commas(Math.round(run.stats.crumbs | 0))], ['DAMAGE', U.commas(run.stats.damage | 0)],
      ['TIME', U.time(g.runTime || 0)],
    ];
    for (let i = 0; i < blocks.length; i++) {
      const bx = x + 300 + (i % 3) * 190;
      const by = y + 190 + Math.floor(i / 3) * 84;
      Gfx.text(String(blocks[i][0]), bx, by, { size: 13, color: PAL.creamDim, weight: 800 });
      Gfx.text(String(blocks[i][1]), bx, by + 30, { size: 28, color: PAL.cream, weight: 900 });
    }
    // Damage chart.
    const chartX = x + 300, chartY = y + 386, chartW = 520;
    Gfx.text('DAMAGE BY WEAPON', chartX, chartY - 12, { size: 14, color: PAL.creamDim, weight: 800 });
    const wd = run.stats.weaponDamage || {};
    const top = Object.keys(wd).map((k) => ({ id: k, v: wd[k] })).sort((a, b) => b.v - a.v).slice(0, 5);
    const maxD = top.length ? top[0].v : 1;
    for (let i = 0; i < top.length; i++) {
      const row = top[i];
      const def = WEAPON_BY_ID[row.id];
      if (!def) continue;
      const ry = chartY + i * 40;
      Gfx.text(def.name, chartX, ry + 18, { size: 15, color: PAL.cream, weight: 700 });
      UI.bar(chartX + 190, ry + 4, chartW - 190, 20, row.v / maxD, def.color, {});
      Gfx.text(U.commas(Math.round(row.v)), chartX + chartW, ry + 18, { size: 13, color: PAL.creamDim, align: 'right', weight: 700 });
    }
    // Build.
    this.buildPanel(g, x + 850, y + 150, 580, 470, { header: 'FINAL BUILD' });
    // Buttons.
    if (UI.button('retry', x + 60, y + h - 84, 250, 56, 'RETRY', { kind: 'primary', size: 20 })) g.retryRun();
    if (UI.button('new_after_death', x + 330, y + h - 84, 250, 56, 'NEW RUN', { size: 19 })) g.goto('chars');
    if (UI.button('menu_after_death', x + 600, y + h - 84, 250, 56, 'MAIN MENU', { size: 19 })) g.toTitle();
  },

  /* ------------------------------- VICTORY ------------------------------- */
  victory(g, dt) {
    const run = g.run;
    if (!run) { this.title(g, dt); return; }
    const c = Gfx.ctx;
    this.overlay(0.8, 'rgba(8,20,14,0.82)');
    // Confetti.
    const rng = new RNG(4242);
    for (let i = 0; i < 70; i++) {
      const sx = (rng.next() * Config.W + g.menuTime * (20 + i % 30)) % Config.W;
      const sy = (rng.next() * Config.H + g.menuTime * (30 + (i % 5) * 20)) % Config.H;
      c.save();
      c.globalAlpha = 0.45;
      c.translate(sx, sy);
      c.rotate(g.menuTime * 2 + i);
      c.fillStyle = [PAL.crumb, PAL.heroLt, PAL.gold, PAL.dew, PAL.violet][i % 5];
      c.fillRect(-5, -3, 10, 6);
      c.restore();
    }
    const w = 1400, h = 840, x = 260, y = 110;
    UI.panel(x, y, w, h, { fill: 'rgba(24,30,24,0.97)', stroke: PAL.crumb, lw: 4 });
    Gfx.text('THE HOARD HOLDS', Config.W / 2, y + 100, {
      size: 74, color: PAL.gold, align: 'center', weight: 900, outline: 10, shadow: 10,
    });
    Gfx.text('THE UNDERBOARD IS SAFE. FOR NOW.', Config.W / 2, y + 140, {
      size: 20, color: PAL.creamDim, align: 'center', weight: 700,
    });
    this.bugPreview(CHARACTER_BY_ID[run.charId], x + 150, y + 300, 1.7, g.menuTime, false);
    const stats = [
      ['LEVEL', run.level], ['KILLS', run.stats.kills | 0], ['CRUMBS', Math.round(run.stats.crumbs | 0)],
      ['DAMAGE', U.commas(run.stats.damage | 0)],       ['TIME', U.time(g.runTime || 0)],
      ['DIFFICULTY', (DIFFICULTY_BY_ID[run.difficulty] || DIFFICULTIES[0]).name],
    ];
    for (let i = 0; i < stats.length; i++) {
      const bx = x + 320 + (i % 3) * 205;
      const by = y + 220 + Math.floor(i / 3) * 80;
      Gfx.text(stats[i][0], bx, by, { size: 13, color: PAL.creamDim, weight: 800 });
      Gfx.text(String(stats[i][1]), bx, by + 30, { size: 26, color: PAL.cream, weight: 900 });
    }
    // Unlocks earned.
    Gfx.text('NEWLY UNLOCKED', x + 320, y + 380, { size: 14, color: PAL.creamDim, weight: 800 });
    const unlocks = g.newUnlocks || [];
    if (!unlocks.length) {
      Gfx.text('Nothing new. The hoard remembers, though.', x + 320, y + 410, {
        size: 16, color: 'rgba(244,236,216,0.4)', weight: 600,
      });
    }
    for (let i = 0; i < Math.min(6, unlocks.length); i++) {
      const u = unlocks[i];
      Gfx.text('• ' + u, x + 320, y + 414 + i * 26, { size: 16, color: PAL.crumb, weight: 700 });
    }
    this.buildPanel(g, x + 820, y + 180, 540, 480, { header: 'WINNING BUILD' });
    if (UI.button('endless', x + 320, y + h - 90, 300, 56, 'ENTER ENDLESS', {
      kind: 'primary', size: 20, sub: 'waves keep coming. forever.',
    })) g.startEndless();
    if (UI.button('vic_new', x + 640, y + h - 90, 260, 56, 'NEW RUN', { size: 19 })) g.goto('chars');
    if (UI.button('vic_menu', x + 930, y + h - 90, 260, 56, 'MAIN MENU', { size: 19 })) g.toTitle();
  },

  /* ------------------------------ COLLECTION ------------------------------ */
  collection(g, dt) {
    this.backdrop(g, dt);
    this.overlay(0.35);
    this.header('THE CODEX', 'Everything you have met, held, or survived. Hover for details.', '');
    const tabs = [
      ['chars', 'BUGS'], ['weapons', 'WEAPONS'], ['items', 'ITEMS'], ['abilities', 'ABILITIES'], ['enemies', 'SWARM'], ['achievements', 'ACHIEVEMENTS'],
    ];
    const active = g.codexTab || 'chars';
    for (let i = 0; i < tabs.length; i++) {
      const tx = 70 + i * 220;
      if (UI.button('ct_' + tabs[i][0], tx, 140, 200, 46, tabs[i][1], {
        size: 16, fill: active === tabs[i][0] ? 'rgba(246,196,83,0.25)' : 'rgba(255,255,255,0.05)',
        fillHover: 'rgba(246,196,83,0.2)',
      })) { g.codexTab = tabs[i][0]; g.codexScroll = 0; }
    }
    const x = 70, y = 206, w = Config.W - 140, h = Config.H - 320;
    UI.panel(x, y, w, h, { fill: 'rgba(24,22,34,0.96)' });
    const c = Gfx.ctx;
    c.save();
    c.beginPath(); c.rect(x + 8, y + 8, w - 16, h - 16); c.clip();
    const scroll = g.codexScroll || 0;
    if (active === 'chars') this.codexChars(g, x, y - scroll, w);
    else if (active === 'weapons') this.codexWeapons(g, x, y - scroll, w);
    else if (active === 'items') this.codexItems(g, x, y - scroll, w);
    else if (active === 'abilities') this.codexAbilities(g, x, y - scroll, w);
    else if (active === 'enemies') this.codexEnemies(g, x, y - scroll, w);
    else this.codexAchievements(g, x, y - scroll, w);
    c.restore();
    // Scrollbar.
    const wheel = Input.mouse.wheel;
    if (UI.hit(x, y, w, h) && wheel) {
      g.codexScroll = Math.max(0, Math.min(g.codexScroll + wheel * 0.8, 2600));
    }
    Gfx.text('scroll: mouse wheel', x + w - 24, y + h - 14, { size: 12, color: 'rgba(244,236,216,0.3)', align: 'right', weight: 600 });
    this.backButton(g, 'title', 'BACK');
  },

  codexCard(x, y, w, h, unlocked, title, sub, color, drawFn) {
    Gfx.rr(x, y, w, h, 12, 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.08)', 1.5);
    if (drawFn) drawFn();
    Gfx.text(unlocked ? title : '???', x + 14, y + 26, { size: 18, color: unlocked ? PAL.cream : '#57506a', weight: 800 });
    if (sub) Gfx.text(unlocked ? sub : 'Undiscovered', x + 14, y + 48, { size: 13, color: unlocked ? PAL.creamDim : '#443d57', weight: 600 });
  },

  codexChars(g, x, y, w) {
    const cw = 410, chh = 170;
    for (let i = 0; i < CHARACTERS.length; i++) {
      const ch = CHARACTERS[i];
      const cx = x + 24 + (i % 4) * 424;
      const cy = y + 26 + Math.floor(i / 4) * 190;
      const unlocked = g.isCharUnlocked(ch);
      this.codexCard(cx, cy, cw, chh, unlocked, ch.name, ch.species);
      this.bugPreview(ch, cx + 66, cy + 96, 0.9, g.menuTime + i, !unlocked);
      if (unlocked) {
        Gfx.text(ch.bonuses.slice(0, 2).join('  •  '), cx + 132, cy + 100, { size: 13, color: PAL.mossLt, weight: 700 });
        Gfx.text('Best: wave ' + (Save.profile.charBest[ch.id] || 0), cx + 132, cy + 124, { size: 13, color: PAL.creamDim, weight: 600 });
      } else {
        Gfx.text(ACHIEVEMENT_BY_ID[ch.unlock] ? ACHIEVEMENT_BY_ID[ch.unlock].desc : 'Locked', cx + 132, cy + 100, {
          size: 13, color: PAL.danger, weight: 700,
        });
      }
      if (UI.hit(cx, cy, cw, chh) && unlocked) UI.tip(ch.name, ch.bio);
    }
  },

  codexWeapons(g, x, y, w) {
    const cw = 344, chh = 150;
    for (let i = 0; i < WEAPONS.length; i++) {
      const wp = WEAPONS[i];
      const cx = x + 24 + (i % 5) * 352;
      const cy = y + 24 + Math.floor(i / 5) * 166;
      const unlocked = Achievements.isUnlocked(wp, Save.profile);
      this.codexCard(cx, cy, cw, chh, unlocked, wp.name, wp.cls.toUpperCase(), wp.color, () => {
        if (unlocked) UI.weaponArt(wp, cx + 58, cy + 92, 70);
      });
      if (unlocked) {
        Gfx.text(wp.dmg + ' dmg  •  ' + wp.cd.toFixed(2) + 's', cx + 100, cy + 84, { size: 12, color: PAL.creamDim, weight: 700 });
        Gfx.text(wp.desc.slice(0, 34), cx + 100, cy + 104, { size: 12, color: PAL.creamDim, weight: 600 });
      }
      if (UI.hit(cx, cy, cw, chh)) {
        if (unlocked) UI.tip(wp.name, wp.desc + '\n' + wp.flavor);
        else UI.tip('Locked weapon', 'Unlock: ' + (ACHIEVEMENT_BY_ID[wp.unlock] ? ACHIEVEMENT_BY_ID[wp.unlock].desc : '???'));
      }
    }
  },

  codexItems(g, x, y, w) {
    const cw = 280, chh = 96;
    for (let i = 0; i < ITEMS.length; i++) {
      const it = ITEMS[i];
      const cx = x + 24 + (i % 6) * 288;
      const cy = y + 24 + Math.floor(i / 6) * 108;
      const unlocked = Achievements.isUnlocked(it, Save.profile);
      const rarity = RARITY[it.rarity].color;
      Gfx.rr(cx, cy, cw, chh, 10, 'rgba(255,255,255,0.04)', U.rgba(rarity, unlocked ? 0.4 : 0.12), 1.5);
      if (unlocked) Gfx.icon(it.icon, cx + 32, cy + 44, 34, it.color);
      else Gfx.icon('eye', cx + 32, cy + 44, 30, '#443d57');
      Gfx.text(unlocked ? it.name : '???', cx + 60, cy + 36, { size: 15, color: unlocked ? PAL.cream : '#57506a', weight: 800 });
      Gfx.text(unlocked ? it.desc.slice(0, 38) : 'Undiscovered', cx + 60, cy + 58, { size: 11, color: PAL.creamDim, weight: 600 });
      Gfx.text(it.rarity, cx + 60, cy + 78, { size: 10, color: unlocked ? rarity : '#443d57', weight: 800 });
      if (UI.hit(cx, cy, cw, chh)) {
        if (unlocked) UI.tip(it.name, it.desc + '\n' + it.flavor);
        else UI.tip('Locked item', 'Unlock: ' + (ACHIEVEMENT_BY_ID[it.unlock] ? ACHIEVEMENT_BY_ID[it.unlock].desc : '???'));
      }
    }
  },

  codexAbilities(g, x, y, w) {
    const cw = 560, chh = 150;
    for (let i = 0; i < ABILITIES.length; i++) {
      const ability = ABILITIES[i];
      const cx = x + 24 + (i % 3) * 590;
      const cy = y + 24 + Math.floor(i / 3) * 168;
      const color = RARITY[ability.rarity].color;
      const seen = !!(Save.profile.discovered.abilities && Save.profile.discovered.abilities[ability.id]);
      Gfx.rr(cx, cy, cw, chh, 12, U.rgba(color, 0.05), U.rgba(color, 0.35), 1.5);
      Gfx.icon(ability.icon, cx + 42, cy + 56, 46, seen ? ability.color : '#57506a');
      Gfx.text(seen ? ability.name : '???', cx + 84, cy + 34, { size: 20, color: seen ? PAL.cream : '#57506a', weight: 900 });
      Gfx.text(seen ? ability.rarity.toUpperCase() + ' ABILITY' : 'UNDISCOVERED', cx + 84, cy + 56, {
        size: 12, color: seen ? color : 'rgba(244,236,216,0.45)', weight: 800,
      });
      if (seen) {
        const lines = Gfx.wrap(ability.desc, cw - 116, 14, 600);
        for (let k = 0; k < Math.min(3, lines.length); k++) {
          Gfx.text(lines[k], cx + 84, cy + 80 + k * 18, { size: 13, color: PAL.creamDim, weight: 600 });
        }
      } else {
        Gfx.text('Found in a rare shop offer.', cx + 84, cy + 80, { size: 13, color: PAL.creamDim, weight: 600 });
        Gfx.text('One ability per rarity slot.', cx + 84, cy + 100, { size: 13, color: 'rgba(244,236,216,0.45)', weight: 600 });
      }
      if (UI.hit(cx, cy, cw, chh)) {
        if (seen) UI.tip(ability.name, ability.desc + '\n' + ability.flavor + '\n\nOne ability per rarity slot.');
        else UI.tip('Undiscovered ability', 'Rare shop offers can fill an Epic, Legendary or Mythic ability slot.');
      }
    }
  },

  codexEnemies(g, x, y, w) {
    const cw = 342, chh = 130;
    for (let i = 0; i < ENEMIES.length; i++) {
      const e = ENEMIES[i];
      const cx = x + 24 + (i % 5) * 350;
      const cy = y + 24 + Math.floor(i / 5) * 146;
      const seen = !!Save.profile.discovered.enemies[e.id];
      this.codexCard(cx, cy, cw, chh, seen, e.name, e.behavior.toUpperCase(), e.color, () => {
        const c = Gfx.ctx;
        c.save();
        c.translate(cx + 62, cy + 84);
        BugArt.draw(e.shape, 28, seen ? e.color : '#3a3448', seen ? e.accent : '#4a4360', -0.4, 0.4, 1, { blink: 0, legs: true });
        c.restore();
      });
      if (seen) {
        Gfx.text('HP ' + e.hp + '  •  DMG ' + e.dmg, cx + 112, cy + 82, { size: 12, color: PAL.creamDim, weight: 700 });
        Gfx.text(e.desc.slice(0, 40), cx + 112, cy + 102, { size: 12, color: PAL.creamDim, weight: 600 });
      }
      if (UI.hit(cx, cy, cw, chh) && seen) UI.tip(e.name, e.desc);
    }
  },

  codexAchievements(g, x, y, w) {
    const p = Save.profile;
    const cw = 580, chh = 92;
    for (let i = 0; i < ACHIEVEMENTS.length; i++) {
      const a = ACHIEVEMENTS[i];
      const cx = x + 24 + (i % 2) * 830;
      const cy = y + 24 + Math.floor(i / 2) * 104;
      const earned = !!p.achievements[a.id];
      const val = Math.min(a.goal, Achievements.value(a, p, g.run));
      Gfx.rr(cx, cy, cw, chh, 10, earned ? 'rgba(246,196,83,0.10)' : 'rgba(255,255,255,0.03)', earned ? PAL.crumbDk : 'rgba(255,255,255,0.07)', 1.5);
      Gfx.icon(earned ? 'crown' : a.icon, cx + 34, cy + 46, 30, earned ? PAL.gold : '#57506a');
      Gfx.text(a.name, cx + 64, cy + 32, { size: 17, color: earned ? PAL.cream : '#8b8496', weight: 800 });
      Gfx.text(a.desc, cx + 64, cy + 54, { size: 13, color: PAL.creamDim, weight: 600 });
      UI.bar(cx + 64, cy + 66, cw - 140, 12, a.goal > 1 ? val / a.goal : (earned ? 1 : 0), earned ? PAL.crumb : PAL.violet, {});
      Gfx.text(Math.min(val, a.goal) + '/' + a.goal, cx + cw - 18, cy + 78, { size: 12, color: PAL.creamDim, align: 'right', weight: 700 });
      if (earned) Gfx.text('DONE', cx + cw - 18, cy + 30, { size: 12, color: PAL.gold, align: 'right', weight: 900 });
    }
  },

  /* ------------------------------- SETTINGS ------------------------------- */
  settings(g, dt) {
    this.backdrop(g, dt);
    this.overlay(0.45);
    this.header('SETTINGS', 'Everything applies instantly and is saved. Hover any option for details.', '');
    const colW = 560;
    // Audio.
    let x = 80, y = 180;
    UI.panel(x, y, colW, 380, { header: 'AUDIO' });
    const s = Save.settings;
    if (this.stepper('master', x + 24, y + 82, 'Master Volume', s.master, { min: 0, max: 1, step: 0.05, fmt: (v) => Math.round(v * 100) + '%' }, (v) => { s.master = v; Audio.applyVolumes(); Save.saveSettings(); })) {}
    if (this.stepper('music', x + 24, y + 152, 'Music', s.music, { min: 0, max: 1, step: 0.05, fmt: (v) => Math.round(v * 100) + '%' }, (v) => { s.music = v; Audio.applyVolumes(); Save.saveSettings(); })) {}
    if (this.stepper('sfx', x + 24, y + 222, 'Sound Effects', s.sfx, { min: 0, max: 1, step: 0.05, fmt: (v) => Math.round(v * 100) + '%' }, (v) => { s.sfx = v; Audio.applyVolumes(); Save.saveSettings(); })) {}
    Gfx.text(Audio.started ? 'Audio running.' : 'Audio starts on your first click.', x + 24, y + 330, {
      size: 14, color: PAL.creamDim, weight: 600,
    });

    // Gameplay.
    x = 680;
    UI.panel(x, y, colW, 520, { header: 'GAMEPLAY' });
    let gy = y + 82;
    Gfx.text('Screen shake', x + 24, gy + 18, { size: 18, color: PAL.cream, weight: 700 });
    Gfx.text('Impacts, slams and explosions', x + 24, gy + 35, { size: 12, color: 'rgba(244,236,216,0.5)', weight: 600 });
    if (UI.toggle('t_shake', x + 500, gy, '', s.shake, {
      tip: ['Screen shake', 'Trauma-based camera shake for impacts, boss slams and explosions.'],
    })) { s.shake = !s.shake; Save.saveSettings(); }
    gy += 46;
    if (s.shake) {
      this.stepper('shakeint', x + 24, gy, 'Shake intensity', s.shakeIntensity, {
        min: 0.2, max: 2, step: 0.1, fmt: (v) => v.toFixed(1) + '×', sub: 'How far the camera kicks',
      }, (v) => { s.shakeIntensity = v; Save.saveSettings(); });
    } else {
      Gfx.text('Shake intensity', x + 24, gy + 18, { size: 18, color: 'rgba(244,236,216,0.35)', weight: 700 });
      Gfx.text('Camera shake is off — enable it above', x + 24, gy + 34, { size: 11, color: 'rgba(244,236,216,0.35)', weight: 600 });
    }
    gy += 70;
    Gfx.text('Damage numbers', x + 24, gy + 18, { size: 18, color: PAL.cream, weight: 700 });
    Gfx.text('Floating hit values', x + 24, gy + 35, { size: 12, color: 'rgba(244,236,216,0.5)', weight: 600 });
    if (UI.toggle('t_dmg', x + 500, gy, '', s.dmgNumbers, {
      tip: ['Damage numbers', 'Floating damage values. Crits are larger and marked.'],
    })) { s.dmgNumbers = !s.dmgNumbers; Save.saveSettings(); }
    gy += 46;
    Gfx.text('Reduce effects', x + 24, gy + 18, { size: 18, color: PAL.cream, weight: 700 });
    Gfx.text('Fewer particles and flashes', x + 24, gy + 35, { size: 12, color: 'rgba(244,236,216,0.5)', weight: 600 });
    if (UI.toggle('t_reduce', x + 500, gy, '', s.reduceFx, {
      tip: ['Reduce effects', 'Fewer particles and no soft-window tint.'],
    })) { s.reduceFx = !s.reduceFx; Save.saveSettings(); }
    gy += 46;
    Gfx.text('Manual aim', x + 24, gy + 18, { size: 18, color: PAL.cream, weight: 700 });
    Gfx.text('Aim at the mouse instead of auto-aim', x + 24, gy + 35, { size: 12, color: 'rgba(244,236,216,0.5)', weight: 600 });
    if (UI.toggle('t_manual', x + 500, gy, '', s.manualAim, {
      tip: ['Manual aim', 'Weapons aim at the mouse instead of the nearest enemy.'],
    })) { s.manualAim = !s.manualAim; Save.saveSettings(); }
    gy += 46;
    Gfx.text('DPS meter', x + 24, gy + 18, { size: 18, color: PAL.cream, weight: 700 });
    Gfx.text('Live damage readout', x + 24, gy + 35, { size: 12, color: 'rgba(244,236,216,0.5)', weight: 600 });
    if (UI.toggle('t_dps', x + 500, gy, '', s.dpsMeter, {
      tip: ['DPS meter', 'Shows damage per second during waves.'],
    })) { s.dpsMeter = !s.dpsMeter; Save.saveSettings(); }
    gy += 46;
    Gfx.text('Pause on focus loss', x + 24, gy + 18, { size: 18, color: PAL.cream, weight: 700 });
    Gfx.text('Pause when the tab loses focus', x + 24, gy + 35, { size: 12, color: 'rgba(244,236,216,0.5)', weight: 600 });
    if (UI.toggle('t_pauseblur', x + 500, gy, '', s.pauseOnBlur, {
      tip: ['Pause on focus loss', 'Automatically pause when the window loses focus.'],
    })) { s.pauseOnBlur = !s.pauseOnBlur; Save.saveSettings(); }
    gy += 58;
    Gfx.text('Game speed', x + 24, gy + 18, { size: 18, color: PAL.cream, weight: 700 });
    Gfx.text('Relaxed slows the simulation.', x + 24, gy + 34, { size: 12, color: 'rgba(244,236,216,0.5)', weight: 600 });
    const relaxed = s.gameSpeed < 1;
    if (UI.button('speed_relaxed', x + 250, gy - 2, 132, 38, 'RELAXED', {
      size: 14, fill: relaxed ? 'rgba(246,196,83,0.3)' : '#3a3550',
      tip: ['Relaxed speed', 'Runs the game at 75% speed. Content and rewards are unchanged.'],
    })) { s.gameSpeed = 0.75; Save.saveSettings(); }
    if (UI.button('speed_normal', x + 390, gy - 2, 132, 38, 'NORMAL', {
      size: 14, fill: !relaxed ? 'rgba(246,196,83,0.3)' : '#3a3550',
      tip: ['Normal speed', 'Runs the game at 100% speed, the intended pace.'],
    })) { s.gameSpeed = 1; Save.saveSettings(); }

    // Accessibility.
    x = 1280;
    UI.panel(x, y, colW, 520, { header: 'ACCESSIBILITY' });
    let ay = y + 86;
    Gfx.text('Colourblind mode', x + 24, ay + 18, { size: 18, color: PAL.cream, weight: 700 });
    Gfx.text('Extra shapes on enemy shots', x + 24, ay + 35, { size: 12, color: 'rgba(244,236,216,0.5)', weight: 600 });
    if (UI.toggle('t_cb', x + 500, ay, '', s.colorblind, {
      tip: ['Colourblind mode', 'Enemy projectiles get extra shape markers on top of colour.'],
    })) {
      s.colorblind = !s.colorblind; Save.saveSettings();
    }
    ay += 62;
    if (this.stepper('uiscale', x + 24, ay, 'UI scale', s.uiScale, {
      min: 0.8, max: 1.3, step: 0.05, fmt: (v) => Math.round(v * 100) + '%', sub: 'Size of menus and HUD',
    }, (v) => { s.uiScale = v; Save.saveSettings(); })) {}
    ay += 76;
    if (UI.button('fullscreen', x + 24, ay, 300, 50, document.fullscreenElement ? 'EXIT FULLSCREEN' : 'FULLSCREEN', { size: 17 })) {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
    }
    ay += 72;
    if (UI.button('reset_progress', x + 24, ay, 300, 50, 'RESET PROGRESS', { size: 17, kind: 'danger' })) {
      g.confirmReset = true;
    }
    Gfx.text('Resetting wipes profile, unlocks and records.\nSettings are reset too. This cannot be undone.', x + 24, ay + 84, {
      size: 13, color: PAL.creamDim, weight: 600,
    });

    // Keybinds.
    y = 730;
    UI.panel(80, y, Config.W - 160, 240, { header: 'CONTROLS' });
    const actions = [['up', 'Up'], ['down', 'Down'], ['left', 'Left'], ['right', 'Right'], ['dash', 'Dash'], ['pause', 'Pause']];
    for (let i = 0; i < actions.length; i++) {
      const ax = 110 + (i % 3) * 600;
      const ay2 = y + 82 + Math.floor(i / 3) * 66;
      Gfx.text(actions[i][1], ax, ay2, { size: 18, color: PAL.cream, weight: 700 });
      const bindings = Save.settings.keys[actions[i][0]] || [];
      const label = Input.captureAction === actions[i][0] ? 'PRESS A KEY…' : bindings.map((k) => Input.keyName(k)).join(' / ');
      if (UI.button('bind_' + actions[i][0], ax + 160, ay2 - 24, 240, 46, label, {
        size: 16, fill: Input.captureAction === actions[i][0] ? 'rgba(246,196,83,0.25)' : '#3a3550',
      })) {
        Input.startCapture(actions[i][0], () => {});
      }
    }
    Gfx.text('Click a bind to change its main key. Backup keys stay bound.', 110, y + 198, {
      size: 13, color: PAL.creamDim, weight: 600,
    });
    Gfx.text('Gamepad: left stick / d-pad to move, A confirm, B back, Start pause, RB dash.', 110, y + 220, {
      size: 13, color: 'rgba(244,236,216,0.46)', weight: 600,
    });

    // Reset confirm.
    if (g.confirmReset) {
      this.overlay(0.75);
      UI.panel(Config.W / 2 - 350, Config.H / 2 - 140, 700, 280);
      Gfx.text('RESET ALL PROGRESS?', Config.W / 2, Config.H / 2 - 70, {
        size: 30, color: PAL.danger, align: 'center', weight: 900,
      });
      Gfx.text('Profile, unlocks, achievements and records will be erased.', Config.W / 2, Config.H / 2 - 30, {
        size: 16, color: PAL.creamDim, align: 'center', weight: 600,
      });
      if (UI.button('reset_yes', Config.W / 2 - 260, Config.H / 2 + 26, 230, 52, 'ERASE IT', { kind: 'danger', size: 18 })) {
        Save.resetProgress();
        g.confirmReset = false;
        g.selectedChar = CHARACTERS[0].id;
        g.selectedWeapon = CHARACTERS[0].startWeapons[0];
        g.difficulty = 'normal';
        Audio.sfx('deny');
      }
      if (UI.button('reset_no', Config.W / 2 + 30, Config.H / 2 + 26, 230, 52, 'KEEP IT', { kind: 'primary', size: 18 })) g.confirmReset = false;
    }

    if (UI.button('set_back', 60, Config.H - 86, 210, 56, 'BACK', { icon: 'arrow', size: 20 })) {
      g.goto(g.settingsReturn || 'title');
    }
  },

  stepper(id, x, y, label, value, opts, onChange) {
    opts = opts || {};
    const min = opts.min === undefined ? 0 : opts.min;
    const max = opts.max === undefined ? 1 : opts.max;
    const step = opts.step || 0.1;
    Gfx.text(label, x, y + 18, { size: 18, color: opts.disabled ? 'rgba(244,236,216,0.35)' : PAL.cream, weight: 700 });
    if (opts.sub) Gfx.text(opts.sub, x, y + 34, { size: 12, color: 'rgba(244,236,216,0.5)', weight: 600 });
    const tx = x + 330;
    Gfx.rr(tx, y - 2, 120, 38, 8, 'rgba(0,0,0,0.28)', PAL.ink, 2);
    Gfx.text(opts.fmt ? opts.fmt(value) : String(value), tx + 60, y + 18, {
      size: 17, color: PAL.crumb, align: 'center', weight: 900,
    });
    let changed = false;
    if (opts.disabled) return false;
    if (UI.button(id + '_dec', tx - 56, y - 2, 44, 38, '−', { size: 20, r: 8 })) {
      onChange(U.clamp(+(value - step).toFixed(2), min, max)); changed = true;
    }
    if (UI.button(id + '_inc', tx + 132, y - 2, 44, 38, '+', { size: 20, r: 8 })) {
      onChange(U.clamp(+(value + step).toFixed(2), min, max)); changed = true;
    }
    return changed;
  },

  /* -------------------------------- STATS -------------------------------- */
  stats(g, dt) {
    this.backdrop(g, dt);
    this.overlay(0.4);
    this.header('RECORDS', 'The underboard keeps score, even when you do not.', '');
    const p = Save.profile;
    const cards = [
      ['RUNS', p.runs], ['WINS', p.wins], ['BEST WAVE', p.bestWave], ['KILLS', U.commas(p.kills)],
      ['ELITES', U.commas(p.eliteKills)], ['BOSSES', U.commas(p.bossKills)], ['CRUMBS', U.commas(p.crumbs)],
      ['SHELLS BROKEN', U.commas(p.moltBreaks)], ['TIME', U.time(p.playTime)],
    ];
    for (let i = 0; i < cards.length; i++) {
      const cx = 80 + (i % 3) * 600;
      const cy = 180 + Math.floor(i / 3) * 130;
      UI.panel(cx, cy, 570, 110, { fill: 'rgba(28,25,40,0.92)' });
      Gfx.text(String(cards[i][0]), cx + 24, cy + 34, { size: 14, color: PAL.creamDim, weight: 800 });
      Gfx.text(String(cards[i][1]), cx + 24, cy + 82, { size: 36, color: PAL.cream, weight: 900 });
    }
    // Per-character best.
    const by = 580;
    UI.panel(80, by, 1080, 380, { header: 'PER-BUG RECORDS' });
    for (let i = 0; i < CHARACTERS.length; i++) {
      const ch = CHARACTERS[i];
      const cx = 110 + (i % 4) * 258;
      const cy = by + 76 + Math.floor(i / 4) * 94;
      Gfx.text(ch.name, cx, cy, { size: 16, color: g.isCharUnlocked(ch) ? PAL.cream : '#57506a', weight: 800 });
      const best = p.charBest[ch.id] || 0;
      const wins = p.charWins[ch.id] ? Object.keys(p.charWins[ch.id]).reduce((n, k) => n + p.charWins[ch.id][k], 0) : 0;
      Gfx.text('Wave ' + best + '  •  ' + wins + ' win' + (wins === 1 ? '' : 's'), cx, cy + 24, {
        size: 13, color: PAL.creamDim, weight: 600,
      });
    }
    // Favourite weapon.
    const fav = Object.keys(p.favWeapon || {}).sort((a, b) => p.favWeapon[b] - p.favWeapon[a])[0];
    UI.panel(1200, 580, 640, 380, { header: 'FAVOURITE WEAPON' });
    if (fav && WEAPON_BY_ID[fav]) {
      const wp = WEAPON_BY_ID[fav];
      UI.weaponArt(wp, 1520, 700, 120);
      Gfx.text(wp.name, 1520, 790, { size: 26, color: PAL.cream, align: 'center', weight: 900 });
      Gfx.text(U.commas(Math.round(p.favWeapon[fav])) + ' damage dealt', 1520, 820, {
        size: 16, color: PAL.creamDim, align: 'center', weight: 600,
      });
    } else {
      Gfx.text('No favourite yet.', 1520, 740, { size: 20, color: PAL.creamDim, align: 'center', weight: 600 });
    }
    Gfx.text('Achievements: ' + Object.keys(p.achievements).length + '/' + ACHIEVEMENTS.length, 1200, 1000, {
      size: 18, color: PAL.crumb, weight: 800,
    });
    if (UI.button('stats_codex', 1200, 1020, 260, 44, 'OPEN CODEX', { size: 16 })) g.goto('collection');
    this.backButton(g, 'title', 'BACK');
  },

  /* -------------------------------- CREDITS -------------------------------- */
  credits(g, dt) {
    this.backdrop(g, dt);
    this.overlay(0.55);
    const lines = CREDITS_LINES;
    let y = 180 - (((g.menuTime * 26) % (lines.length * 34 + 400)));
    for (let i = 0; i < lines.length; i++) {
      const ly = y + i * 34;
      if (ly < 120 || ly > Config.H - 120) continue;
      const big = i === 0;
      Gfx.text(lines[i], Config.W / 2, ly, {
        size: big ? 52 : (i === 4 || i === 8 ? 30 : 20),
        color: big ? PAL.gold : (i === 4 || i === 8 ? PAL.cream : PAL.creamDim),
        align: 'center', weight: big ? 900 : 600, outline: big ? 8 : 0,
      });
    }
    this.bugPreview(CHARACTER_BY_ID.clank, Config.W / 2, Config.H - 210, 1.1, g.menuTime, false);
    this.backButton(g, 'title', 'BACK');
  },
};
