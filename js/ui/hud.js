/* CARAPACE — in-wave HUD.
   Drawn in screen space on top of the world. The shell/ecdysis readout makes
   the Molt twist legible without looking away from the fight. */
'use strict';

const HUD = {
  hpDisp: 1,
  hpLag: 1,
  crumbDisp: 0,
  heartTimer: 0,
  bannerScale: 0,
  bannerKey: '',
  lastWave: 0,

  reset(w) {
    const p = w.player;
    this.hpDisp = p.hp / p.maxHp;
    this.hpLag = this.hpDisp;
    this.crumbDisp = w.run.crumbs || 0;
    this.heartTimer = 0;
    this.bannerScale = 0;
    this.bannerKey = '';
    this.lastWave = w.wave;
  },

  draw(g, w, dt) {
    const c = Gfx.ctx;
    UI.frame();
    const p = w.player;
    const run = w.run;
    const hpPct = U.clamp(p.hp / p.maxHp, 0, 1);

    this.hpDisp = U.damp(this.hpDisp, hpPct, 17, dt);
    if (this.hpLag > this.hpDisp) this.hpLag = U.damp(this.hpLag, this.hpDisp, 2.4, dt);
    else this.hpLag = this.hpDisp;

    // ---- Top-left: wave + modifier ----
    Gfx.text('WAVE ' + w.wave, 40, 56, { size: 30, color: PAL.cream, weight: 900, outline: 4 });
    if (w.waveMod) {
      Gfx.text(w.waveMod.name.toUpperCase(), 40, 84, { size: 16, color: w.waveMod.color, weight: 800 });
    } else {
      Gfx.text('THE UNDERBOARD', 40, 84, { size: 15, color: 'rgba(244,236,216,0.4)', weight: 700 });
    }

    // ---- Top-right: crumbs + bank ----
    const crumbTarget = run.crumbs || 0;
    this.crumbDisp = UI.countUp('hud_crumb', crumbTarget, dt, 8);
    const cw = Gfx.measure(U.commas(this.crumbDisp), 32, 900);
    Gfx.icon('crumb', Config.W - 46 - cw, 52, 30, PAL.crumb);
    Gfx.text(U.commas(this.crumbDisp), Config.W - 40, 62, {
      size: 32, color: PAL.crumb, align: 'right', weight: 900, outline: 4,
    });
    if (run.bank > 0) {
      Gfx.text('BANKED ' + U.commas(run.bank) + ' ×2', Config.W - 40, 88, {
        size: 15, color: PAL.dew, align: 'right', weight: 800,
      });
    }
    Gfx.text('KILLS ' + w.localStats.kills, Config.W - 40, 112, {
      size: 15, color: 'rgba(244,236,216,0.45)', align: 'right', weight: 700,
    });

    // ---- Top-center: timer ----
    const remain = Math.max(0, w.waveDuration - w.waveTime);
    const bossAlive = !!w.boss;
    const urgent = remain <= 5 && !bossAlive;
    const timeText = bossAlive && w.waveTime >= w.waveDuration ? 'BOSS' : U.time(Math.ceil(remain));
    const pulse = urgent ? 1 + Math.sin(w.time * 12) * 0.06 : 1;
    c.save();
    c.translate(Config.W / 2, 76);
    c.scale(pulse, pulse);
    Gfx.text(timeText, 0, 0, {
      size: bossAlive ? 38 : 52, color: urgent ? PAL.danger : PAL.cream,
      align: 'center', baseline: 'middle', weight: 900, outline: 6, shadow: 6,
    });
    c.restore();
    Gfx.text(bossAlive ? 'KILL THE BOSS' : 'SURVIVE', Config.W / 2, 108, {
      size: 14, color: bossAlive ? PAL.danger : 'rgba(244,236,216,0.4)',
      align: 'center', weight: 800,
    });

    // ---- Boss bar ----
    if (w.boss && w.boss.alive) {
      const b = w.boss;
      const bw = 820, bx = (Config.W - bw) / 2, by = 156;
      Gfx.text(b.data.name.toUpperCase(), Config.W / 2, by - 4, {
        size: 20, color: PAL.danger, align: 'center', weight: 900, outline: 3,
      });
      UI.bar(bx, by + 4, bw, 22, b.hp / b.maxHp, PAL.danger, { bg: 'rgba(10,8,14,0.8)' });
      // Phase notches.
      for (const f of [0.33, 0.66]) {
        Gfx.rect(bx + bw * f - 1, by + 6, 2, 18, 'rgba(0,0,0,0.5)');
      }
      for (let i = 0; i < 3; i++) {
        Gfx.circle(bx + 10 + i * 16, by + 15, 5, i <= b.bossPhase ? PAL.crumb : 'rgba(255,255,255,0.15)', PAL.ink, 2);
      }
    }

    // ---- Bottom-left: HP / XP / shell ----
    const bx = 40, by = Config.H - 118, bw = 500;
    // Molt pips.
    let pipX = bx;
    Gfx.text('SHELL', bx, by - 14, { size: 13, color: 'rgba(244,236,216,0.5)', weight: 800 });
    if (p.shells.length === 0) {
      Gfx.text('BARE', bx + 60, by - 14, { size: 14, color: PAL.danger, weight: 900 });
    } else {
      // Numeric readout stays truthful even when items push pips beyond the
      // handful of pips that fit on the bar.
      Gfx.text(p.shells.length + '×' + p.pips, bx + 110, by - 14, { size: 13, color: PAL.cream, align: 'right', weight: 800 });
      pipX += 120;
      for (let layer = 0; layer < Math.min(p.shells.length, 4); layer++) {
        for (let i = 0; i < Math.min(p.pips, 5); i++) {
          const on = i < p.shells[layer];
          Gfx.rr(pipX, by - 22, 14, 9, 4, on ? PAL.heroLt : 'rgba(255,255,255,0.12)', PAL.ink, 2);
          pipX += 17;
        }
        pipX += 6;
      }
    }
    if (p.soft > 0) {
      Gfx.text('SOFT ' + p.soft.toFixed(1), bx + bw, by - 14, {
        size: 15, color: PAL.danger, align: 'right', weight: 900,
      });
    }
    UI.bar(bx, by, bw, 30, this.hpDisp, hpPct > 0.55 ? '#7fce6a' : hpPct > 0.28 ? PAL.crumb : PAL.danger, {
      lag: this.hpLag,
      text: Math.ceil(p.hp) + ' / ' + Math.round(p.maxHp),
      textSize: 17,
    });
    // XP bar.
    const xpNeed = w.xpToNext();
    const xpPct = U.clamp(run.xp / xpNeed, 0, 1);
    UI.bar(bx, by + 38, bw - 64, 14, xpPct, PAL.violet, {});
    Gfx.text('LV ' + run.level, bx + bw - 52, by + 51, { size: 20, color: PAL.violet, weight: 900 });
    Gfx.text(Math.floor(run.xp) + ' / ' + xpNeed, bx + 4, by + 64, { size: 12, color: 'rgba(244,236,216,0.4)', weight: 700 });
    // Ecdysis.
    const ecd = U.clamp((w.ecdysis || 0) / 100, 0, 1);
    Gfx.text('ECDYSIS', bx + 150, by + 64, { size: 12, color: 'rgba(244,236,216,0.4)', weight: 700 });
    UI.bar(bx + 212, by + 56, 160, 11, ecd, PAL.heroLt, {});

    // ---- Dash cooldown ----
    const dashX = bx + bw + 46, dashY = by + 4;
    const cd = p.dashCdMax > 0 ? 1 - U.clamp(p.dashCd / p.dashCdMax, 0, 1) : 1;
    Gfx.circle(dashX, dashY + 14, 24, 'rgba(10,8,16,0.7)', PAL.ink, 3);
    Gfx.icon('boot', dashX, dashY + 14, 24, cd >= 1 ? PAL.cream : 'rgba(244,236,216,0.35)');
    if (cd < 1) {
      c.save();
      c.beginPath();
      c.moveTo(dashX, dashY + 14);
      c.arc(dashX, dashY + 14, 26, -Math.PI / 2, -Math.PI / 2 + U.TAU * cd);
      c.closePath();
      c.globalAlpha = 0.25;
      c.fillStyle = PAL.crumb;
      c.fill();
      c.restore();
    }
    Gfx.text('SPACE', dashX, dashY + 50, { size: 11, color: 'rgba(244,236,216,0.35)', align: 'center', weight: 700 });

    // ---- Relic abilities: slot icons and live cooldowns ----
    if (w.abilities && w.abilities.length) {
      let abX = dashX + 66;
      const abY = dashY + 14;
      for (let i = 0; i < ABILITY_RARITY_ORDER.length; i++) {
        const rarity = ABILITY_RARITY_ORDER[i];
        const ability = w.abilities.find((a) => a.rarity === rarity);
        if (!ability) continue;
        const color = RARITY[rarity].color;
        const cast = w.abilityRuntime.find((a) => a.def === ability);
        const casting = !!(cast && cast.flash > 0);
        const frac = cast ? U.clamp(1 - cast.timer / Math.max(0.5, ability.cooldown || 1), 0, 1) : 1;
        Gfx.circle(abX, abY, 23, 'rgba(10,8,16,0.72)', U.rgba(color, 0.7), 2.5);
        // Owned relics always keep their rarity colour; the cooldown arc and
        // countdown communicate readiness without making the icon look disabled.
        Gfx.icon(ability.icon, abX, abY, 22, ability.color);
        if (cast && !casting) {
          c.save();
          c.beginPath();
          c.moveTo(abX, abY);
          c.arc(abX, abY, 24, -Math.PI / 2, -Math.PI / 2 + U.TAU * frac);
          c.closePath();
          c.globalAlpha = 0.28;
          c.fillStyle = color;
          c.fill();
          c.restore();
          Gfx.text(Math.ceil(cast.timer), abX, abY + 39, { size: 11, color: color, align: 'center', weight: 900 });
        } else if (casting) {
          Gfx.text('CAST', abX, abY + 39, { size: 10, color: color, align: 'center', weight: 900 });
        } else {
          Gfx.text(rarity.charAt(0).toUpperCase(), abX, abY + 39, { size: 11, color, align: 'center', weight: 900 });
        }
        if (UI.hit(abX - 26, abY - 26, 52, 52)) UI.tip(ability.name, ability.desc + '\n' + ability.flavor);
        abX += 58;
      }
    }

    // ---- Optional DPS ----
    if (Save.settings.dpsMeter && w.waveTime > 0.5) {
      const dps = Math.round(w.damageThisWave / w.waveTime);
      Gfx.text('DPS ' + U.commas(dps), Config.W - 40, Config.H - 40, {
        size: 18, color: PAL.creamDim, align: 'right', weight: 800,
      });
    }

    // ---- Low HP heartbeat ----
    if (hpPct < 0.3 && !p.dead) {
      this.heartTimer -= dt;
      if (this.heartTimer <= 0) {
        this.heartTimer = 0.9;
        Audio.sfx('heartbeat', { vol: 0.7 });
      }
    }

    // ---- Offscreen markers ----
    this.offscreen(w);

    // ---- Banner ----
    this.banner(w, dt);

    // ---- Tutorial toast ----
    if (w.toast) {
      const t = w.toast;
      const a = U.clamp(t.time / 0.4, 0, 1);
      const appear = 1 - U.clamp((t.max - t.time) / 0.25, 0, 1);
      c.save();
      c.globalAlpha = a;
      const wBox = 780, hBox = 88;
      const bx2 = (Config.W - wBox) / 2, by2 = Config.H - 230 + (1 - U.easeOutCubic(appear)) * 20;
      Gfx.rr(bx2, by2, wBox, hBox, 16, 'rgba(24,21,34,0.94)', PAL.crumbDk, 3);
      Gfx.text(t.text, Config.W / 2, by2 + 36, {
        size: 25, color: PAL.crumb, align: 'center', weight: 900,
      });
      Gfx.text(t.sub || '', Config.W / 2, by2 + 65, {
        size: 17, color: PAL.cream, align: 'center', weight: 600,
      });
      if (UI.smallButton('skip_hints', bx2 + wBox - 128, by2 + 29, 108, 30, 'SKIP HINTS', {
        size: 12, fill: '#3a3550', color: PAL.creamDim,
      })) {
        w.tutorialEnabled = false;
        w.toast = null;
        Save.profile.tutorialSeen = true;
        Save.saveProfile();
      }
      c.restore();
    }

    // Manual aim crosshair.
    if (Save.settings.manualAim) {
      const mx = Gfx.mouseX, my = Gfx.mouseY;
      c.save();
      c.globalAlpha = 0.8;
      c.strokeStyle = PAL.cream;
      c.lineWidth = 2;
      c.beginPath(); c.arc(mx, my, 13, 0, U.TAU); c.stroke();
      c.beginPath(); c.moveTo(mx - 19, my); c.lineTo(mx - 8, my); c.moveTo(mx + 8, my); c.lineTo(mx + 19, my);
      c.moveTo(mx, my - 19); c.lineTo(mx, my - 8); c.moveTo(mx, my + 8); c.lineTo(mx, my + 19);
      c.stroke();
      c.restore();
    }
    UI.unframe();
  },

  offscreen(w) {
    const c = Gfx.ctx;
    const margin = 54;
    let count = 0;
    for (const e of w.pools.enemy.items) {
      if (!e.alive || count > 9) continue;
      if (!e.elite && !e.boss && e.behavior !== 'shooter') continue;
      const p = Gfx.worldToScreen(e.x, e.y);
      const outside = p.x < 20 || p.x > Config.W - 20 || p.y < 20 || p.y > Config.H - 20;
      if (!outside) continue;
      count++;
      const cx = U.clamp(p.x, margin, Config.W - margin);
      const cy = U.clamp(p.y, margin + 120, Config.H - margin);
      const ang = Math.atan2(p.y - Config.H / 2, p.x - Config.W / 2);
      const col = e.boss ? PAL.danger : e.elite ? PAL.violet : '#ffad5a';
      c.save();
      c.translate(cx, cy);
      c.rotate(ang);
      c.globalAlpha = 0.85;
      c.beginPath(); c.moveTo(16, 0); c.lineTo(-8, -10); c.lineTo(-3, 0); c.lineTo(-8, 10); c.closePath();
      c.fillStyle = col; c.fill();
      c.strokeStyle = PAL.ink; c.lineWidth = 2.5; c.stroke();
      c.restore();
      if (e.boss) {
        Gfx.circle(cx, cy, 7, PAL.danger, PAL.ink, 2);
      }
    }
  },

  banner(w, dt) {
    if (!w.banner) return;
    const b = w.banner;
    b.time -= dt;
    if (b.time <= 0) { w.banner = null; return; }
    const c = Gfx.ctx;
    const elapsed = b.max - b.time;
    const slam = U.easeOutCubic(U.clamp(elapsed / 0.28, 0, 1));
    const fade = U.clamp(b.time / 0.35, 0, 1);
    const scale = U.lerp(1.8, 1, slam);
    c.save();
    c.globalAlpha = fade;
    c.translate(Config.W / 2, Config.H / 2 - 90);
    c.scale(scale, scale);
    c.rotate(Math.sin(elapsed * 20) * 0.006 * (1 - slam));
    Gfx.text(b.text, 0, 0, {
      size: 76, color: b.color || PAL.cream, align: 'center', baseline: 'middle',
      weight: 900, outline: 10, shadow: 10,
    });
    if (b.sub) {
      Gfx.text(b.sub, 0, 58, {
        size: 22, color: PAL.cream, align: 'center', baseline: 'middle', weight: 800, outline: 4,
      });
    }
    c.restore();
  },
};
