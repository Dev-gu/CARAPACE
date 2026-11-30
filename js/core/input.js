/* CARAPACE — input.
   Keyboard held-state is tracked independently of OS key repeat. Movement is
   built from every held direction key, normalised, and blended with a gamepad
   left stick using a radial deadzone. All edges are consumed once per frame. */
'use strict';

const Input = {
  canvas: null,
  keys: new Set(),
  pressedCodes: new Set(),
  releasedCodes: new Set(),
  mouse: { x: 0, y: 0, px: 0, py: 0, down: false, pressed: false, released: false, wheel: 0, inside: false },
  pad: { connected: false, index: -1, buttons: [], prev: [], axes: [0, 0], lx: 0, ly: 0 },
  capturing: null,       // callback while rebinding
  captureAction: null,   // action name while rebinding
  anyKeyPressed: false,
  lastInputWasPad: false,
  typed: '',

  init(canvas) {
    this.canvas = canvas;

    window.addEventListener('keydown', (e) => {
      // Never let space/arrows scroll the page under the game.
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
      if (this.capturing) {
        if (e.code === 'Escape') {
          const cb = this.capturing;
          this.capturing = null;
          const act = this.captureAction;
          this.captureAction = null;
          cb(null, act);
          return;
        }
        const cb = this.capturing;
        const act = this.captureAction;
        this.capturing = null;
        this.captureAction = null;
        cb(e.code, act);
        this.keys.delete(e.code);
        return;
      }
      if (e.repeat) return;
      this.anyKeyPressed = true;
      this.lastInputWasPad = false;
      if (e.key && e.key.length === 1 && this.typed.length < 24) this.typed += e.key;
      if (e.code === 'Backspace') this.typed = this.typed.slice(0, -1);
      this.keys.add(e.code);
      this.pressedCodes.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      this.releasedCodes.add(e.code);
      if (this.capturing) return;
    });

    // Clearing focus keys avoids the classic "keeps running after alt-tab".
    window.addEventListener('blur', () => {
      this.clear();
    });

    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
      this.mouse.inside = true;
    });
    canvas.addEventListener('mouseleave', () => { this.mouse.inside = false; });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) { this.mouse.down = true; this.mouse.pressed = true; this.anyKeyPressed = true; this.lastInputWasPad = false; }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) { this.mouse.down = false; this.mouse.released = true; }
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => { this.mouse.wheel += e.deltaY; e.preventDefault(); }, { passive: false });

    window.addEventListener('gamepadconnected', (e) => {
      if (!this.pad.connected) this.pad.index = e.gamepad.index;
    });
    window.addEventListener('gamepaddisconnected', () => {
      if (e.gamepad.index === this.pad.index) { this.pad.connected = false; this.pad.index = -1; }
    });

    window.addEventListener('touchstart', () => { this.anyKeyPressed = true; }, { passive: true });
  },

  clear() {
    this.keys.clear();
    this.pressedCodes.clear();
    this.releasedCodes.clear();
    this.mouse.down = false;
    this.pad.lx = 0; this.pad.ly = 0;
  },

  pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : null;
    let gp = null;
    if (pads) {
      if (this.pad.index >= 0 && pads[this.pad.index]) gp = pads[this.pad.index];
      else for (let i = 0; i < pads.length; i++) if (pads[i] && pads[i].connected) { gp = pads[i]; this.pad.index = i; break; }
    }
    if (!gp) { this.pad.connected = false; return; }
    this.pad.connected = true;
    this.pad.prev = this.pad.buttons;
    this.pad.buttons = gp.buttons.map((b) => b.pressed || b.value > 0.5);

    let lx = gp.axes[0] || 0, ly = gp.axes[1] || 0;
    const m = Math.sqrt(lx * lx + ly * ly);
    const dz = 0.2;
    if (m < dz) { lx = 0; ly = 0; }
    else {
      // Rescale past the deadzone so movement starts smoothly, not at 20%.
      const scaled = Math.min(1, (m - dz) / (1 - dz)) / m;
      lx *= scaled; ly *= scaled;
    }
    // D-pad overrides the stick when pressed.
    if (this.pad.buttons[14]) lx = -1;
    if (this.pad.buttons[15]) lx = 1;
    if (this.pad.buttons[12]) ly = -1;
    if (this.pad.buttons[13]) ly = 1;
    const lm = Math.sqrt(lx * lx + ly * ly);
    if (lm > 1) { lx /= lm; ly /= lm; }
    this.pad.axes[0] = lx;
    this.pad.axes[1] = ly;
    if (lm > 0.5) { this.lastInputWasPad = true; this.anyKeyPressed = true; }
  },

  padDown(index) {
    return !!(this.pad.buttons && this.pad.buttons[index]);
  },
  padPressed(index) {
    return this.padDown(index) && !(this.pad.prev && this.pad.prev[index]);
  },

  // A binding is satisfied by any of its keys.
  down(action) {
    if (action === 'confirm' && this.padPressed(0)) return true;
    if (action === 'back' && this.padPressed(1)) return true;
    if (action === 'pause' && this.padPressed(9)) return true;
    if (action === 'dash' && (this.padPressed(5) || this.padPressed(7))) return true;
    if (action === 'up' && (this.padPressed(12))) return true;
    if (action === 'down' && (this.padPressed(13))) return true;
    if (action === 'left' && (this.padPressed(14))) return true;
    if (action === 'right' && (this.padPressed(15))) return true;
    const keys = Save.settings.keys[action];
    if (!keys) return false;
    for (let i = 0; i < keys.length; i++) if (this.keys.has(keys[i])) return true;
    return false;
  },

  held(action) {
    const keys = Save.settings.keys[action];
    if (!keys) return false;
    for (let i = 0; i < keys.length; i++) if (this.keys.has(keys[i])) return true;
    return false;
  },

  // Edge-triggered. Keyboard edges persist for the frame and are cleared in endFrame.
  pressed(action) {
    if (action === 'confirm' && this.padPressed(0)) return true;
    if (action === 'back' && this.padPressed(1)) return true;
    if (action === 'pause' && this.padPressed(9)) return true;
    if (action === 'dash' && (this.padPressed(5) || this.padPressed(7))) return true;
    if (action === 'up' && this.padPressed(12)) return true;
    if (action === 'down' && this.padPressed(13)) return true;
    if (action === 'left' && this.padPressed(14)) return true;
    if (action === 'right' && this.padPressed(15)) return true;
    const keys = Save.settings.keys[action];
    if (!keys) return false;
    for (let i = 0; i < keys.length; i++) if (this.pressedCodes.has(keys[i])) return true;
    return false;
  },

  // Menu-only directional edges (gamepad d-pad + stick flick + keys).
  navPressed(dir) {
    const keys = Save.settings.keys[dir];
    if (keys) {
      for (let i = 0; i < keys.length; i++) if (this.pressedCodes.has(keys[i])) return true;
    }
    if (dir === 'up' && (this.padPressed(12) || this._stickEdge(-1, -1))) return true;
    if (dir === 'down' && (this.padPressed(13) || this._stickEdge(-1, 1))) return true;
    if (dir === 'left' && (this.padPressed(14) || this._stickEdge(0, -1))) return true;
    if (dir === 'right' && (this.padPressed(15) || this._stickEdge(0, 1))) return true;
    return false;
  },

  _stickEdge(axis, sign) {
    // Simple edge detection for stick navigation: only fire when it crosses out.
    this._stickPrev = this._stickPrev || { x: 0, y: 0, cool: 0 };
    const p = this._stickPrev;
    const x = this.pad.axes[0], y = this.pad.axes[1];
    const trig = (axis === -1)
      ? (sign < 0 ? y < -0.6 : y > 0.6)
      : (sign < 0 ? x < -0.6 : x > 0.6);
    const was = (axis === -1)
      ? (sign < 0 ? p.y < -0.6 : p.y > 0.6)
      : (sign < 0 ? p.x < -0.6 : p.x > 0.6);
    p.x = x; p.y = y;
    return trig && !was;
  },

  axis() {
    let x = 0, y = 0;
    if (this.held('left')) x -= 1;
    if (this.held('right')) x += 1;
    if (this.held('up')) y -= 1;
    if (this.held('down')) y += 1;
    const kl = Math.sqrt(x * x + y * y);
    if (kl > 0) {
      // Normalising diagonals prevents the classic 1.41x speed boost.
      return { x: x / kl, y: y / kl, mag: 1, pad: false };
    }
    const px = this.pad.axes[0], py = this.pad.axes[1];
    const pl = Math.sqrt(px * px + py * py);
    if (pl > 0.01) return { x: px / Math.max(1, pl), y: py / Math.max(1, pl), mag: Math.min(1, pl), pad: true };
    return { x: 0, y: 0, mag: 0, pad: false };
  },

  // Called at the end of every rendered frame.
  endFrame() {
    this.typed = '';
    this.pressedCodes.clear();
    this.releasedCodes.clear();
    this.mouse.pressed = false;
    this.mouse.released = false;
    this.mouse.wheel = 0;
    this.mouse.px = this.mouse.x;
    this.mouse.py = this.mouse.y;
    this.anyKeyPressed = false;
  },

  startCapture(action, cb) {
    this.captureAction = action;
    this.capturing = (code) => {
      if (code) {
        const current = (Save.settings.keys[action] || []).slice();
        const oldPrimary = current[0] || null;
        const backup = current.find((c) => c !== oldPrimary) || null;
        let displaced = null;
        // Remove the code from every other action so one key never does two jobs.
        // If that would leave an action with no key at all, it inherits the old
        // primary below, so rebinding can never make a control unusable.
        for (const a of Object.keys(Save.settings.keys)) {
          if (a === action) continue;
          const before = Save.settings.keys[a] || [];
          const after = before.filter((c) => c !== code);
          Save.settings.keys[a] = after;
          if (before.length > 0 && after.length === 0) displaced = a;
        }
        // Keep the backup binding visible and usable; only the main key changes.
        const next = [code];
        if (backup && backup !== code) next.push(backup);
        Save.settings.keys[action] = next;
        if (displaced && oldPrimary) Save.settings.keys[displaced] = [oldPrimary];
        Save.saveSettings();
      }
      this.captureAction = null;
      cb(code);
    };
  },

  keyName(code) {
    if (!code) return '—';
    const map = {
      Space: 'SPACE', Escape: 'ESC', Enter: 'ENTER', Backspace: 'BKSP', Tab: 'TAB',
      ShiftLeft: 'LSHIFT', ShiftRight: 'RSHIFT', ControlLeft: 'LCTRL',
      ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
      NumpadEnter: 'NUM ENTER',
    };
    if (map[code]) return map[code];
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    return code;
  },
};
