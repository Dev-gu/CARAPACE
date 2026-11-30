/* CARAPACE — world rendering.
   Every shape is drawn in code with the sticker-art rules: dark ink outline,
   flat fill, gloss highlight, soft shadow. Draw order is fixed:
   floor → decals → ground effects → markers/telegraphs → pickups → enemies →
   player → projectiles → particles → fx → damage text → screen effects. */
'use strict';

const BugArt = {
  // Draws a bug silhouette centred on 0,0 after the caller translates.
  draw(shape, r, color, accent, lx, ly, phase, opts) {
    const c = Gfx.ctx;
    opts = opts || {};
    const ink = PAL.ink;
    const legs = opts.legs !== false;
    const breathe = 1 + Math.sin(phase * 2.2) * 0.025;
    const wob = Math.sin(phase * 5.3) * 0.04;

    c.save();
    c.rotate(wob);
    c.scale(breathe, 2 - breathe);

    const outline = (w) => { c.strokeStyle = ink; c.lineWidth = w || 4; c.lineJoin = 'round'; c.stroke(); };
    const fill = (col) => { c.fillStyle = col || color; c.fill(); };
    const leg = (x1, y1, x2, y2, w) => {
      c.beginPath();
      c.moveTo(x1, y1);
      c.quadraticCurveTo((x1 + x2) * 0.5 + 5, (y1 + y2) * 0.5 - 5, x2, y2);
      c.strokeStyle = ink;
      c.lineWidth = w || 4;
      c.lineCap = 'round';
      c.stroke();
    };

    if (legs && shape !== 'nest' && shape !== 'slug' && shape !== 'grub' && shape !== 'maggot') {
      const legPairs = shape === 'centipede' ? 5 : 3;
      for (let i = 0; i < legPairs; i++) {
        const yy = -r * 0.35 + i * (r * 0.34);
        const sw = Math.sin(phase * 8 + i * 1.4) * r * 0.12;
        leg(-r * 0.55, yy, -r * 1.08 + sw, yy + r * 0.28);
        leg(r * 0.55, yy, r * 1.08 + sw, yy + r * 0.28);
      }
    }

    switch (shape) {
      case 'mite': {
        c.beginPath(); c.ellipse(0, r * 0.12, r * 0.72, r * 0.66, 0, 0, U.TAU); fill(); outline();
        c.beginPath(); c.ellipse(0, -r * 0.5, r * 0.46, r * 0.4, 0, 0, U.TAU); fill(PAL.shade ? color : color); c.fillStyle = color; c.fill(); outline(3);
        break;
      }
      case 'ant': {
        c.beginPath(); c.ellipse(0, r * 0.5, r * 0.55, r * 0.5, 0, 0, U.TAU); fill(); outline();
        c.beginPath(); c.ellipse(0, 0, r * 0.42, r * 0.38, 0, 0, U.TAU); fill(); outline();
        c.beginPath(); c.arc(0, -r * 0.55, r * 0.42, 0, U.TAU); fill(); outline();
        c.beginPath(); c.moveTo(-r * 0.2, -r * 0.85); c.quadraticCurveTo(-r * 0.6, -r * 1.3, -r * 0.3, -r * 1.5);
        c.strokeStyle = ink; c.lineWidth = 3; c.stroke();
        c.beginPath(); c.moveTo(r * 0.2, -r * 0.85); c.quadraticCurveTo(r * 0.6, -r * 1.3, r * 0.3, -r * 1.5);
        c.stroke();
        break;
      }
      case 'roach': {
        c.beginPath(); c.ellipse(0, r * 0.12, r * 0.86, r * 0.66, 0, 0, U.TAU); fill(); outline();
        c.beginPath(); c.moveTo(0, -r * 0.25); c.lineTo(0, r * 0.68); c.strokeStyle = ink; c.lineWidth = 2.5; c.stroke();
        c.beginPath(); c.ellipse(0, -r * 0.58, r * 0.42, r * 0.3, 0, 0, U.TAU); fill(accent); c.fill(); outline(3);
        c.beginPath(); c.moveTo(-r * 0.15, -r * 0.8); c.quadraticCurveTo(-r * 0.5, -r * 1.5, 0, -r * 1.7);
        c.strokeStyle = ink; c.lineWidth = 2.4; c.stroke();
        c.beginPath(); c.moveTo(r * 0.15, -r * 0.8); c.quadraticCurveTo(r * 0.5, -r * 1.5, 0, -r * 1.7); c.stroke();
        break;
      }
      case 'beetle': {
        c.beginPath(); c.ellipse(0, r * 0.15, r * 0.82, r * 0.7, 0, 0, U.TAU); fill(); outline();
        c.beginPath(); c.moveTo(0, -r * 0.45); c.lineTo(0, r * 0.78); c.strokeStyle = ink; c.lineWidth = 2.5; c.stroke();
        c.beginPath(); c.arc(0, -r * 0.62, r * 0.4, 0, U.TAU); fill(); outline(3);
        // Stag horn.
        c.beginPath();
        c.moveTo(-r * 0.18, -r * 0.9);
        c.quadraticCurveTo(-r * 0.5, -r * 1.5, -r * 0.15, -r * 1.75);
        c.quadraticCurveTo(-r * 0.02, -r * 1.4, 0, -r * 1.1);
        c.closePath();
        fill(accent); outline(2.5);
        break;
      }
      case 'weevil': {
        c.beginPath(); c.ellipse(0, r * 0.18, r * 0.62, r * 0.58, 0, 0, U.TAU); fill(); outline();
        c.beginPath(); c.arc(0, -r * 0.5, r * 0.36, 0, U.TAU); fill(); outline(3);
        c.beginPath(); c.moveTo(0, -r * 0.8); c.lineTo(0, -r * 1.5);
        c.strokeStyle = ink; c.lineWidth = r * 0.28; c.lineCap = 'round'; c.stroke();
        c.strokeStyle = accent; c.lineWidth = r * 0.14; c.stroke();
        break;
      }
      case 'stinkbug': {
        c.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI / 2 + (i / 6) * U.TAU;
          const rr = i % 2 ? r * 0.75 : r * 0.95;
          if (i === 0) c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr + r * 0.15);
          else c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr + r * 0.15);
        }
        c.closePath(); fill(); outline();
        c.beginPath(); c.moveTo(-r * 0.5, r * 0.15); c.lineTo(r * 0.5, r * 0.15); c.lineTo(0, r * 0.65); c.closePath();
        fill(accent); c.fill(); outline(2);
        c.beginPath(); c.arc(0, -r * 0.65, r * 0.34, 0, U.TAU); fill(); outline(3);
        break;
      }
      case 'earwig': {
        c.beginPath(); c.ellipse(0, r * 0.12, r * 0.5, r * 0.82, 0, 0, U.TAU); fill(); outline();
        c.beginPath(); c.arc(0, -r * 0.7, r * 0.36, 0, U.TAU); fill(); outline(3);
        c.beginPath(); c.moveTo(-r * 0.2, r * 0.85); c.quadraticCurveTo(-r * 0.6, r * 1.25, -r * 0.1, r * 1.3);
        c.strokeStyle = ink; c.lineWidth = 4; c.stroke();
        c.beginPath(); c.moveTo(r * 0.2, r * 0.85); c.quadraticCurveTo(r * 0.6, r * 1.25, r * 0.1, r * 1.3); c.stroke();
        break;
      }
      case 'tick': {
        c.beginPath(); c.arc(0, r * 0.1, r * 0.82, 0, U.TAU); fill(); outline();
        c.beginPath(); c.arc(0, -r * 0.55, r * 0.35, 0, U.TAU); fill(accent); c.fill(); outline(3);
        c.beginPath(); c.moveTo(0, -r * 1.1); c.lineTo(0, -r * 1.3); c.strokeStyle = ink; c.lineWidth = 3; c.stroke();
        break;
      }
      case 'grub': {
        for (let i = 0; i < 3; i++) {
          const yy = -r * 0.45 + i * r * 0.42;
          const rr = r * (0.62 - i * 0.09);
          c.beginPath(); c.arc(0, yy, rr, 0, U.TAU); fill(i === 2 ? accent : color); c.fill(); outline(3.5);
        }
        break;
      }
      case 'maggot': {
        c.beginPath(); c.arc(-r * 0.3, r * 0.1, r * 0.5, 0, U.TAU); fill(); outline(3);
        c.beginPath(); c.arc(r * 0.35, -r * 0.2, r * 0.42, 0, U.TAU); fill(); outline(3);
        break;
      }
      case 'moth': {
        c.beginPath(); c.ellipse(-r * 0.75, 0, r * 0.68, r * 0.5, -0.5, 0, U.TAU); fill(accent); c.fill(); outline(3);
        c.beginPath(); c.ellipse(r * 0.75, 0, r * 0.68, r * 0.5, 0.5, 0, U.TAU); fill(accent); c.fill(); outline(3);
        c.beginPath(); c.ellipse(0, r * 0.1, r * 0.3, r * 0.62, 0, 0, U.TAU); fill(); outline(3);
        c.beginPath(); c.moveTo(-r * 0.15, -r * 0.5); c.quadraticCurveTo(-r * 0.6, -r * 1.2, -r * 0.25, -r * 1.3);
        c.strokeStyle = ink; c.lineWidth = 2.5; c.stroke();
        c.beginPath(); c.moveTo(r * 0.15, -r * 0.5); c.quadraticCurveTo(r * 0.6, -r * 1.2, r * 0.25, -r * 1.3); c.stroke();
        this.face(0, -r * 0.42, r * 0.2, lx, ly, opts);
        c.restore();
        return;
      }
      case 'nest': {
        c.beginPath();
        c.moveTo(-r, r * 0.7);
        c.quadraticCurveTo(-r * 1.1, -r * 0.5, 0, -r * 1.1);
        c.quadraticCurveTo(r * 1.1, -r * 0.5, r, r * 0.7);
        c.closePath();
        fill(); outline();
        for (let i = 0; i < 3; i++) {
          c.beginPath(); c.arc(-r * 0.45 + i * r * 0.45, r * 0.05 - (i % 2) * r * 0.25, r * 0.18, 0, U.TAU);
          c.fillStyle = ink; c.fill();
        }
        c.beginPath(); c.moveTo(-r * 0.8, r * 0.55); c.quadraticCurveTo(0, r * 0.8, r * 0.8, r * 0.55);
        c.strokeStyle = accent; c.lineWidth = 3; c.stroke();
        c.restore();
        return;
      }
      case 'aphid': {
        c.beginPath(); c.ellipse(0, r * 0.15, r * 0.7, r * 0.66, 0, 0, U.TAU); fill(); outline();
        c.beginPath(); c.arc(0, -r * 0.5, r * 0.38, 0, U.TAU); fill(accent); c.fill(); outline(3);
        c.beginPath(); c.ellipse(-r * 0.55, -r * 0.05, r * 0.3, r * 0.16, -0.5, 0, U.TAU); c.fillStyle = 'rgba(255,255,255,0.6)'; c.fill();
        c.beginPath(); c.ellipse(r * 0.55, -r * 0.05, r * 0.3, r * 0.16, 0.5, 0, U.TAU); c.fill();
        break;
      }
      case 'pillbug': {
        c.beginPath(); c.arc(0, r * 0.1, r * 0.9, 0, U.TAU); fill(); outline();
        for (let i = -2; i <= 2; i++) {
          c.beginPath();
          c.arc(0, r * 0.1, r * 0.86, Math.PI * 0.15 + i * 0.34, Math.PI * 0.15 + i * 0.34 + 0.2);
          c.strokeStyle = ink; c.lineWidth = 2.5; c.stroke();
        }
        c.beginPath(); c.ellipse(0, -r * 0.55, r * 0.42, r * 0.3, 0, 0, U.TAU); fill(accent); c.fill(); outline(3);
        break;
      }
      case 'centipede': {
        for (let i = 4; i >= 0; i--) {
          const yy = i * r * 0.38 - r * 0.2;
          const rr = r * (0.62 - i * 0.06);
          c.beginPath(); c.arc(0, yy, rr, 0, U.TAU); fill(i === 4 ? accent : color); c.fill(); outline(3);
        }
        break;
      }
      case 'slug': {
        c.beginPath(); c.ellipse(0, r * 0.3, r * 0.95, r * 0.55, 0, 0, U.TAU); fill(); outline();
        c.beginPath(); c.moveTo(-r * 0.2, -r * 0.15); c.lineTo(-r * 0.35, -r * 0.85);
        c.strokeStyle = ink; c.lineWidth = r * 0.18; c.lineCap = 'round'; c.stroke();
        c.beginPath(); c.moveTo(-r * 0.35, -r * 0.9); c.arc(-r * 0.35, -r * 0.9, r * 0.14, 0, U.TAU); c.fillStyle = '#fff'; c.fill(); c.stroke();
        c.beginPath(); c.moveTo(r * 0.2, -r * 0.15); c.lineTo(r * 0.35, -r * 0.85);
        c.strokeStyle = ink; c.lineWidth = r * 0.18; c.stroke();
        c.beginPath(); c.moveTo(r * 0.35, -r * 0.9); c.arc(r * 0.35, -r * 0.9, r * 0.14, 0, U.TAU); c.fillStyle = '#fff'; c.fill(); c.stroke();
        c.restore();
        return;
      }
      case 'hornet': {
        c.beginPath(); c.ellipse(-r * 0.65, -r * 0.25, r * 0.45, r * 0.28, -0.4, 0, U.TAU); c.fillStyle = 'rgba(255,255,255,0.5)'; c.fill(); outline(2.5);
        c.beginPath(); c.ellipse(r * 0.65, -r * 0.25, r * 0.45, r * 0.28, 0.4, 0, U.TAU); c.fill(); outline(2.5);
        c.beginPath(); c.ellipse(0, r * 0.15, r * 0.52, r * 0.78, 0, 0, U.TAU); fill(); outline();
        c.fillStyle = accent;
        for (let i = 0; i < 2; i++) {
          c.beginPath(); c.rect(-r * 0.5, -r * 0.1 + i * r * 0.35, r, r * 0.15); c.fill();
        }
        c.beginPath(); c.moveTo(0, r * 0.9); c.lineTo(-r * 0.14, r * 0.86); c.lineTo(0, r * 1.35); c.lineTo(r * 0.14, r * 0.86); c.closePath();
        c.fillStyle = accent; c.fill(); outline(2);
        c.beginPath(); c.arc(0, -r * 0.62, r * 0.34, 0, U.TAU); fill(); outline(3);
        break;
      }
      case 'silverfish': {
        c.beginPath();
        c.moveTo(0, -r * 0.95);
        c.quadraticCurveTo(r * 0.5, 0, r * 0.22, r * 0.95);
        c.quadraticCurveTo(0, r * 1.15, -r * 0.22, r * 0.95);
        c.quadraticCurveTo(-r * 0.5, 0, 0, -r * 0.95);
        c.closePath(); fill(); outline();
        for (let i = 0; i < 3; i++) {
          const a = -0.5 + i * 0.5;
          c.beginPath(); c.moveTo(0, r * 0.85); c.lineTo(Math.sin(a) * r * 0.9, r * 1.5); c.strokeStyle = ink; c.lineWidth = 2.4; c.stroke();
        }
        c.beginPath(); c.moveTo(-r * 0.1, -r * 0.9); c.lineTo(-r * 0.5, -r * 1.5); c.stroke();
        c.beginPath(); c.moveTo(r * 0.1, -r * 0.9); c.lineTo(r * 0.5, -r * 1.5); c.stroke();
        break;
      }
      case 'firefly': {
        c.beginPath(); c.ellipse(0, r * 0.2, r * 0.55, r * 0.75, 0, 0, U.TAU); fill(); outline();
        c.beginPath(); c.arc(0, r * 0.55, r * 0.38, 0, U.TAU); c.fillStyle = accent; c.fill();
        c.save(); c.globalAlpha = 0.35; c.beginPath(); c.arc(0, r * 0.55, r * 0.8, 0, U.TAU); c.fillStyle = accent; c.fill(); c.restore();
        c.beginPath(); c.ellipse(-r * 0.6, -r * 0.3, r * 0.4, r * 0.2, -0.5, 0, U.TAU); c.fillStyle = 'rgba(255,255,255,0.55)'; c.fill();
        c.beginPath(); c.ellipse(r * 0.6, -r * 0.3, r * 0.4, r * 0.2, 0.5, 0, U.TAU); c.fill();
        c.beginPath(); c.arc(0, -r * 0.5, r * 0.34, 0, U.TAU); fill(); outline(3);
        break;
      }
      case 'wireworm': {
        c.beginPath(); c.ellipse(0, 0, r * 0.36, r * 1.05, 0, 0, U.TAU); fill(); outline();
        for (let i = -2; i <= 2; i++) {
          c.beginPath(); c.arc(0, i * r * 0.28, r * 0.33, 0, Math.PI); c.strokeStyle = ink; c.lineWidth = 2; c.stroke();
        }
        c.beginPath(); c.arc(0, -r * 0.9, r * 0.3, 0, U.TAU); fill(accent); c.fill(); outline(3);
        break;
      }
      case 'dung': {
        c.beginPath(); c.arc(0, r * 0.55, r * 0.75, 0, U.TAU); c.fillStyle = accent; c.fill(); outline();
        c.beginPath(); c.arc(-r * 0.28, r * 0.35, r * 0.18, 0, U.TAU); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fill();
        c.beginPath(); c.arc(r * 0.2, r * 0.62, r * 0.12, 0, U.TAU); c.fill();
        c.beginPath(); c.ellipse(0, -r * 0.3, r * 0.6, r * 0.5, 0, 0, U.TAU); fill(); outline();
        c.beginPath(); c.arc(0, -r * 0.72, r * 0.33, 0, U.TAU); fill(); outline(3);
        break;
      }
      case 'assassin': {
        c.beginPath();
        c.moveTo(-r * 0.75, r * 0.2); c.lineTo(-r * 0.35, -r * 0.5);
        c.lineTo(r * 0.35, -r * 0.5); c.lineTo(r * 0.75, r * 0.2);
        c.lineTo(r * 0.2, r * 0.8); c.lineTo(-r * 0.2, r * 0.8);
        c.closePath(); fill(); outline();
        c.beginPath(); c.moveTo(0, -r * 0.4); c.lineTo(0, -r * 1.15); c.strokeStyle = ink; c.lineWidth = 4; c.stroke();
        c.beginPath(); c.moveTo(-r * 0.25, -r * 0.95); c.lineTo(0, -r * 1.2); c.lineTo(r * 0.25, -r * 0.95);
        c.closePath(); c.fillStyle = accent; c.fill();
        if (opts.mask) {
          c.fillStyle = ink;
          c.beginPath(); c.ellipse(0, -r * 0.15, r * 0.55, r * 0.22, 0, 0, U.TAU); c.fill();
        }
        break;
      }
      case 'mantis': {
        c.beginPath(); c.ellipse(0, r * 0.45, r * 0.34, r * 0.75, 0, 0, U.TAU); fill(); outline();
        c.beginPath(); c.ellipse(0, -r * 0.35, r * 0.3, r * 0.42, 0, 0, U.TAU); fill(); outline(3);
        c.beginPath(); c.arc(0, -r * 0.8, r * 0.3, 0, U.TAU); fill(); outline(3);
        // Folded scythe arms.
        c.beginPath(); c.moveTo(-r * 0.3, -r * 0.2); c.lineTo(-r * 0.95, -r * 0.75); c.lineTo(-r * 0.5, -r * 1.0); c.closePath();
        fill(accent); c.fill(); outline(2.5);
        c.beginPath(); c.moveTo(r * 0.3, -r * 0.2); c.lineTo(r * 0.95, -r * 0.75); c.lineTo(r * 0.5, -r * 1.0); c.closePath();
        c.fill(); outline(2.5);
        break;
      }
      case 'fly': {
        c.beginPath(); c.ellipse(-r * 0.55, -r * 0.35, r * 0.45, r * 0.28, -0.6, 0, U.TAU); c.fillStyle = 'rgba(255,255,255,0.5)'; c.fill(); outline(2);
        c.beginPath(); c.ellipse(r * 0.55, -r * 0.35, r * 0.45, r * 0.28, 0.6, 0, U.TAU); c.fill(); outline(2);
        c.beginPath(); c.ellipse(0, r * 0.15, r * 0.62, r * 0.7, 0, 0, U.TAU); fill(); outline();
        c.beginPath(); c.arc(0, -r * 0.5, r * 0.4, 0, U.TAU); fill(); outline(3);
        c.beginPath(); c.arc(-r * 0.18, -r * 0.55, r * 0.15, 0, U.TAU); c.fillStyle = '#ff5a5a'; c.fill();
        c.beginPath(); c.arc(r * 0.18, -r * 0.55, r * 0.15, 0, U.TAU); c.fill();
        c.restore();
        return;
      }
      case 'cicada': {
        c.beginPath(); c.ellipse(-r * 0.55, -r * 0.15, r * 0.55, r * 0.85, -0.25, 0, U.TAU); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fill(); outline(2.5);
        c.beginPath(); c.ellipse(r * 0.55, -r * 0.15, r * 0.55, r * 0.85, 0.25, 0, U.TAU); c.fill(); outline(2.5);
        c.beginPath(); c.ellipse(0, r * 0.1, r * 0.45, r * 0.8, 0, 0, U.TAU); fill(); outline();
        c.beginPath(); c.arc(0, -r * 0.55, r * 0.35, 0, U.TAU); fill(); outline(3);
        break;
      }
      case 'termite': {
        c.beginPath(); c.ellipse(0, r * 0.3, r * 0.6, r * 0.48, 0, 0, U.TAU); fill(); outline();
        c.beginPath(); c.arc(0, -r * 0.35, r * 0.42, 0, U.TAU); fill(); outline();
        c.beginPath(); c.moveTo(-r * 0.1, -r * 0.72); c.lineTo(-r * 0.45, -r * 1.25); c.strokeStyle = ink; c.lineWidth = 3; c.stroke();
        c.beginPath(); c.moveTo(r * 0.1, -r * 0.72); c.lineTo(r * 0.45, -r * 1.25); c.stroke();
        break;
      }
      default: {
        c.beginPath(); c.arc(0, 0, r * 0.8, 0, U.TAU); fill(); outline();
      }
    }
    this.face(0, -r * 0.32, Math.max(2.4, r * 0.19), lx, ly, opts);
    c.restore();
  },

  face(x, y, size, lx, ly, opts) {
    opts = opts || {};
    Gfx.eyes(x, y, size * 1.5, size, lx, ly, opts.blink || 0, !!opts.angry);
  },
};

const WorldDraw = {
  draw(w, alpha) {
    if (alpha === undefined) alpha = 1;
    const c = Gfx.ctx;
    Gfx.clipWorld();
    Gfx.camApply();

    this.floor(w);
    this.borders(w);
    this.decals(w, alpha);
    this.groundEffects(w, alpha);
    this.telegraphs(w, alpha);
    this.pickups(w, alpha);
    this.enemies(w, alpha);
    this.player(w, alpha);
    this.projectiles(w, alpha);
    this.particles(w, alpha);
    this.fx(w, alpha);
    this.damageTexts(w, alpha);

    Gfx.camReset();
    this.screenEffects(w);
    c.restore();
  },

  floor(w) {
    const c = Gfx.ctx;
    const floor = Gfx.cache('underboard', w.arenaW, w.arenaH, (g, W, H) => {
      const rng = new RNG(1337);
      g.fillStyle = PAL.night1;
      g.fillRect(0, 0, W, H);
      // Planks.
      const plankH = 148;
      for (let y = 0; y < H; y += plankH) {
        const alt = ((y / plankH) | 0) % 2 === 0;
        g.fillStyle = alt ? '#283830' : '#2a3a33';
        g.fillRect(0, y + 3, W, plankH - 6);
        g.fillStyle = 'rgba(10,14,12,0.4)';
        g.fillRect(0, y, W, 3);
        g.fillStyle = 'rgba(255,255,255,0.035)';
        g.fillRect(0, y + 4, W, 2);
        // Board seams.
        for (let x = ((y / plankH) | 0) * 220 % 520; x < W; x += 520 + rng.int(0, 60)) {
          g.fillStyle = 'rgba(8,12,10,0.35)';
          g.fillRect(x, y + 4, 3, plankH - 8);
        }
      }
      // Moss patches.
      for (let i = 0; i < 46; i++) {
        const x = rng.range(0, W), y = rng.range(0, H), r = rng.range(30, 130);
        g.globalAlpha = rng.range(0.05, 0.13);
        g.fillStyle = rng.chance(0.5) ? PAL.moss : PAL.mossLt;
        g.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * U.TAU;
          const rr = r * rng.range(0.65, 1.1);
          if (k === 0) g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
          else g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        }
        g.closePath(); g.fill();
        g.globalAlpha = 1;
      }
      // Puddles.
      for (let i = 0; i < 12; i++) {
        const x = rng.range(120, W - 120), y = rng.range(120, H - 120);
        const rx = rng.range(60, 150), ry = rng.range(28, 60);
        g.fillStyle = 'rgba(16,30,28,0.5)';
        g.beginPath(); g.ellipse(x, y, rx, ry, rng.range(-0.3, 0.3), 0, U.TAU); g.fill();
        g.strokeStyle = 'rgba(140,190,170,0.10)';
        g.lineWidth = 3; g.stroke();
        g.fillStyle = 'rgba(190,230,215,0.06)';
        g.beginPath(); g.ellipse(x - rx * 0.25, y - ry * 0.2, rx * 0.3, ry * 0.18, 0, 0, U.TAU); g.fill();
      }
      // Cracks and debris.
      for (let i = 0; i < 120; i++) {
        const x = rng.range(20, W - 20), y = rng.range(20, H - 20);
        g.strokeStyle = 'rgba(12,18,15,0.3)';
        g.lineWidth = rng.range(1, 2.5);
        g.beginPath(); g.moveTo(x, y);
        let px = x, py = y;
        for (let k = 0; k < 3; k++) { px += rng.range(-26, 26); py += rng.range(-26, 26); g.lineTo(px, py); }
        g.stroke();
      }
      // Scattered little crumbs.
      for (let i = 0; i < 80; i++) {
        const x = rng.range(20, W - 20), y = rng.range(20, H - 20);
        g.fillStyle = rng.chance(0.5) ? 'rgba(246,196,83,0.22)' : 'rgba(220,210,180,0.12)';
        g.beginPath(); g.ellipse(x, y, rng.range(2, 5), rng.range(1.5, 3.5), rng.range(0, 3), 0, U.TAU); g.fill();
      }
      // Warm bulb pools.
      for (const p of [[W * 0.25, H * 0.2, 420], [W * 0.72, H * 0.55, 520], [W * 0.48, H * 0.85, 380]]) {
        const gr = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], p[2]);
        gr.addColorStop(0, 'rgba(246,196,83,0.10)');
        gr.addColorStop(1, 'rgba(246,196,83,0)');
        g.fillStyle = gr;
        g.fillRect(p[0] - p[2], p[1] - p[2], p[2] * 2, p[2] * 2);
      }
    });
    c.drawImage(floor, 0, 0);
  },

  borders(w) {
    const c = Gfx.ctx;
    const t = 26;
    c.save();
    c.fillStyle = '#1a2420';
    c.fillRect(-60, -60, w.arenaW + 120, 60 + t);
    c.fillRect(-60, w.arenaH - t, w.arenaW + 120, 60 + t);
    c.fillRect(-60, 0, 60 + t, w.arenaH);
    c.fillRect(w.arenaW - t, 0, 60 + t, w.arenaH);
    // Mossy top edge.
    c.fillStyle = PAL.board;
    c.fillRect(0, 0, w.arenaW, 10);
    c.fillStyle = PAL.moss;
    for (let x = 0; x < w.arenaW; x += 90) {
      const h = 6 + ((x * 7) % 11);
      c.fillRect(x, -2, 42, h);
    }
    c.strokeStyle = 'rgba(0,0,0,0.35)';
    c.lineWidth = 3;
    c.strokeRect(0, 0, w.arenaW, w.arenaH);
    // Corner posts.
    for (const p of [[0, 0], [w.arenaW, 0], [0, w.arenaH], [w.arenaW, w.arenaH]]) {
      Gfx.sticker(p[0], p[1], 20, PAL.boardDk, { gloss: false });
    }
    c.restore();
  },

  decals(w, alpha) {
    const c = Gfx.ctx;
    for (const d of w.pools.decal.items) {
      if (!d.alive) continue;
      if (!Gfx.isVisible(d.x, d.y, 60)) continue;
      c.save();
      c.globalAlpha = d.alpha * U.clamp(d.life / 2, 0, 1);
      c.fillStyle = d.color;
      c.beginPath();
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * U.TAU;
        const rr = d.r * (0.65 + 0.35 * Math.sin(i * 2.3 + d.seed));
        if (i === 0) c.moveTo(d.x + Math.cos(a) * rr, d.y + Math.sin(a) * rr);
        else c.lineTo(d.x + Math.cos(a) * rr, d.y + Math.sin(a) * rr);
      }
      c.closePath();
      c.fill();
      c.globalAlpha *= 0.5;
      c.fillStyle = 'rgba(0,0,0,0.6)';
      c.beginPath(); c.arc(d.x + d.r * 0.1, d.y + d.r * 0.1, d.r * 0.3, 0, U.TAU); c.fill();
      c.restore();
    }
  },

  groundEffects(w, alpha) {
    const c = Gfx.ctx;
    // Mines and webs.
    for (const m of w.pools.mine.items) {
      if (!m.alive) continue;
      if (!Gfx.isVisible(m.x, m.y, 80)) continue;
      const pulse = 0.5 + 0.5 * Math.sin(w.time * 8 + m.x);
      if (m.trait === 'web') {
        c.save();
        c.globalAlpha = 0.55;
        c.strokeStyle = '#d7dfe5';
        c.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * U.TAU;
          c.beginPath(); c.moveTo(m.x, m.y); c.lineTo(m.x + Math.cos(a) * 30, m.y + Math.sin(a) * 30); c.stroke();
        }
        c.beginPath(); c.arc(m.x, m.y, 18, 0, U.TAU); c.stroke();
        c.restore();
      }
      Gfx.circle(m.x, m.y, 10, '#3b3a33', PAL.ink, 3);
      Gfx.circle(m.x, m.y, 4 + pulse * 2, m.color, null);
      if (m.armed <= 0) {
        c.save();
        c.globalAlpha = 0.25 + pulse * 0.2;
        Gfx.circle(m.x, m.y, 16, null, m.color, 2);
        c.restore();
      }
    }
    // Clouds.
    for (const cl of w.pools.cloud.items) {
      if (!cl.alive) continue;
      if (!Gfx.isVisible(cl.x, cl.y, cl.r + 40)) continue;
      const lifeA = U.clamp(cl.life / 0.6, 0, 1);
      c.save();
      c.globalAlpha = 0.16 * lifeA;
      Gfx.circle(cl.x, cl.y, cl.r, cl.color);
      c.globalAlpha = 0.35 * lifeA;
      c.strokeStyle = cl.color;
      c.lineWidth = 3;
      c.setLineDash([10, 8]);
      c.beginPath(); c.arc(cl.x, cl.y, cl.r * 0.92, 0, U.TAU); c.stroke();
      c.setLineDash([]);
      // Bubbles.
      for (let i = 0; i < 5; i++) {
        const a = cl.seed + i * 1.7 + w.time * (0.2 + i * 0.05);
        const rr = cl.r * (0.25 + (i % 3) * 0.22);
        c.globalAlpha = 0.22 * lifeA;
        Gfx.circle(cl.x + Math.cos(a) * rr, cl.y + Math.sin(a) * rr * 0.7, 4 + (i % 3) * 3, cl.color);
      }
      c.restore();
    }
    // Turrets are drawn as friendly mites with a little base.
    for (const t of w.pools.turret.items) {
      if (!t.alive) continue;
      if (!Gfx.isVisible(t.x, t.y, 60)) continue;
      c.save();
      c.globalAlpha = 0.8;
      Gfx.ellipse(t.x, t.y + 14, 16, 6, 'rgba(0,0,0,0.35)');
      c.translate(t.x, t.y);
      BugArt.draw('mite', 13, t.color, PAL.crumb, Math.cos(t.angle), Math.sin(t.angle), w.time * 4, {});
      c.restore();;
      if (t.flash > 0) Gfx.circle(t.x + Math.cos(t.angle) * 16, t.y + Math.sin(t.angle) * 16, 6, PAL.cream);
      // Lifetime arc.
      c.save();
      c.globalAlpha = 0.5;
      c.strokeStyle = t.color; c.lineWidth = 2;
      c.beginPath(); c.arc(t.x, t.y, 18, -1.57, -1.57 + U.TAU * (t.life / t.maxLife)); c.stroke();
      c.restore();
    }
  },

  telegraphs(w, alpha) {
    const c = Gfx.ctx;
    // Spawn markers: a pulsing ring with a warning pip.
    for (const mk of w.pools.marker.items) {
      if (!mk.alive) continue;
      if (!Gfx.isVisible(mk.x, mk.y, 60)) continue;
      const t = 1 - mk.life / mk.maxLife;
      const col = mk.elite ? PAL.violet : PAL.danger;
      c.save();
      c.globalAlpha = 0.35 + Math.sin(w.time * 14) * 0.12;
      c.strokeStyle = col; c.lineWidth = 3;
      c.setLineDash([7, 6]);
      c.beginPath(); c.arc(mk.x, mk.y, mk.r * (0.5 + t * 0.6), 0, U.TAU); c.stroke();
      c.setLineDash([]);
      c.globalAlpha = 0.18;
      Gfx.circle(mk.x, mk.y, mk.r * (0.5 + t * 0.6), col);
      c.restore();
      Gfx.circle(mk.x, mk.y, 4, col, PAL.ink, 2);
      if (mk.elite) Gfx.icon('crown', mk.x, mk.y - mk.r - 12, 18, PAL.gold);
    }

    // Enemy telegraphs (drawn on the floor, under the bodies).
    for (const e of w.pools.enemy.items) {
      if (!e.alive || !Gfx.isVisible(e.x, e.y, 500)) continue;
      if (e.behavior === 'charger' && e.state === 'telegraph') {
        const prog = 1 - e.timer / (e.data.charge ? e.data.charge.telegraph : 0.6);
        c.save();
        c.globalAlpha = 0.18 + prog * 0.25;
        c.strokeStyle = PAL.danger;
        c.lineWidth = Math.max(6, e.r * 1.2);
        c.lineCap = 'round';
        const len = 330;
        c.beginPath();
        c.moveTo(e.x, e.y);
        c.lineTo(e.x + e.chargeDx * len, e.y + e.chargeDy * len);
        c.stroke();
        c.globalAlpha = 0.5;
        c.lineWidth = 2;
        c.setLineDash([10, 8]);
        c.stroke();
        c.setLineDash([]);
        c.restore();
      }
      if (e.behavior === 'exploder' && e.explodes) {
        const t = 1 - U.clamp(e.fuse / (e.data.fuse || 1), 0, 1);
        c.save();
        c.globalAlpha = 0.25 + t * 0.4;
        c.fillStyle = PAL.danger;
        c.beginPath(); c.arc(e.x, e.y, (e.explodeRadius || 84) * t, 0, U.TAU); c.fill();
        c.globalAlpha = 0.8;
        c.strokeStyle = PAL.danger; c.lineWidth = 3;
        c.beginPath(); c.arc(e.x, e.y, e.explodeRadius || 84, 0, U.TAU); c.stroke();
        c.restore();
      }
      if (e.behavior === 'burrower' && e.burrowState === 2) {
        const t = 1 - e.timer / (e.data.burrow ? e.data.burrow.warn : 0.9);
        c.save();
        c.globalAlpha = 0.2 + t * 0.35;
        c.fillStyle = PAL.danger;
        c.beginPath(); c.arc(e.burrowX, e.burrowY, e.r * (1.6 - t * 0.4), 0, U.TAU); c.fill();
        c.globalAlpha = 0.7;
        c.strokeStyle = PAL.danger; c.lineWidth = 3;
        c.beginPath(); c.arc(e.burrowX, e.burrowY, e.r * 1.7, 0, U.TAU); c.stroke();
        c.restore();
      }
      if (e.behavior === 'healer' && e.healCd < 0.5) {
        c.save();
        c.globalAlpha = 0.18;
        c.strokeStyle = PAL.dew; c.lineWidth = 2;
        c.beginPath(); c.arc(e.x, e.y, (e.data.heal ? e.data.heal.radius : 190) * (1 - e.healCd / 0.5), 0, U.TAU); c.stroke();
        c.restore();
      }
      if (e.boss) this.bossTelegraphs(e, w, c);
    }
  },

  bossTelegraphs(e, w, c) {
    if (e.state !== 'telegraph') return;
    const prog = 1 - e.timer / Math.max(0.01, e.telegraph || 1);
    c.save();
    if (e.attack === 'slam') {
      c.globalAlpha = 0.16 + prog * 0.3;
      c.fillStyle = PAL.danger;
      c.beginPath(); c.arc(w.player.x, w.player.y, 170 * prog, 0, U.TAU); c.fill();
      c.globalAlpha = 0.7;
      c.strokeStyle = PAL.danger; c.lineWidth = 6;
      c.beginPath(); c.arc(w.player.x, w.player.y, 170, 0, U.TAU); c.stroke();
    } else if (e.attack === 'charge') {
      c.globalAlpha = 0.2 + prog * 0.2;
      c.strokeStyle = PAL.danger; c.lineWidth = e.r * 1.6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(e.x + e.chargeDx * 800, e.y + e.chargeDy * 800); c.stroke();
    } else if (e.attack === 'ring' || e.attack === 'shockwave') {
      c.globalAlpha = 0.25 + prog * 0.25;
      c.strokeStyle = PAL.danger; c.lineWidth = 4;
      c.setLineDash([14, 10]);
      c.beginPath(); c.arc(e.x, e.y, 60 + prog * 240, 0, U.TAU); c.stroke();
      c.setLineDash([]);
    } else if (e.attack === 'summon') {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * U.TAU + e.phaseAnim;
        c.globalAlpha = 0.25;
        Gfx.circle(e.x + Math.cos(a) * 130, e.y + Math.sin(a) * 130, 20 * prog, PAL.violet);
      }
    } else if (e.attack === 'hazard') {
      c.globalAlpha = 0.18;
      Gfx.circle(w.player.x, w.player.y, 260, PAL.acid);
      c.strokeStyle = PAL.acid; c.globalAlpha = 0.5;
      c.beginPath(); c.arc(w.player.x, w.player.y, 260, 0, U.TAU); c.stroke();
    } else {
      c.globalAlpha = 0.2;
      Gfx.circle(e.x, e.y, e.r + prog * 50, PAL.danger);
    }
    c.restore();
  },

  pickups(w, alpha) {
    const c = Gfx.ctx;
    for (const pk of w.pools.pickup.items) {
      if (!pk.alive) continue;
      const x = U.lerp(pk.px, pk.x, alpha);
      const y = U.lerp(pk.py, pk.y, alpha) + Math.sin(pk.bob) * 3;
      if (!Gfx.isVisible(x, y, 40)) continue;
      const bob = 1 + Math.sin(pk.bob * 1.4) * 0.08;
      if (pk.type === 'crumb') {
        c.save();
        c.translate(x, y);
        c.rotate(Math.sin(pk.bob * 0.7 + pk.seed) * 0.3);
        c.scale(bob, bob);
        c.beginPath();
        c.moveTo(-6, 5); c.lineTo(-7, -2); c.lineTo(-1, -6); c.lineTo(6, -3); c.lineTo(7, 4); c.lineTo(2, 7);
        c.closePath();
        c.fillStyle = PAL.crumb; c.fill();
        c.strokeStyle = PAL.ink; c.lineWidth = 2.4; c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.55)';
        c.beginPath(); c.arc(-2, -2, 2, 0, U.TAU); c.fill();
        c.restore();
      } else if (pk.type === 'dew') {
        c.save();
        c.translate(x, y);
        c.scale(bob, bob);
        c.beginPath();
        c.moveTo(0, -10);
        c.bezierCurveTo(8, -2, 9, 5, 0, 9);
        c.bezierCurveTo(-9, 5, -8, -2, 0, -10);
        c.closePath();
        c.fillStyle = PAL.dew; c.fill();
        c.strokeStyle = PAL.ink; c.lineWidth = 2.5; c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.65)';
        c.beginPath(); c.ellipse(-3, -2, 2.4, 3.4, -0.4, 0, U.TAU); c.fill();
        c.restore();
      } else {
        c.save();
        c.translate(x, y);
        c.scale(bob, bob);
        c.fillStyle = '#5c4630';
        c.beginPath(); c.arc(0, 2, 13, 0, U.TAU); c.fill();
        c.strokeStyle = PAL.ink; c.lineWidth = 3; c.stroke();
        c.fillStyle = '#7a5c3a';
        c.beginPath(); c.arc(0, -8, 12, Math.PI, 0); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = PAL.gold;
        c.beginPath(); c.arc(0, -14, 3, 0, U.TAU); c.fill();
        c.restore();
      }
    }
  },

  enemies(w, alpha) {
    const c = Gfx.ctx;
    for (const e of w.pools.enemy.items) {
      if (!e.alive) continue;
      if (!Gfx.isVisible(e.x, e.y, e.r + 140)) continue;
      const x = U.lerp(e.px, e.x, alpha);
      const y = U.lerp(e.py, e.y, alpha);
      const blink = e.blink / 0.12;
      const lookX = Math.cos(e.aim), lookY = Math.sin(e.aim);

      if (e.behavior === 'burrower' && e.burrowState === 1) continue;
      if (e.boss && e.invuln > 0) {
        c.save();
        c.globalAlpha = 0.5;
        Gfx.circle(x, y, e.r * 2.1, null, PAL.danger, 5);
        c.restore();
      }

      // Elite aura.
      if (e.elite) {
        c.save();
        c.globalAlpha = 0.22 + Math.sin(w.time * 4 + e.uid) * 0.06;
        Gfx.circle(x, y, e.r * 1.9, e.eliteMod ? e.eliteMod.color : PAL.violet);
        c.restore();
      }
      // Shadow.
      c.save();
      c.globalAlpha = 0.3;
      Gfx.ellipse(x, y + e.r * 0.95, e.r * 0.95, e.r * 0.34, '#0a0a10');
      c.restore();

      // Tiny swarm bugs are by far the most numerous thing on screen. Their
      // art is cached once per look and blitted rotated toward movement.
      if (e.r <= 14 && !e.elite && !e.boss) {
        const spr = this.smallBugSprite(e);
        const sc = (e.scale || 1) * (e.r / 14);
        c.save();
        c.translate(x, y);
        c.rotate(e.aim + Math.PI / 2);
        c.scale(sc, sc);
        c.drawImage(spr, -32, -32);
        if (e.flash > 0) {
          c.globalAlpha = 0.5;
          c.fillStyle = '#ffffff';
          c.beginPath(); c.arc(0, 4, 15, 0, U.TAU); c.fill();
          c.globalAlpha = 1;
        }
        c.restore();
        if (e.explodes) {
          const t = 1 - U.clamp(e.fuse / (e.data.fuse || 1), 0, 1);
          c.save();
          c.globalAlpha = 0.6 + Math.sin(w.time * 30) * 0.3;
          Gfx.circle(x, y, e.r * (1 + t * 0.35), null, PAL.danger, 3);
          c.restore();
        }
        continue;
      }

      c.save();
      c.translate(x, y);
      const s = e.scale * (e.boss ? 1.35 : 1);
      c.scale(s, s);
      BugArt.draw(e.shape, e.r, e.color, e.accent, lookX, lookY, w.time * (e.boss ? 2 : 6) + e.wobble, {
        blink: blink, angry: e.elite || e.boss, mask: e.shape === 'assassin',
      });
      // Flash white for two frames on hit.
      if (e.flash > 0) {
        c.globalAlpha = 0.7;
        c.globalCompositeOperation = 'lighter';
        BugArt.draw(e.shape, e.r, '#ffffff', '#ffffff', lookX, lookY, w.time * 6 + e.wobble, { blink: blink, legs: false });
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = 1;
      }
      c.restore();

      // Elite crown.
      if (e.elite) {
        Gfx.icon('crown', x, y - e.r * 1.7, 22, e.eliteMod ? e.eliteMod.color : PAL.gold);
      }
      if (e.elite && e.hp < e.maxHp) {
        const wBar = e.r * 2;
        Gfx.rr(x - wBar / 2, y - e.r * 1.95, wBar, 6, 3, 'rgba(10,8,14,0.7)');
        Gfx.rr(x - wBar / 2, y - e.r * 1.95, wBar * U.clamp(e.hp / e.maxHp, 0, 1), 6, 3, PAL.violet);
      }
      if (e.explodes) {
        const t = 1 - U.clamp(e.fuse / (e.data.fuse || 1), 0, 1);
        c.save();
        c.globalAlpha = 0.6 + Math.sin(w.time * 30) * 0.3;
        Gfx.circle(x, y, e.r * (1 + t * 0.35), null, PAL.danger, 3);
        c.restore();
      }
      if (e.boss && e.invuln > 0) {
        c.save();
        c.globalAlpha = 0.25;
        Gfx.circle(x, y, e.r * 2.4, PAL.danger);
        c.restore();
      }
    }
  },

  smallBugSprite(e) {
    this._smallCache = this._smallCache || new Map();
    const key = e.shape + '|' + e.color + '|' + e.accent;
    let cv = this._smallCache.get(key);
    if (cv) return cv;
    cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d');
    g.translate(32, 32);
    const old = Gfx.ctx;
    // BugArt draws to Gfx.ctx, so temporarily point it at the cache canvas.
    Gfx.ctx = g;
    BugArt.draw(e.shape, 14, e.color, e.accent, 0, -1, 0, { blink: 0, mask: e.shape === 'assassin' });
    Gfx.ctx = old;
    this._smallCache.set(key, cv);
    return cv;
  },

  player(w, alpha) {
    const p = w.player;
    const c = Gfx.ctx;
    const x = U.lerp(p.px, p.x, alpha);
    const y = U.lerp(p.py, p.y, alpha);
    if (p.dead) {
      c.save();
      c.globalAlpha = 0.5;
      c.translate(x, y);
      c.rotate(0.6);
      BugArt.draw(w.char.look.shape, p.r, w.char.look.body, w.char.look.accent, 0, 0, w.time, { blink: 1, legs: false });
      c.restore();
      return;
    }
    const look = w.char.look;
    const blink = p.blink / 0.12;

    // Low-health and soft auras.
    if (p.soft > 0) {
      c.save();
      c.globalAlpha = 0.16 + Math.sin(w.time * 18) * 0.05;
      Gfx.circle(x, y, p.r + 22, PAL.danger);
      c.globalAlpha = 0.7;
      c.strokeStyle = PAL.danger; c.lineWidth = 3;
      c.setLineDash([6, 6]);
      c.beginPath(); c.arc(x, y, p.r + 20, w.time * 4, w.time * 4 + U.TAU); c.stroke();
      c.setLineDash([]);
      c.restore();
    }
    // Player-only glow so the eye never loses the hero.
    c.save();
    c.globalAlpha = 0.14;
    Gfx.circle(x, y, p.r + 26, PAL.hero);
    c.restore();

    // Shell ring: a plate for every pip, layered outward.
    if (p.shells.length) {
      for (let layer = 0; layer < p.shells.length; layer++) {
        const rem = p.shells[layer];
        const radius = p.r + 12 + layer * 7;
        const total = Math.max(1, p.pips);
        for (let i = 0; i < total; i++) {
          const a0 = (i / total) * U.TAU + w.time * 0.25 + layer * 0.4;
          const a1 = a0 + (U.TAU / total) * 0.62;
          c.save();
          c.globalAlpha = i < rem ? 0.95 : 0.22;
          c.strokeStyle = i < rem ? PAL.heroLt : '#6b5a4a';
          c.lineWidth = 5;
          c.lineCap = 'round';
          c.beginPath(); c.arc(x, y, radius, a0, a1); c.stroke();
          c.restore();
        }
      }
    }
    // Ecdysis progress arc.
    if (w.ecdysis > 0) {
      c.save();
      c.globalAlpha = 0.75;
      c.strokeStyle = PAL.crumb; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.arc(x, y, p.r + 34, -Math.PI / 2, -Math.PI / 2 + (w.ecdysis / 100) * U.TAU); c.stroke();
      c.restore();
    }

    c.save();
    c.globalAlpha = 0.32;
    Gfx.ellipse(x, y + p.r * 0.95, p.r * 1.05, p.r * 0.4, '#07070c');
    c.restore();

    c.save();
    c.translate(x, y);
    // Lean into movement + squash on start/stop.
    const lean = p.lean;
    const sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    const dirX = sp > 1 ? p.vx / sp : 0;
    const dirY = sp > 1 ? p.vy / sp : 0;
    c.rotate(lean * (dirX >= 0 ? 1 : -1) * 0.4);
    c.scale(1 + p.squash, 1 - p.squash * 0.7);
    if (p.invuln > 0) c.globalAlpha = 0.55 + Math.sin(w.time * 40) * 0.35;
    BugArt.draw(look.shape, p.r, p.flash > 0 ? '#fff' : look.body, look.accent, dirX, dirY, w.time * 1.4 + p.walkPhase, {
      blink: blink, angry: false, mask: look.mask,
      crown: false,
    });
    c.restore();

    // Bottle-cap helm.
    c.save();
    c.globalAlpha = 0.9;
    c.translate(x, y - p.r * 0.72);
    c.rotate(Math.sin(w.time * 1.7) * 0.04);
    c.fillStyle = '#c9d3da';
    c.beginPath(); c.arc(0, 0, p.r * 0.34, Math.PI, 0); c.closePath(); c.fill();
    c.strokeStyle = PAL.ink; c.lineWidth = 3; c.stroke();
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1.5;
    for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(i * 5, -2); c.lineTo(i * 5, -p.r * 0.28); c.stroke(); }
    c.restore();

    // The carried loadout orbits the hero, so the build is visible on the bug.
    if (w.weaponRuntime && w.weaponRuntime.length) {
      const n = w.weaponRuntime.length;
      for (let i = 0; i < n; i++) {
        const rt = w.weaponRuntime[i];
        const ang = -Math.PI / 2 + (i / n) * U.TAU + Math.sin(w.time * 1.3 + i * 1.7) * 0.05;
        const orbit = p.r + 50 + Math.sin(w.time * 2.2 + i) * 2;
        const wx = x + Math.cos(ang) * orbit;
        const wy = y + Math.sin(ang) * orbit;
        c.save();
        c.globalAlpha = p.invuln > 0 ? 0.6 : 0.92;
        Gfx.ellipse(wx, wy + 13, 11, 3.5, 'rgba(0,0,0,0.25)');
        UI.weaponArt(rt.def, wx, wy, 27);
        c.restore();
      }
    }

    // Dash afterimage streaks.
    if (p.dashing > 0) {
      c.save();
      c.globalAlpha = 0.22;
      for (let i = 1; i <= 3; i++) {
        Gfx.circle(x - p.dashDx * i * 26, y - p.dashDy * i * 26, p.r * (1 - i * 0.15), PAL.heroLt);
      }
      c.restore();
    }
  },

  projectiles(w, alpha) {
    const c = Gfx.ctx;
    const heavy = w.pools.projectile.count();
    this.enemyProjectiles(w, alpha);
    for (const pr of w.pools.projectile.items) {
      if (!pr.alive) continue;
      if (pr.owner === 2) continue; // drawn in one batched pass above
      const x = U.lerp(pr.px, pr.x, alpha);
      const y = U.lerp(pr.py, pr.y, alpha) - (pr.z || 0);
      if (!Gfx.isVisible(x, y, 40)) continue;
      // Player shot: bright core, ink rim, short trail.
      if ((pr.glow || pr.huge) && heavy < 700) {
        c.beginPath();
        c.moveTo(U.lerp(pr.px, pr.x, alpha) - Math.cos(pr.angle) * 18, U.lerp(pr.py, pr.y, alpha) - Math.sin(pr.angle) * 18);
        c.lineTo(x, y);
        c.strokeStyle = pr.color;
        c.lineWidth = pr.size * 1.4;
        c.lineCap = 'round';
        c.globalAlpha = 0.35;
        c.stroke();
        c.globalAlpha = 1;
      }
      if (pr.kind === 'boomerang') {
        c.save();
        c.translate(x, y);
        c.rotate(pr.angle + w.time * 14);
        c.fillStyle = pr.color;
        c.strokeStyle = PAL.ink; c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(-pr.size, 0);
        c.quadraticCurveTo(0, -pr.size * 1.3, pr.size, 0);
        c.quadraticCurveTo(0, -pr.size * 0.2, -pr.size, 0);
        c.closePath(); c.fill(); c.stroke();
        c.restore();
      } else if (pr.kind === 'lob' || pr.kind === 'mine') {
        c.save();
        c.translate(x, y);
        Gfx.circle(0, 0, pr.size, pr.color, PAL.ink, 2.5);
        Gfx.circle(-pr.size * 0.25, -pr.size * 0.3, pr.size * 0.3, 'rgba(255,255,255,0.6)');
        c.restore();
      } else {
        const spr = this.shotSprite(false, pr.color);
        const d = pr.size * (64 / 14);
        c.drawImage(spr, x - d / 2, y - d / 2, d, d);
      }
    }
  },

  /* Enemy bullets share one colour and one shape, so they are drawn as a few
     big paths: halo, body, highlight, colourblind cross. This keeps bullet-hell
     bosses cheap even when the screen is full of them. */
  enemyProjectiles(w, alpha) {
    const c = Gfx.ctx;
    const list = w.pools.projectile.items;
    c.save();
    c.globalAlpha = 0.28;
    c.fillStyle = PAL.danger;
    c.beginPath();
    for (const pr of list) {
      if (!pr.alive || pr.owner !== 2) continue;
      const x = U.lerp(pr.px, pr.x, alpha);
      const y = U.lerp(pr.py, pr.y, alpha);
      if (!Gfx.isVisible(x, y, 40)) continue;
      c.moveTo(x + pr.size * 2.1, y);
      c.arc(x, y, pr.size * 2.1, 0, U.TAU);
    }
    c.fill();
    c.globalAlpha = 1;
    c.beginPath();
    for (const pr of list) {
      if (!pr.alive || pr.owner !== 2) continue;
      const x = U.lerp(pr.px, pr.x, alpha);
      const y = U.lerp(pr.py, pr.y, alpha);
      if (!Gfx.isVisible(x, y, 40)) continue;
      const s = pr.size + 2;
      c.moveTo(x, y - s); c.lineTo(x + s, y); c.lineTo(x, y + s); c.lineTo(x - s, y); c.closePath();
    }
    c.fillStyle = PAL.danger;
    c.fill();
    c.strokeStyle = PAL.ink;
    c.lineWidth = 2.5;
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.85)';
    c.beginPath();
    for (const pr of list) {
      if (!pr.alive || pr.owner !== 2) continue;
      const x = U.lerp(pr.px, pr.x, alpha);
      const y = U.lerp(pr.py, pr.y, alpha);
      if (!Gfx.isVisible(x, y, 40)) continue;
      const r = (pr.size + 2) * 0.3;
      c.moveTo(x + r, y);
      c.arc(x, y, r, 0, U.TAU);
    }
    c.fill();
    if (Save.settings.colorblind) {
      c.strokeStyle = '#ffffff';
      c.lineWidth = 2;
      c.beginPath();
      for (const pr of list) {
        if (!pr.alive || pr.owner !== 2) continue;
        const x = U.lerp(pr.px, pr.x, alpha);
        const y = U.lerp(pr.py, pr.y, alpha);
        if (!Gfx.isVisible(x, y, 40)) continue;
        const s = (pr.size + 2) * 0.9;
        c.moveTo(x - s, y); c.lineTo(x + s, y); c.moveTo(x, y - s); c.lineTo(x, y + s);
      }
      c.stroke();
    }
    c.restore();
  },

  /* Cache the two commonest projectile looks. A thousand individually
     stroked paths is the single most expensive thing on a busy screen;
     blitting a prepared sticker keeps the same art at a fraction of the cost. */
  shotSprite(enemy, color) {
    this._shotCache = this._shotCache || new Map();
    const key = (enemy ? 'e:' : 'p:') + color;
    let cv = this._shotCache.get(key);
    if (cv) return cv;
    cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d');
    g.translate(32, 32);
    if (enemy) {
      g.globalAlpha = 0.28;
      g.fillStyle = PAL.danger;
      g.beginPath(); g.arc(0, 0, 26, 0, U.TAU); g.fill();
      g.globalAlpha = 1;
      g.beginPath();
      g.moveTo(0, -15); g.lineTo(15, 0); g.lineTo(0, 15); g.lineTo(-15, 0); g.closePath();
      g.fillStyle = PAL.danger; g.fill();
      g.strokeStyle = PAL.ink; g.lineWidth = 3; g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.beginPath(); g.arc(0, 0, 4.5, 0, U.TAU); g.fill();
    } else {
      g.globalAlpha = 0.2;
      g.fillStyle = color;
      g.beginPath(); g.arc(0, 0, 28, 0, U.TAU); g.fill();
      g.globalAlpha = 1;
      g.beginPath(); g.arc(0, 0, 14, 0, U.TAU);
      g.fillStyle = color; g.fill();
      g.strokeStyle = PAL.ink; g.lineWidth = 3; g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.8)';
      g.beginPath(); g.arc(-4, -4, 4.8, 0, U.TAU); g.fill();
    }
    this._shotCache.set(key, cv);
    return cv;
  },

  particles(w, alpha) {
    const c = Gfx.ctx;
    for (const pt of w.pools.particle.items) {
      if (!pt.alive) continue;
      if (!Gfx.isVisible(pt.x, pt.y, 30)) continue;
      const x = U.lerp(pt.px, pt.x, alpha);
      const y = U.lerp(pt.py, pt.y, alpha);
      const life = pt.life / pt.maxLife;
      c.save();
      c.globalAlpha = U.clamp(life, 0, 1) * pt.alpha;
      c.fillStyle = pt.color;
      if (pt.type === 'shard') {
        c.translate(x, y);
        c.rotate(pt.rot);
        const s = pt.size;
        c.beginPath(); c.moveTo(-s, -s * 0.6); c.lineTo(s, 0); c.lineTo(-s * 0.4, s * 0.9); c.closePath(); c.fill();
      } else if (pt.type === 'spark') {
        c.strokeStyle = pt.color;
        c.lineWidth = Math.max(1, pt.size * 0.5);
        c.beginPath(); c.moveTo(x, y); c.lineTo(x - pt.vx * 0.03, y - pt.vy * 0.03); c.stroke();
      } else if (pt.type === 'ring') {
        c.strokeStyle = pt.color;
        c.lineWidth = Math.max(1, pt.size * 0.4);
        c.beginPath(); c.arc(x, y, pt.size * (1.4 - life), 0, U.TAU); c.stroke();
      } else {
        c.beginPath(); c.arc(x, y, pt.size * (0.4 + life * 0.8), 0, U.TAU); c.fill();
      }
      c.restore();
    }
  },

  fx(w, alpha) {
    const c = Gfx.ctx;
    for (const f of w.pools.fx.items) {
      if (!f.alive) continue;
      const t = U.clamp(f.life / f.maxLife, 0, 1);
      const x = f.type === 'spin' ? f.x : f.x;
      if (!Gfx.isVisible(x, f.y, f.radius + 80)) continue;
      c.save();
      if (f.type === 'swing') {
        c.globalAlpha = t * 0.5;
        c.fillStyle = f.color;
        c.beginPath();
        c.moveTo(f.x, f.y);
        c.arc(f.x, f.y, f.radius, f.angle - f.arc / 2, f.angle + f.arc / 2);
        c.closePath();
        c.fill();
        c.globalAlpha = t;
        c.strokeStyle = f.color;
        c.lineWidth = 3;
        c.beginPath(); c.arc(f.x, f.y, f.radius * 0.92, f.angle - f.arc / 2, f.angle + f.arc / 2); c.stroke();
      } else if (f.type === 'thrust') {
        c.globalAlpha = t * 0.8;
        c.translate(f.x, f.y);
        c.rotate(f.angle);
        c.fillStyle = f.color;
        c.beginPath();
        c.moveTo(0, -f.width * 0.5);
        c.lineTo(f.radius * 0.7, -f.width * 0.22);
        c.lineTo(f.radius, 0);
        c.lineTo(f.radius * 0.7, f.width * 0.22);
        c.lineTo(0, f.width * 0.5);
        c.closePath(); c.fill();
        c.strokeStyle = PAL.cream;
        c.globalAlpha = t * 0.8;
        c.lineWidth = 2;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(f.radius, 0); c.stroke();
      } else if (f.type === 'explosion') {
        const prog = 1 - t;
        c.globalAlpha = t * 0.55;
        c.fillStyle = f.color;
        c.beginPath(); c.arc(f.x, f.y, f.radius * (0.4 + prog * 0.7), 0, U.TAU); c.fill();
        c.globalAlpha = t;
        c.strokeStyle = f.color;
        c.lineWidth = f.width * t;
        c.beginPath(); c.arc(f.x, f.y, f.radius * (0.5 + prog * 0.6), 0, U.TAU); c.stroke();
      } else if (f.type === 'ring') {
        c.globalAlpha = t * 0.85;
        c.strokeStyle = f.color;
        c.lineWidth = Math.max(1, f.width * t);
        c.beginPath(); c.arc(f.x, f.y, f.radius * (1 - t * 0.85), 0, U.TAU); c.stroke();
      } else if (f.type === 'chain') {
        c.globalAlpha = t;
        c.strokeStyle = f.color;
        c.lineWidth = f.width;
        c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(f.x, f.y);
        const segs = 4;
        for (let i = 1; i <= segs; i++) {
          const k = i / segs;
          const nx = U.lerp(f.x, f.x2, k) + (i < segs ? Math.sin(f.seed + i * 2.1) * 14 : 0);
          const ny = U.lerp(f.y, f.y2, k) + (i < segs ? Math.cos(f.seed + i * 1.7) * 14 : 0);
          c.lineTo(nx, ny);
        }
        c.stroke();
        c.strokeStyle = '#fff';
        c.globalAlpha = t * 0.6;
        c.lineWidth = Math.max(1, f.width * 0.4);
        c.stroke();
      } else if (f.type === 'spin') {
        c.globalAlpha = t * 0.5;
        c.strokeStyle = f.color;
        c.lineWidth = 6;
        for (let i = 0; i < 3; i++) {
          const a0 = w.time * 14 + (i / 3) * U.TAU;
          c.beginPath(); c.arc(f.x, f.y, f.radius * 0.9, a0, a0 + 0.8); c.stroke();
          c.beginPath(); c.arc(f.x, f.y, f.radius * 0.9, a0 + Math.PI, a0 + Math.PI + 0.8); c.stroke();
        }
      }
      c.restore();
    }
  },

  damageTexts(w, alpha) {
    const c = Gfx.ctx;
    for (const t of w.pools.text.items) {
      if (!t.alive) continue;
      const x = U.lerp(t.px, t.x, alpha);
      const y = U.lerp(t.py, t.y, alpha);
      if (!Gfx.isVisible(x, y, 60)) continue;
      const life = t.life / t.maxLife;
      const pop = Math.min(1, (1 - life) * 8);
      const scale = (0.5 + U.easeOutBack(pop) * 0.5) * t.scale;
      c.save();
      c.globalAlpha = Math.min(1, life * 2.2);
      if (t.crit) {
        c.translate(Math.sin(w.time * 70) * 2, 0);
      }
      c.translate(x, y);
      c.scale(scale, scale);
      c.font = '900 ' + t.size + 'px ' + Gfx.fontStack;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.strokeStyle = PAL.ink;
      c.lineWidth = t.crit ? 7 : 5;
      c.strokeText(t.text, 0, 0);
      c.fillStyle = t.color;
      c.fillText(t.text, 0, 0);
      if (t.crit) {
        c.fillStyle = 'rgba(255,255,255,0.35)';
        c.fillText(t.text, -1, -2);
      }
      c.restore();
    }
  },

  screenEffects(w) {
    const c = Gfx.ctx;
    const p = w.player;
    // Vignette keeps focus central.
    if (!this.vignette) {
      this.vignette = Gfx.cache('vignette', Config.W, Config.H, (g, W, H) => {
        const gr = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.78);
        gr.addColorStop(0, 'rgba(6,8,10,0)');
        gr.addColorStop(0.7, 'rgba(6,8,10,0.18)');
        gr.addColorStop(1, 'rgba(4,5,8,0.62)');
        g.fillStyle = gr;
        g.fillRect(0, 0, W, H);
      });
    }
    c.drawImage(this.vignette, 0, 0);

    const hurt = Math.max(p.hurtTimer / 0.5, 0);
    const low = p.hp / p.maxHp < 0.3 && !p.dead ? 0.35 + Math.sin(w.time * 6) * 0.18 : 0;
    const pulse = Math.max(hurt * 0.75, low);
    if (pulse > 0.01) {
      if (!this.redVignette) {
        this.redVignette = Gfx.cache('redvig', Config.W, Config.H, (g, W, H) => {
          const gr = g.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.7);
          gr.addColorStop(0, 'rgba(255,40,60,0)');
          gr.addColorStop(1, 'rgba(255,30,50,0.8)');
          g.fillStyle = gr;
          g.fillRect(0, 0, W, H);
        });
      }
      c.save();
      c.globalAlpha = pulse;
      c.drawImage(this.redVignette, 0, 0);
      c.restore();
    }
    if (p.soft > 0 && !Save.settings.reduceFx) {
      c.save();
      c.globalAlpha = 0.05;
      c.fillStyle = PAL.danger;
      c.fillRect(0, 0, Config.W, Config.H);
      c.restore();
    }
  },
};
