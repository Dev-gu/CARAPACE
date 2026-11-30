/* CARAPACE — rendering core.
   Fixed 1920x1080 logical space, letterboxed into any window, DPR aware.
   All art is canvas paths: thick ink outlines, flat fills, soft shadows,
   a gloss highlight. Primitives here are reused by world and UI. */
'use strict';

const Gfx = {
  canvas: null,
  ctx: null,
  dpr: 1,
  scale: 1,
  ox: 0,
  oy: 0,
  cssW: 0,
  cssH: 0,
  time: 0,
  mouseX: 0,
  mouseY: 0,
  cam: { x: 0, y: 0, tx: 0, ty: 0, shakeX: 0, shakeY: 0 },
  trauma: 0,
  maxTrauma: 0,
  caches: {},
  fontStack: '"Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif',
  frameMs: 0,

  init(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => this.resize());
  },

  resize() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(240, window.innerHeight);
    this.cssW = w; this.cssH = h; this.dpr = dpr;
    const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (this.canvas.width !== bw || this.canvas.height !== bh) {
      this.canvas.width = bw;
      this.canvas.height = bh;
    }
    this.scale = Math.min(w / Config.W, h / Config.H);
    this.ox = (w - Config.W * this.scale) / 2;
    this.oy = (h - Config.H * this.scale) / 2;
  },

  begin(dt) {
    const ctx = this.ctx;
    this.time += dt;
    // Background outside the letterbox.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0e0c14';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    // Logical space transform.
    const s = this.scale * this.dpr;
    ctx.setTransform(s, 0, 0, s, this.ox * this.dpr, this.oy * this.dpr);
    ctx.imageSmoothingEnabled = true;

    // Mouse in logical units.
    const s2 = this.scale || 1;
    this.mouseX = (Input.mouse.x - this.ox) / s2;
    this.mouseY = (Input.mouse.y - this.oy) / s2;
  },

  // Clip to the play area (used for world rendering).
  clipWorld() {
    this.ctx.save();
    this.ctx.beginPath();
    this.ctx.rect(0, 0, Config.W, Config.H);
    this.ctx.clip();
  },

  /* ---------------------------- shapes ---------------------------- */
  rect(x, y, w, h, color) {
    const c = this.ctx;
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  },

  roundRectPath(x, y, w, h, r) {
    const c = this.ctx;
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  },

  rr(x, y, w, h, r, fill, stroke, lw) {
    const c = this.ctx;
    this.roundRectPath(x, y, w, h, r);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 3; c.stroke(); }
  },

  circle(x, y, r, fill, stroke, lw) {
    const c = this.ctx;
    c.beginPath();
    c.arc(x, y, Math.max(0.1, r), 0, U.TAU);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 3; c.stroke(); }
  },

  ellipse(x, y, rx, ry, fill, rot) {
    const c = this.ctx;
    c.beginPath();
    c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, U.TAU);
    if (fill) { c.fillStyle = fill; c.fill(); }
  },

  poly(points, fill, stroke, lw, closed) {
    const c = this.ctx;
    if (!points || points.length < 2) return;
    c.beginPath();
    c.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) c.lineTo(points[i][0], points[i][1]);
    if (closed !== false) c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 3; c.stroke(); }
  },

  line(x1, y1, x2, y2, color, width, cap) {
    const c = this.ctx;
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.strokeStyle = color;
    c.lineWidth = width || 3;
    c.lineCap = cap || 'round';
    c.stroke();
  },

  star(x, y, spikes, outer, inner, fill, stroke, lw, rot) {
    const pts = [];
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (rot || 0) - Math.PI / 2 + (i / (spikes * 2)) * U.TAU;
      pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
    }
    this.poly(pts, fill, stroke, lw, true);
  },

  // The signature "sticker" body: shadow, fill, heavy outline, glossy cap.
  sticker(x, y, r, fill, opts) {
    const c = this.ctx;
    opts = opts || {};
    c.save();
    c.globalAlpha = opts.shadowAlpha === undefined ? 0.28 : opts.shadowAlpha;
    this.ellipse(x, y + r * 0.82, r * 0.95, r * 0.38, '#0b0a10');
    c.restore();
    this.circle(x, y, r, fill, opts.stroke === false ? null : PAL.ink, opts.lw || 4);
    if (opts.gloss !== false) {
      c.save();
      c.globalAlpha = 0.38;
      c.beginPath();
      c.ellipse(x - r * 0.28, y - r * 0.34, r * 0.42, r * 0.25, -0.55, 0, U.TAU);
      c.fillStyle = '#ffffff';
      c.fill();
      c.restore();
    }
  },

  // Eyes with pupils that look where the entity is heading. Cheap, huge charm.
  eyes(x, y, spread, size, lookX, lookY, blink, angry) {
    const c = this.ctx;
    for (let i = -1; i <= 1; i += 2) {
      const ex = x + i * spread;
      const ey = y;
      if (blink > 0.85) {
        this.line(ex - size, ey, ex + size, ey, PAL.ink, Math.max(2, size * 0.5));
      } else {
        this.circle(ex, ey, size, '#fffaf0', PAL.ink, Math.max(2, size * 0.35));
        const px = ex + U.clamp(lookX, -1, 1) * size * 0.38;
        const py = ey + U.clamp(lookY, -1, 1) * size * 0.38;
        this.circle(px, py, size * 0.42, PAL.ink);
        // Catchlight keeps eyes alive.
        this.circle(px + size * 0.12, py - size * 0.14, size * 0.12, '#ffffff');
      }
      if (angry) {
        this.line(ex - size * 1.1, ey - size * 1.5, ex + size * 1.1, ey - size * 0.9, PAL.ink, Math.max(2, size * 0.36));
      }
    }
  },

  /* ---------------------------- text ---------------------------- */
  setFont(size, weight, family) {
    const c = this.ctx;
    c.font = (weight || 800) + ' ' + Math.round(size) + 'px ' + (family || this.fontStack);
  },

  text(str, x, y, opts) {
    const c = this.ctx;
    opts = opts || {};
    c.save();
    this.setFont(opts.size || 28, opts.weight, opts.family);
    c.textAlign = opts.align || 'left';
    c.textBaseline = opts.baseline || 'alphabetic';
    if (opts.alpha !== undefined) c.globalAlpha = opts.alpha;
    if (opts.shadow) {
      c.fillStyle = 'rgba(8,6,12,' + (opts.shadow * 0.55) + ')';
      c.fillText(String(str), x + 2, y + (opts.shadow || 3));
    }
    if (opts.outline) {
      c.strokeStyle = opts.outlineColor || PAL.ink;
      c.lineWidth = opts.outline || 3;
      c.lineJoin = 'round';
      c.miterLimit = 2;
      c.strokeText(String(str), x, y);
    }
    c.fillStyle = opts.color || PAL.cream;
    c.fillText(String(str), x, y);
    c.restore();
  },

  measure(str, size, weight) {
    this.setFont(size || 28, weight);
    return this.ctx.measureText(String(str)).width;
  },

  wrap(str, maxWidth, size, weight) {
    this.setFont(size, weight);
    const words = String(str).split(' ');
    const lines = [];
    let line = '';
    for (let i = 0; i < words.length; i++) {
      const test = line ? line + ' ' + words[i] : words[i];
      if (this.ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = words[i];
      } else line = test;
    }
    if (line) lines.push(line);
    return lines;
  },

  textBlock(str, x, y, maxWidth, opts) {
    opts = opts || {};
    const lines = this.wrap(str, maxWidth, opts.size || 22, opts.weight);
    const lh = opts.lineHeight || (opts.size || 22) * 1.3;
    for (let i = 0; i < lines.length; i++) {
      this.text(lines[i], x, y + i * lh, opts);
    }
    return lines.length * lh;
  },

  /* ---------------------------- camera ---------------------------- */
  addTrauma(v) {
    if (!Save.settings.shake) return;
    this.trauma = Math.min(1, this.trauma + v * Save.settings.shakeIntensity);
  },

  updateShake(dt) {
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    const s = this.trauma * this.trauma;
    if (s <= 0.0001) { this.cam.shakeX = 0; this.cam.shakeY = 0; return; }
    const t = this.time;
    // Smooth pseudo-noise instead of per-frame random jitter.
    this.cam.shakeX = (Math.sin(t * 71.3) + Math.sin(t * 37.7) * 0.6) * s * 22;
    this.cam.shakeY = (Math.cos(t * 63.1) + Math.sin(t * 29.3) * 0.6) * s * 18;
  },

  camApply() {
    const c = this.ctx;
    c.save();
    c.translate(
      Math.round(Config.W / 2 - this.cam.x + this.cam.shakeX),
      Math.round(Config.H / 2 - this.cam.y + this.cam.shakeY)
    );
  },

  camReset() {
    this.ctx.restore();
  },

  worldToScreen(wx, wy) {
    return {
      x: wx - this.cam.x + Config.W / 2 + this.cam.shakeX,
      y: wy - this.cam.y + Config.H / 2 + this.cam.shakeY,
    };
  },

  screenToWorld(sx, sy) {
    return { x: sx + this.cam.x - Config.W / 2, y: sy + this.cam.y - Config.H / 2 };
  },

  isVisible(x, y, pad) {
    pad = pad || 80;
    return Math.abs(x - this.cam.x) < Config.W / 2 + pad && Math.abs(y - this.cam.y) < Config.H / 2 + pad;
  },

  /* ---------------------------- caches ---------------------------- */
  cache(key, w, h, drawFn) {
    let c = this.caches[key];
    if (c && c.width === w && c.height === h) return c;
    c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    const g = c.getContext('2d');
    drawFn(g, c.width, c.height);
    this.caches[key] = c;
    return c;
  },

  /* ---------------------------- icons ----------------------------
     Icons are drawn at 32x32 around the origin and scaled by `s`.
     They are used by items, stats and shop cards. */
  icon(name, x, y, s, color, accent) {
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.scale(s / 32, s / 32);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    const ink = PAL.ink;
    const lw = 3;
    const col = color || PAL.cream;
    const acc = accent || U.shade(col, -0.28);
    const stroke = (w) => { c.strokeStyle = ink; c.lineWidth = w || lw; c.stroke(); };
    const fill = (cl) => { c.fillStyle = cl || col; c.fill(); };
    const P = () => c.beginPath();

    switch (name) {
      case 'heart':
        P(); c.moveTo(0, 11); c.bezierCurveTo(-16, -1, -9, -13, 0, -5);
        c.bezierCurveTo(9, -13, 16, -1, 0, 11); c.closePath(); fill(); stroke();
        break;
      case 'thorn':
        P(); c.moveTo(-3, 13); c.quadraticCurveTo(-8, 0, 2, -13);
        c.quadraticCurveTo(6, 0, 3, 13); c.closePath(); fill(); stroke();
        P(); c.moveTo(-2, 4); c.lineTo(-9, -2); c.lineTo(-1, 0); c.closePath(); fill(acc); c.fill(); stroke(2);
        break;
      case 'wing':
        P(); c.moveTo(-2, 4); c.bezierCurveTo(-18, -10, -8, -16, 2, -4);
        c.bezierCurveTo(14, -16, 18, -6, 2, 4); c.closePath(); fill(); stroke();
        c.beginPath(); c.moveTo(-1, 2); c.lineTo(-9, -8); c.moveTo(1, 1); c.lineTo(9, -8);
        c.strokeStyle = ink; c.lineWidth = 2; c.stroke();
        break;
      case 'drop':
        P(); c.moveTo(0, -14); c.bezierCurveTo(9, -4, 11, 4, 0, 12);
        c.bezierCurveTo(-11, 4, -9, -4, 0, -14); c.closePath(); fill(); stroke();
        break;
      case 'eye':
        P(); c.ellipse(0, 0, 14, 8, 0, 0, U.TAU); fill(); stroke();
        c.beginPath(); c.arc(0, 0, 5, 0, U.TAU); fill(ink);
        c.beginPath(); c.arc(2, -2, 1.8, 0, U.TAU); fill('#fff');
        break;
      case 'gear':
        P();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * U.TAU;
          const r = i % 2 ? 9 : 14;
          c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        c.closePath(); fill(); stroke();
        c.beginPath(); c.arc(0, 0, 4, 0, U.TAU); fill(ink);
        break;
      case 'star':
        Gfx.star(0, 0, 5, 14, 6, col, ink, lw, 0);
        break;
      case 'ant':
        c.beginPath(); c.arc(-9, 2, 5, 0, U.TAU); fill(acc); c.fill();
        c.beginPath(); c.arc(-1, 0, 6.5, 0, U.TAU); fill(); c.fill();
        c.beginPath(); c.arc(9, -2, 7.5, 0, U.TAU); fill(); c.fill();
        c.strokeStyle = ink; c.lineWidth = 2.2;
        for (const e of [[-12, -5], [-4, -7], [6, -9]]) {
          c.beginPath(); c.moveTo(e[0], e[1]); c.lineTo(e[0] - 4, e[1] - 7); c.stroke();
          c.beginPath(); c.moveTo(e[0] + 2, e[1]); c.lineTo(e[0] + 7, e[1] - 5); c.stroke();
        }
        break;
      case 'bolt':
        P(); c.moveTo(2, -14); c.lineTo(-9, 2); c.lineTo(-1, 2);
        c.lineTo(-3, 14); c.lineTo(9, -3); c.lineTo(1, -3); c.closePath(); fill(); stroke();
        break;
      case 'shield':
        P(); c.moveTo(0, -14); c.lineTo(12, -8); c.lineTo(11, 4);
        c.quadraticCurveTo(6, 12, 0, 14); c.quadraticCurveTo(-6, 12, -11, 4);
        c.lineTo(-12, -8); c.closePath(); fill(); stroke();
        break;
      case 'shell':
        P(); c.arc(0, 4, 13, Math.PI, 0); c.closePath(); fill(); stroke();
        c.beginPath(); c.moveTo(0, 4); c.lineTo(0, -9); c.strokeStyle = ink; c.lineWidth = 2.5; c.stroke();
        c.beginPath(); c.arc(0, 4, 7, Math.PI, 0); c.stroke();
        break;
      case 'crumb':
        P(); c.moveTo(-10, 6); c.quadraticCurveTo(-13, -8, -2, -9);
        c.quadraticCurveTo(11, -10, 10, 2); c.quadraticCurveTo(9, 11, -10, 6);
        c.closePath(); fill(PAL.crumb); stroke();
        c.beginPath(); c.arc(-2, -2, 2.4, 0, U.TAU); fill(PAL.crumbDk);
        break;
      case 'leaf':
        P(); c.moveTo(-12, 10); c.bezierCurveTo(-14, -8, 2, -14, 13, -11);
        c.bezierCurveTo(12, 2, 2, 12, -12, 10); c.closePath(); fill(); stroke();
        c.beginPath(); c.moveTo(-10, 8); c.lineTo(8, -6); c.strokeStyle = acc; c.lineWidth = 2.4; c.stroke();
        break;
      case 'needle':
        c.beginPath(); c.moveTo(-13, 11); c.lineTo(11, -11); c.strokeStyle = col; c.lineWidth = 4; c.stroke();
        c.beginPath(); c.moveTo(-13, 11); c.lineTo(11, -11); c.strokeStyle = ink; c.lineWidth = 1.4; c.stroke();
        c.beginPath(); c.arc(11, -11, 3.4, 0, U.TAU); c.strokeStyle = ink; c.lineWidth = 2.4; c.stroke();
        break;
      case 'bomb':
        c.beginPath(); c.arc(0, 3, 10, 0, U.TAU); fill(); stroke();
        c.beginPath(); c.moveTo(4, -6); c.quadraticCurveTo(12, -12, 9, -15);
        c.strokeStyle = acc; c.lineWidth = 2.6; c.stroke();
        c.beginPath(); c.arc(9, -15, 2.4, 0, U.TAU); fill(PAL.crumb);
        break;
      case 'clock':
        c.beginPath(); c.arc(0, 0, 12, 0, U.TAU); fill(); stroke();
        c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -7); c.moveTo(0, 0); c.lineTo(6, 3);
        c.strokeStyle = ink; c.lineWidth = 2.6; c.stroke();
        break;
      case 'skull':
        P(); c.arc(0, -2, 10, Math.PI * 0.95, Math.PI * 0.05, false); c.closePath(); fill(); stroke();
        c.fillStyle = ink;
        c.beginPath(); c.arc(-4, -2, 2.8, 0, U.TAU); c.fill();
        c.beginPath(); c.arc(4, -2, 2.8, 0, U.TAU); c.fill();
        c.fillRect(-5, 7, 10, 4);
        break;
      case 'sun':
        c.beginPath(); c.arc(0, 0, 8, 0, U.TAU); fill(); stroke();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * U.TAU;
          c.beginPath(); c.moveTo(Math.cos(a) * 11, Math.sin(a) * 11);
          c.lineTo(Math.cos(a) * 15, Math.sin(a) * 15); c.strokeStyle = ink; c.lineWidth = 2.4; c.stroke();
        }
        break;
      case 'moon':
        P(); c.arc(0, 0, 13, 0, U.TAU); fill(); c.fill();
        c.globalCompositeOperation = 'destination-out';
        c.beginPath(); c.arc(6, -5, 11, 0, U.TAU); c.fill();
        c.globalCompositeOperation = 'source-over';
        break;
      case 'web':
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * U.TAU;
          c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 14, Math.sin(a) * 14);
          c.strokeStyle = col; c.lineWidth = 1.8; c.stroke();
        }
        for (let r = 5; r <= 13; r += 4) {
          c.beginPath(); c.arc(0, 0, r, 0, U.TAU); c.strokeStyle = col; c.lineWidth = 1.2; c.stroke();
        }
        break;
      case 'fist':
        P(); c.moveTo(-11, 8); c.lineTo(-11, -4); c.quadraticCurveTo(-8, -8, -4, -4);
        c.lineTo(-4, -8); c.quadraticCurveTo(0, -12, 4, -8); c.lineTo(4, -6);
        c.quadraticCurveTo(12, -6, 11, 3); c.lineTo(8, 11); c.lineTo(-8, 12); c.closePath();
        fill(); stroke();
        break;
      case 'dice':
        Gfx.rr(-12, -12, 24, 24, 5, col, ink, 3);
        c.fillStyle = ink;
        for (const p of [[-5, -5], [5, -5], [0, 0], [-5, 5], [5, 5]]) {
          c.beginPath(); c.arc(p[0], p[1], 2.2, 0, U.TAU); c.fill();
        }
        break;
      case 'feather':
        P(); c.moveTo(-12, 12); c.bezierCurveTo(-6, -12, 12, -14, 12, -6);
        c.bezierCurveTo(10, 4, -2, 10, -12, 12); c.closePath(); fill(); stroke();
        c.beginPath(); c.moveTo(-11, 11); c.lineTo(9, -8); c.strokeStyle = ink; c.lineWidth = 2; c.stroke();
        break;
      case 'fire':
        P(); c.moveTo(0, -14); c.bezierCurveTo(12, -2, 8, 6, 4, 8);
        c.bezierCurveTo(10, 11, 2, 15, -2, 13);
        c.bezierCurveTo(-10, 10, -11, -1, 0, -14); c.closePath(); fill(); stroke();
        break;
      case 'snow':
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI;
          c.beginPath(); c.moveTo(Math.cos(a) * 13, Math.sin(a) * 13);
          c.lineTo(-Math.cos(a) * 13, -Math.sin(a) * 13);
          c.strokeStyle = ink; c.lineWidth = 3.6; c.stroke();
          c.strokeStyle = col; c.lineWidth = 2; c.stroke();
        }
        break;
      case 'magnet':
        c.beginPath(); c.arc(0, -2, 10, Math.PI, 0); c.strokeStyle = col; c.lineWidth = 8; c.stroke();
        c.strokeStyle = ink; c.lineWidth = 10; c.globalAlpha = 0.25; c.stroke(); c.globalAlpha = 1;
        c.strokeStyle = acc; c.lineWidth = 3;
        c.beginPath(); c.moveTo(-10, -2); c.lineTo(-10, 9); c.stroke();
        c.beginPath(); c.moveTo(10, -2); c.lineTo(10, 9); c.stroke();
        break;
      case 'coin':
        c.beginPath(); c.arc(0, 0, 12, 0, U.TAU); fill(); stroke();
        c.beginPath(); c.arc(0, 0, 7, 0, U.TAU); c.strokeStyle = acc; c.lineWidth = 2.4; c.stroke();
        break;
      case 'bug':
        c.beginPath(); c.ellipse(0, 1, 8, 10, 0, 0, U.TAU); fill(); stroke();
        c.beginPath(); c.arc(0, -10, 5, 0, U.TAU); fill(); stroke();
        c.strokeStyle = ink; c.lineWidth = 2;
        for (const s of [-1, 1]) {
          for (let i = 0; i < 3; i++) {
            c.beginPath(); c.moveTo(s * 6, -3 + i * 5);
            c.lineTo(s * 13, -7 + i * 6); c.stroke();
          }
          c.beginPath(); c.moveTo(s * 3, -13); c.lineTo(s * 7, -19); c.stroke();
        }
        break;
      case 'potion':
        P(); c.moveTo(-4, -11); c.lineTo(4, -11); c.lineTo(4, -3);
        c.quadraticCurveTo(13, 12, 0, 13); c.quadraticCurveTo(-13, 12, -4, -3);
        c.closePath(); fill(); stroke();
        c.fillStyle = acc;
        c.beginPath(); c.moveTo(-8, 4); c.quadraticCurveTo(0, 14, 8, 4);
        c.quadraticCurveTo(2, 11, -8, 4); c.fill();
        break;
      case 'crown':
        P(); c.moveTo(-13, 8); c.lineTo(-14, -8); c.lineTo(-6, -1); c.lineTo(0, -12);
        c.lineTo(6, -1); c.lineTo(14, -8); c.lineTo(13, 8); c.closePath(); fill(); stroke();
        break;
      case 'arrow':
        P(); c.moveTo(-12, 0); c.lineTo(8, 0); c.moveTo(2, -7); c.lineTo(10, 0); c.lineTo(2, 7);
        c.strokeStyle = col; c.lineWidth = 4; c.stroke();
        c.strokeStyle = ink; c.lineWidth = 1.5; c.stroke();
        break;
      case 'boot':
        P(); c.moveTo(-8, -12); c.lineTo(0, -12); c.lineTo(2, 2); c.lineTo(13, 6);
        c.quadraticCurveTo(15, 12, 6, 12); c.lineTo(-9, 12); c.closePath(); fill(); stroke();
        break;
      case 'clover':
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * U.TAU + 0.4;
          c.beginPath(); c.arc(Math.cos(a) * 6, Math.sin(a) * 6, 6, 0, U.TAU);
          fill(); c.fill(); c.strokeStyle = ink; c.lineWidth = 2.4; c.stroke();
        }
        break;
      case 'hourglass':
        P(); c.moveTo(-9, -12); c.lineTo(9, -12); c.lineTo(0, 0); c.lineTo(9, 12);
        c.lineTo(-9, 12); c.lineTo(0, 0); c.closePath(); fill(); stroke();
        break;
      case 'tack':
        P(); c.moveTo(-7, -8); c.lineTo(7, -8); c.lineTo(2, 6); c.lineTo(0, 13); c.lineTo(-2, 6);
        c.closePath(); fill(); stroke();
        break;
      default:
        Gfx.circle(0, 0, 11, col, ink, 3);
        Gfx.circle(-3, -4, 3, U.shade(col, 0.4));
    }
    c.restore();
  },
};
