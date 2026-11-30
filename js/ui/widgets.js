/* CARAPACE — immediate-mode UI toolkit.
   Buttons register for keyboard/gamepad focus as they are drawn, animate on
   hover/press, and return whether they were activated this frame. */
'use strict';

const UI = {
  k: 1,
  time: 0,
  mx: 0, my: 0,
  ids: [],
  prevIds: [],
  navIndex: 0,
  hoverId: null,
  activateId: null,
  pendActivate: null,
  tipData: null,
  anim: {},
  lastMouse: { x: 0, y: 0 },
  mouseMoved: false,

  begin(dt) {
    this.time += dt;
    this.k = Save.settings.uiScale || 1;
    this.mx = (Gfx.mouseX - Config.W / 2) / this.k + Config.W / 2;
    this.my = (Gfx.mouseY - Config.H / 2) / this.k + Config.H / 2;
    this.ids.length = 0;
    this.hoverId = null;
    this.tipData = null;
    this.activateId = this.pendActivate;
    this.pendActivate = null;

    const dx = this.mx - this.lastMouse.x, dy = this.my - this.lastMouse.y;
    this.mouseMoved = dx * dx + dy * dy > 16;
    this.lastMouse.x = this.mx;
    this.lastMouse.y = this.my;

    const n = this.prevIds.length;
    if (n) {
      let move = 0;
      if (Input.navPressed('down') || Input.navPressed('right')) move = 1;
      if (Input.navPressed('up') || Input.navPressed('left')) move = -1;
      if (move) {
        this.navIndex = (this.navIndex + move + n) % n;
        Audio.sfx('hover', { vol: 0.4 });
      }
      if (Input.pressed('confirm')) {
        this.pendActivate = this.prevIds[U.clamp(this.navIndex, 0, n - 1)];
        this.activateId = this.pendActivate;
      }
    }
  },

  end() {
    if (this.tipData) { this.frame(); this.drawTip(); this.unframe(); }
    this.prevIds.length = 0;
    for (let i = 0; i < this.ids.length; i++) this.prevIds.push(this.ids[i]);
    if (this.prevIds.length) this.navIndex = U.clamp(this.navIndex, 0, this.prevIds.length - 1);
  },

  resetNav() {
    this.navIndex = 0;
    this.prevIds.length = 0;
    this.pendActivate = null;
    this.activateId = null;
  },

  frame() {
    const c = Gfx.ctx;
    c.save();
    c.translate(Config.W / 2, Config.H / 2);
    c.scale(this.k, this.k);
    c.translate(-Config.W / 2, -Config.H / 2);
  },

  unframe() {
    Gfx.ctx.restore();
  },

  hit(x, y, w, h) {
    return this.mx >= x && this.mx <= x + w && this.my >= y && this.my <= y + h;
  },

  panel(x, y, w, h, opts) {
    opts = opts || {};
    const c = Gfx.ctx;
    c.save();
    c.globalAlpha = 0.28;
    Gfx.rr(x + 5, y + 8, w, h, opts.r || 18, '#05040a');
    c.restore();
    Gfx.rr(x, y, w, h, opts.r || 18, opts.fill || 'rgba(30,27,42,0.94)', opts.stroke === false ? null : (opts.stroke || PAL.ink), opts.lw || 4);
    if (opts.header) {
      Gfx.rr(x + 10, y + 10, w - 20, 46, 12, opts.headerColor || 'rgba(255,255,255,0.06)');
      Gfx.text(opts.header, x + 28, y + 42, { size: 24, color: opts.headerText || PAL.cream });
    }
  },

  button(id, x, y, w, h, label, opts) {
    opts = opts || {};
    const enabled = !opts.disabled;
    const hover = enabled && this.hit(x, y, w, h);
    const idx = this.ids.length;
    this.ids.push(id);
    let a = this.anim[id];
    if (!a) { a = this.anim[id] = { h: 0, p: 0 }; }
    a.h = U.damp(a.h, hover ? 1 : 0, 16, 1 / 60);
    a.p = U.damp(a.p, 0, 14, 1 / 60);
    if (hover) {
      this.navIndex = idx;
      if (this.hoverId !== id) Audio.sfx('hover', { vol: 0.5 });
      this.hoverId = id;
    }
    const clicked = enabled && ((hover && Input.mouse.pressed) || this.activateId === id);
    if (clicked && a) { a.p = 1; Audio.sfx('click', { vol: 0.6 }); }
    const focus = this.prevIds.length > 0 && this.navIndex === idx;

    const c = Gfx.ctx;
    const s = 1 + a.h * 0.022 - a.p * 0.035;
    const cx = x + w / 2, cy = y + h / 2;
    c.save();
    c.translate(cx, cy);
    c.scale(s, s);
    c.translate(-cx, -cy);

    const fill = opts.fill || (opts.kind === 'primary' ? PAL.crumb : opts.kind === 'danger' ? '#7a2735' : '#3a3550');
    const fillHover = opts.fillHover || (opts.kind === 'primary' ? U.shade(PAL.crumb, 0.12) : opts.kind === 'danger' ? '#9c3243' : '#4a4566');
    const col = enabled ? (opts.color || (opts.kind === 'primary' ? PAL.ink2 : PAL.cream)) : '#6d6878';
    c.globalAlpha = 0.32;
    Gfx.rr(x + 3, y + 6, w, h, opts.r || 14, '#05040a');
    c.globalAlpha = 1;
    Gfx.rr(x, y, w, h, opts.r || 14, enabled ? (hover ? fillHover : fill) : 'rgba(40,37,52,0.8)', PAL.ink, 3);
    if (hover && enabled) {
      c.globalAlpha = 0.18;
      Gfx.rr(x + 3, y + 3, w - 6, h * 0.45, 10, '#ffffff');
      c.globalAlpha = 1;
    }
    if (focus) {
      c.strokeStyle = PAL.white;
      c.lineWidth = 2;
      c.setLineDash([5, 5]);
      Gfx.rr(x - 5, y - 5, w + 10, h + 10, opts.r || 14, null, PAL.white, 2);
      c.setLineDash([]);
    }
    let textX = x + w / 2;
    if (opts.icon) {
      const tw = Gfx.measure(label, opts.size || 24, 800);
      const total = tw + (opts.size || 24) + 14;
      const sx = x + (w - total) / 2;
      // Centre the text on its half of the icon+label group, not just its left edge.
      textX = sx + opts.size + 14 + tw / 2;
      Gfx.icon(opts.icon, sx + opts.size / 2, cy, opts.size, enabled ? (opts.iconColor || col) : '#6d6878');
    }
    Gfx.text(label, textX, cy + (opts.sub ? -6 : 0), {
      size: opts.size || 24, color: col, align: 'center', baseline: 'middle', weight: 800,
    });
    if (opts.sub) {
      Gfx.text(opts.sub, x + w / 2, cy + 18, { size: 15, color: enabled ? U.rgba('#f4ecd8', 0.6) : '#5b5668', align: 'center', baseline: 'middle', weight: 600 });
    }
    c.restore();
    if (hover && opts.tip) this.tip(opts.tip[0], opts.tip[1]);
    return clicked;
  },

  smallButton(id, x, y, w, h, label, opts) {
    opts = Object.assign({ size: 18, r: 10 }, opts || {});
    return this.button(id, x, y, w, h, label, opts);
  },

  bar(x, y, w, h, pct, color, opts) {
    opts = opts || {};
    const c = Gfx.ctx;
    pct = U.clamp(pct, 0, 1);
    Gfx.rr(x, y, w, h, h / 2, opts.bg || 'rgba(10,8,16,0.75)', PAL.ink, opts.lw || 2.5);
    if (pct > 0) {
      c.save();
      Gfx.roundRectPath(x + 2, y + 2, Math.max(2, (w - 4) * pct), h - 4, (h - 4) / 2);
      c.clip();
      c.fillStyle = color;
      c.fillRect(x, y, w * pct, h);
      c.globalAlpha = 0.25;
      c.fillStyle = '#ffffff';
      c.fillRect(x, y, w * pct, h * 0.42);
      c.restore();
    }
    if (opts.lag !== undefined) {
      const lag = U.clamp(opts.lag, 0, 1);
      if (lag > pct) {
        c.save();
        c.globalAlpha = 0.55;
        Gfx.rr(x + 2 + (w - 4) * pct, y + 3, Math.max(0, (w - 4) * (lag - pct)), h - 6, (h - 6) / 2, '#ff5a6e');
        c.restore();
      }
    }
    if (opts.text) {
      Gfx.text(opts.text, x + w / 2, y + h / 2 + 1, { size: opts.textSize || 16, color: PAL.cream, align: 'center', baseline: 'middle', weight: 800 });
    }
  },

  chip(x, y, label, opts) {
    opts = opts || {};
    const w = opts.w || (Gfx.measure(label, opts.size || 18, 700) + 24);
    Gfx.rr(x, y, w, opts.h || 30, 8, opts.fill || 'rgba(255,255,255,0.07)', opts.stroke || 'rgba(255,255,255,0.12)', 2);
    if (opts.icon) Gfx.icon(opts.icon, x + 15, y + (opts.h || 30) / 2, 18, opts.color || PAL.creamDim);
    Gfx.text(label, x + (opts.icon ? 30 : 12), y + (opts.h || 30) / 2 + 1, {
      size: opts.size || 18, color: opts.color || PAL.cream, baseline: 'middle', weight: 700,
    });
    return w;
  },

  money(x, y, amount, opts) {
    opts = opts || {};
    const size = opts.size || 26;
    Gfx.icon('crumb', x + size * 0.5, y - size * 0.45, size, PAL.crumb);
    Gfx.text(U.commas(amount), x + size + 6, y, {
      size, color: opts.color || PAL.crumb, weight: 900,
    });
  },

  toggle(id, x, y, label, on, opts) {
    opts = opts || {};
    const w = opts.w || 46, h = 26;
    const clicked = this.button(id, x, y, w, h, '', { r: h / 2, fill: on ? PAL.crumb : '#3a3550', fillHover: on ? U.shade(PAL.crumb, 0.1) : '#4a4566', nav: true, ...opts });
    const c = Gfx.ctx;
    Gfx.circle(x + (on ? w - h / 2 : h / 2), y + h / 2, h / 2 - 4, on ? PAL.ink2 : PAL.cream, PAL.ink, 2);
    if (label) {
      Gfx.text(label, x - 12, y + h / 2 + 1, { size: opts.size || 20, color: PAL.cream, align: 'right', baseline: 'middle', weight: 700 });
    }
    if (opts.sub) {
      Gfx.text(opts.sub, x - 12, y + h / 2 + 19, { size: 11, color: 'rgba(244,236,216,0.46)', align: 'right', weight: 600 });
    }
    if (this.hit(x - 300, y, 300 + w, h) && opts.tip) this.tip(opts.tip[0], opts.tip[1]);
    return clicked;
  },

  slider(id, x, y, w, label, value, opts) {
    opts = opts || {};
    const min = opts.min === undefined ? 0 : opts.min;
    const max = opts.max === undefined ? 1 : opts.max;
    const h = 26;
    const hover = this.hit(x - 10, y - 10, w + 20, h + 30);
    let v = value;
    if (hover && Input.mouse.down) {
      v = min + U.clamp((this.mx - x) / w, 0, 1) * (max - min);
    }
    Gfx.text(label, x, y - 8, { size: 18, color: PAL.creamDim, weight: 700 });
    const pct = (v - min) / (max - min);
    Gfx.rr(x, y + 14, w, 10, 5, 'rgba(10,8,16,0.8)', PAL.ink, 2);
    Gfx.rr(x, y + 14, Math.max(6, w * pct), 10, 5, opts.color || PAL.crumb);
    Gfx.circle(x + w * pct, y + 19, 10, hover ? PAL.white : PAL.cream, PAL.ink, 3);
    Gfx.text(opts.fmt ? opts.fmt(v) : Math.round(pct * 100) + '%', x + w, y - 8, {
      size: 17, color: PAL.cream, align: 'right', weight: 800,
    });
    return v;
  },

  tip(title, body) {
    this.tipData = { title, body };
  },

  drawTip() {
    const t = this.tipData;
    const c = Gfx.ctx;
    const w = 330;
    const bodyLines = Gfx.wrap(t.body || '', w - 32, 17, 600);
    const h = 46 + bodyLines.length * 22;
    let x = this.mx + 22, y = this.my + 18;
    if (x + w > Config.W - 20) x = this.mx - w - 22;
    if (y + h > Config.H - 20) y = this.my - h - 18;
    if (x < 20) x = 20;
    if (y < 20) y = 20;
    c.save();
    c.globalAlpha = 0.4;
    Gfx.rr(x + 4, y + 6, w, h, 12, '#000');
    c.globalAlpha = 1;
    Gfx.rr(x, y, w, h, 12, 'rgba(22,20,32,0.97)', PAL.ink, 3);
    Gfx.text(t.title, x + 16, y + 28, { size: 20, color: PAL.crumb, weight: 900 });
    for (let i = 0; i < bodyLines.length; i++) {
      Gfx.text(bodyLines[i], x + 16, y + 52 + i * 22, { size: 17, color: PAL.cream, weight: 600 });
    }
    c.restore();
  },

  // Simple vector weapon art driven by the `art` field in weapons data.
  weaponArt(w, x, y, s, color) {
    const c = Gfx.ctx;
    const col = color || w.color || PAL.cream;
    c.save();
    c.translate(x, y);
    c.scale(s / 64, s / 64);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    const ink = PAL.ink;
    const stroke = (lw) => { c.strokeStyle = ink; c.lineWidth = lw || 3.5; c.stroke(); };
    switch (w.art) {
      case 'spike':
        c.beginPath(); c.moveTo(-22, 10); c.lineTo(22, -18); c.lineTo(10, 2); c.lineTo(20, 8); c.closePath();
        c.fillStyle = col; c.fill(); stroke();
        c.beginPath(); c.moveTo(-22, 10); c.lineTo(-12, 2); c.strokeStyle = ink; c.lineWidth = 3; c.stroke();
        break;
      case 'blade':
        c.beginPath(); c.moveTo(-24, 14);
        c.quadraticCurveTo(2, -26, 24, -14);
        c.quadraticCurveTo(0, 2, -24, 14);
        c.closePath(); c.fillStyle = col; c.fill(); stroke();
        c.beginPath(); c.moveTo(-20, 12); c.quadraticCurveTo(0, -4, 20, -12); c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2; c.stroke();
        break;
      case 'saw':
        c.beginPath();
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * U.TAU;
          const rr = i % 2 ? 20 : 15;
          c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        c.closePath(); c.fillStyle = col; c.fill(); stroke();
        c.beginPath(); c.arc(0, 0, 6, 0, U.TAU); c.fillStyle = ink; c.fill();
        break;
      case 'hammer':
        c.fillStyle = '#8a6a4a'; c.fillRect(-4, -2, 8, 26); stroke(2.5);
        c.beginPath(); c.roundRect ? c.roundRect(-18, -22, 36, 22, 5) : c.rect(-18, -22, 36, 22);
        c.fillStyle = col; c.fill(); stroke();
        break;
      case 'whip':
        c.beginPath(); c.moveTo(-24, 16); c.bezierCurveTo(0, -24, 12, 18, 26, -14);
        c.strokeStyle = col; c.lineWidth = 7; c.stroke();
        c.strokeStyle = ink; c.lineWidth = 2; c.stroke();
        break;
      case 'needle':
        c.beginPath(); c.moveTo(-26, 14); c.lineTo(22, -16); c.strokeStyle = col; c.lineWidth = 5; c.stroke();
        c.beginPath(); c.moveTo(-26, 14); c.lineTo(22, -16); c.strokeStyle = ink; c.lineWidth = 1.6; c.stroke();
        c.beginPath(); c.arc(22, -16, 4, 0, U.TAU); c.fillStyle = ink; c.fill();
        break;
      case 'gun':
        c.fillStyle = col; c.fillRect(-20, -8, 34, 14); stroke(2.5);
        c.fillStyle = '#5c4630'; c.fillRect(-16, 6, 10, 16); stroke(2);
        c.fillStyle = ink; c.fillRect(8, -5, 14, 6);
        break;
      case 'rifle':
        c.fillStyle = col; c.fillRect(-26, -5, 50, 9); stroke(2.5);
        c.fillStyle = '#5c4630'; c.fillRect(-10, 4, 8, 12); stroke(2);
        c.fillStyle = ink; c.fillRect(16, -4, 12, 4);
        break;
      case 'sling':
        c.beginPath(); c.moveTo(-14, 18); c.lineTo(0, -2); c.lineTo(14, 18);
        c.strokeStyle = col; c.lineWidth = 6; c.stroke(); stroke(2);
        c.beginPath(); c.moveTo(0, -2); c.lineTo(6, -18); c.strokeStyle = '#8a6a4a'; c.lineWidth = 3; c.stroke();
        break;
      case 'boomerang':
        c.beginPath(); c.moveTo(-20, 14); c.quadraticCurveTo(0, -22, 20, 14);
        c.quadraticCurveTo(0, 4, -20, 14); c.closePath(); c.fillStyle = col; c.fill(); stroke();
        break;
      case 'shotgun':
        c.fillStyle = '#5c4630'; c.fillRect(-18, 2, 16, 18); stroke(2);
        c.fillStyle = col; c.fillRect(-14, -8, 32, 8); c.fillRect(-14, 1, 32, 6); stroke(2);
        break;
      case 'harpoon':
        c.beginPath(); c.moveTo(-24, 10); c.lineTo(22, -14); c.strokeStyle = col; c.lineWidth = 5; c.stroke();
        c.beginPath(); c.moveTo(22, -14); c.lineTo(12, -8); c.moveTo(22, -14); c.lineTo(14, -20);
        c.strokeStyle = ink; c.lineWidth = 3; c.stroke();
        break;
      case 'mortar':
        c.save(); c.rotate(-0.5);
        c.fillStyle = col; c.fillRect(-8, -24, 18, 34); stroke(3);
        c.fillStyle = ink; c.beginPath(); c.ellipse(1, -24, 9, 5, 0, 0, U.TAU); c.fill();
        c.restore();
        c.fillStyle = '#5c4630'; c.fillRect(-18, 8, 30, 8); stroke(2);
        break;
      case 'vial':
        c.beginPath(); c.moveTo(-4, -18); c.lineTo(4, -18); c.lineTo(4, -6);
        c.quadraticCurveTo(16, 18, 0, 20); c.quadraticCurveTo(-16, 18, -4, -6); c.closePath();
        c.fillStyle = col; c.fill(); stroke();
        c.beginPath(); c.moveTo(-4, -20); c.lineTo(4, -20); c.strokeStyle = '#8a6a4a'; c.lineWidth = 5; c.stroke();
        break;
      case 'orb':
        c.beginPath(); c.arc(0, 0, 18, 0, U.TAU); c.fillStyle = col; c.fill(); stroke();
        c.beginPath(); c.ellipse(-5, -6, 6, 4, -0.6, 0, U.TAU); c.fillStyle = 'rgba(255,255,255,0.6)'; c.fill();
        break;
      case 'ember':
        c.beginPath(); c.moveTo(0, -22); c.bezierCurveTo(16, -2, 12, 12, 4, 16);
        c.bezierCurveTo(12, 18, 2, 24, -4, 20); c.bezierCurveTo(-16, 12, -12, -6, 0, -22);
        c.closePath(); c.fillStyle = col; c.fill(); stroke();
        break;
      case 'bolt':
        c.beginPath(); c.moveTo(4, -24); c.lineTo(-14, 2); c.lineTo(-2, 2); c.lineTo(-6, 24);
        c.lineTo(16, -4); c.lineTo(2, -4); c.closePath(); c.fillStyle = col; c.fill(); stroke();
        break;
      case 'cloud':
        for (const p of [[-12, 4, 11], [0, -4, 14], [12, 2, 10], [0, 10, 11]]) {
          c.beginPath(); c.arc(p[0], p[1], p[2], 0, U.TAU); c.fillStyle = col; c.fill();
        }
        c.strokeStyle = ink; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 2, 16, 0, U.TAU); c.stroke();
        break;
      case 'bomb':
        c.beginPath(); c.arc(0, 6, 16, 0, U.TAU); c.fillStyle = col; c.fill(); stroke();
        c.beginPath(); c.moveTo(4, -8); c.quadraticCurveTo(14, -18, 10, -24);
        c.strokeStyle = '#c9a56b'; c.lineWidth = 3; c.stroke();
        c.beginPath(); c.arc(10, -24, 4, 0, U.TAU); c.fillStyle = PAL.crumb; c.fill();
        break;
      case 'turret':
        c.beginPath(); c.arc(0, 6, 14, 0, U.TAU); c.fillStyle = col; c.fill(); stroke();
        c.beginPath(); c.arc(0, -8, 9, 0, U.TAU); c.fillStyle = col; c.fill(); stroke();
        c.fillStyle = ink; c.fillRect(-2, -10, 22, 5);
        break;
      case 'web':
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * U.TAU;
          c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 22, Math.sin(a) * 22);
          c.strokeStyle = col; c.lineWidth = 2; c.stroke();
        }
        for (let r = 8; r <= 20; r += 6) {
          c.beginPath(); c.arc(0, 0, r, 0, U.TAU); c.strokeStyle = col; c.lineWidth = 1.6; c.stroke();
        }
        break;
      case 'orbit':
        c.beginPath(); c.arc(0, 0, 20, 0, U.TAU); c.strokeStyle = col; c.lineWidth = 3; c.setLineDash([6, 6]); c.stroke(); c.setLineDash([]);
        c.save(); c.rotate(0.6);
        Gfx.rr(-6, -22, 12, 18, 6, col, ink, 2.5);
        c.restore();
        break;
      case 'lantern':
        c.fillStyle = col; c.fillRect(-10, -12, 20, 28); stroke(2.5);
        c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(-6, -8, 12, 18);
        c.beginPath(); c.arc(0, -16, 8, Math.PI, 0); c.strokeStyle = ink; c.lineWidth = 3; c.stroke();
        break;
      case 'nurse':
        Gfx.icon('heart', 0, 0, 42, col);
        break;
      case 'mine':
        c.beginPath(); c.arc(0, 0, 18, 0, U.TAU); c.fillStyle = col; c.fill(); stroke();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * U.TAU;
          c.beginPath(); c.moveTo(Math.cos(a) * 16, Math.sin(a) * 16); c.lineTo(Math.cos(a) * 24, Math.sin(a) * 24);
          c.strokeStyle = ink; c.lineWidth = 3; c.stroke();
        }
        break;
      default:
        Gfx.icon(w.icon || 'thorn', 0, 0, 44, col);
    }
    c.restore();
  },

  // Smooth count-up value persisted by id.
  countUp(id, target, dt, speed) {
    let a = this.anim['n_' + id];
    if (a === undefined) a = target;
    a = U.damp(a, target, speed || 9, dt);
    if (Math.abs(a - target) < 0.5) a = target;
    this.anim['n_' + id] = a;
    return a;
  },

  heading(text, x, y, size, color) {
    Gfx.text(text, x, y, { size: size || 44, color: color || PAL.cream, weight: 900, outline: 5, shadow: 5 });
  },
};
