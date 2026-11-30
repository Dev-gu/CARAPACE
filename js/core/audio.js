/* CARAPACE — synthesized audio.
   No files. Oscillators + noise through a compressor. Every repeated sound
   gets small pitch/volume jitter, and each sound type is voice-limited so a
   screen full of hits never turns into white noise. Music is a generative
   loop with a calm menu mode and an intensity layer for late waves/bosses. */
'use strict';

const Audio = {
  ctx: null,
  master: null,
  musicGain: null,
  sfxGain: null,
  comp: null,
  noiseBuf: null,
  started: false,
  voices: {},
  lastPlayed: {},
  intensity: 0,
  targetIntensity: 0,
  mode: 'menu',
  musicTimer: 0,
  step: 0,
  nextNoteTime: 0,
  tempo: 104,
  musicOn: true,

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch (e) { return; }
    this.comp = this.ctx.createDynamicsCompressor();
    this.comp.threshold.value = -16;
    this.comp.knee.value = 22;
    this.comp.ratio.value = 6;
    this.comp.attack.value = 0.004;
    this.comp.release.value = 0.18;

    this.master = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.musicGain.connect(this.master);
    this.sfxGain.connect(this.master);
    this.master.connect(this.comp);
    this.comp.connect(this.ctx.destination);

    // Two seconds of white noise, reused for every noisy sound.
    const len = this.ctx.sampleRate * 2;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    this.applyVolumes();
    this.started = true;
    this.nextNoteTime = this.ctx.currentTime + 0.1;
  },

  resume() {
    if (!this.started) this.init();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },

  applyVolumes() {
    if (!this.ctx) return;
    const s = Save.settings;
    this.master.gain.value = s.master;
    this.sfxGain.gain.value = s.sfx;
    this.musicGain.gain.value = s.music * 0.55;
  },

  setMode(mode) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.step = 0;
    this.nextNoteTime = this.ctx ? this.ctx.currentTime + 0.05 : 0;
    this.targetIntensity = mode === 'boss' ? 1 : mode === 'wave' ? 0.35 : 0;
  },

  noise(dur, gain, filterType, freq, q) {
    if (!this.ctx) return null;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = filterType || 'bandpass';
    f.frequency.value = freq || 1200;
    f.Q.value = q || 0.7;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(f); f.connect(g);
    return { src, g, f, dur };
  },

  env(gainNode, t0, attack, hold, release, peak) {
    const p = gainNode.gain;
    p.cancelScheduledValues(t0);
    p.setValueAtTime(0.0001, t0);
    p.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
    p.setValueAtTime(Math.max(0.0002, peak), t0 + attack + hold);
    p.exponentialRampToValueAtTime(0.0001, t0 + attack + hold + release);
  },

  tone(type, f0, f1, dur, gain, when, dest) {
    if (!this.ctx) return;
    const t0 = when || this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f0), t0);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    const g = this.ctx.createGain();
    this.env(g, t0, Math.min(0.02, dur * 0.2), dur * 0.35, dur * 0.6, gain);
    o.connect(g);
    g.connect(dest || this.sfxGain);
    o.start(t0);
    o.stop(t0 + dur + 0.03);
  },

  burst(freq, q, dur, gain, type) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const n = this.noise(dur, 1, type || 'bandpass', freq, q);
    if (!n) return;
    n.g.gain.setValueAtTime(0.0001, t0);
    n.g.gain.exponentialRampToValueAtTime(gain, t0 + 0.004);
    n.g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    n.src.start(t0);
    n.src.stop(t0 + dur + 0.02);
    n.src.connect(n.f);
    n.f.connect(n.g);
    n.g.connect(this.sfxGain);
  },

  canPlay(name, minGap, maxVoices) {
    if (!this.ctx) return false;
    const t = this.ctx.currentTime;
    if (this.lastPlayed[name] && t - this.lastPlayed[name] < minGap) return false;
    if ((this.voices[name] || 0) >= maxVoices) return false;
    this.lastPlayed[name] = t;
    this.voices[name] = (this.voices[name] || 0) + 1;
    const dur = 0.6;
    setTimeout(() => { this.voices[name] = Math.max(0, (this.voices[name] || 1) - 1); }, dur * 1000);
    return true;
  },

  sfx(name, opt) {
    if (!this.started || !this.ctx) return;
    if (this.ctx.state === 'suspended') return;
    opt = opt || {};
    // Volume & pitch variation keep repetition from becoming grating.
    const jitter = 0.94 + Math.random() * 0.12;
    const vol = (opt.vol === undefined ? 1 : opt.vol);
    const t = this.ctx.currentTime;
    const pitch = (opt.pitch || 1) * jitter;

    switch (name) {
      case 'thrust':
        if (!this.canPlay('thrust', 0.03, 6)) return;
        this.tone('triangle', 720 * pitch, 240 * pitch, 0.09, 0.12 * vol);
        this.burst(2200, 1.4, 0.05, 0.06 * vol);
        break;
      case 'swing':
        if (!this.canPlay('swing', 0.04, 5)) return;
        this.burst(700 * pitch, 0.8, 0.14, 0.1 * vol, 'bandpass');
        this.tone('sine', 300 * pitch, 140 * pitch, 0.1, 0.05 * vol);
        break;
      case 'shot':
        if (!this.canPlay('shot', 0.025, 7)) return;
        this.tone('square', 880 * pitch, 320 * pitch, 0.07, 0.055 * vol);
        this.burst(3000, 2, 0.03, 0.03 * vol);
        break;
      case 'spread':
        if (!this.canPlay('spread', 0.04, 5)) return;
        this.tone('square', 640 * pitch, 260 * pitch, 0.1, 0.05 * vol);
        this.burst(1800, 0.9, 0.08, 0.05 * vol);
        break;
      case 'heavy':
        if (!this.canPlay('heavy', 0.06, 4)) return;
        this.tone('sawtooth', 180 * pitch, 70 * pitch, 0.16, 0.1 * vol);
        this.burst(420, 0.6, 0.16, 0.11 * vol);
        break;
      case 'magic':
        if (!this.canPlay('magic', 0.05, 5)) return;
        this.tone('sine', 520 * pitch, 980 * pitch, 0.16, 0.07 * vol);
        this.tone('triangle', 780 * pitch, 1300 * pitch, 0.12, 0.03 * vol);
        break;
      case 'support':
        if (!this.canPlay('support', 0.08, 3)) return;
        this.tone('sine', 420 * pitch, 620 * pitch, 0.2, 0.07 * vol);
        break;
      case 'hit':
        if (!this.canPlay('hit', 0.012, 8)) return;
        this.burst(1400 * pitch, 1.1, 0.055, 0.075 * vol);
        this.tone('triangle', 220 * pitch, 120, 0.045, 0.04 * vol);
        break;
      case 'crit':
        if (!this.canPlay('crit', 0.04, 5)) return;
        this.tone('triangle', 1400 * pitch, 600, 0.1, 0.09 * vol);
        this.burst(4200, 2, 0.08, 0.06 * vol);
        break;
      case 'kill':
        if (!this.canPlay('kill', 0.02, 6)) return;
        this.tone('sine', 300 * pitch, 120 * pitch, 0.11, 0.055 * vol);
        this.burst(900, 0.7, 0.09, 0.05 * vol);
        break;
      case 'killBig':
        if (!this.canPlay('killBig', 0.05, 4)) return;
        this.tone('sawtooth', 200 * pitch, 60, 0.3, 0.1 * vol);
        this.burst(500, 0.5, 0.3, 0.12 * vol);
        break;
      case 'pickup':
        if (!this.canPlay('pickup', 0.008, 10)) return;
        this.tone('sine', (760 + (opt.step || 0) * 55) * jitter, (980 + (opt.step || 0) * 55), 0.07, 0.05 * vol);
        break;
      case 'heal':
        if (!this.canPlay('heal', 0.1, 2)) return;
        this.tone('sine', 520, 780, 0.18, 0.09 * vol);
        this.tone('sine', 780, 1040, 0.22, 0.05 * vol);
        break;
      case 'hurt':
        if (!this.canPlay('hurt', 0.12, 3)) return;
        this.tone('sawtooth', 220 * pitch, 80, 0.22, 0.12 * vol);
        this.burst(380, 0.5, 0.18, 0.1 * vol);
        break;
      case 'dash':
        if (!this.canPlay('dash', 0.1, 3)) return;
        this.burst(1200, 0.7, 0.18, 0.14 * vol, 'highpass');
        this.tone('sine', 480, 900, 0.14, 0.05 * vol);
        break;
      case 'shellBreak':
        if (!this.canPlay('shellBreak', 0.08, 3)) return;
        this.burst(2600, 1.4, 0.14, 0.12 * vol);
        this.tone('triangle', 900, 260, 0.2, 0.1 * vol);
        break;
      case 'explode':
        if (!this.canPlay('explode', 0.05, 4)) return;
        this.tone('sawtooth', 120, 44, 0.34, 0.14 * vol);
        this.burst(260, 0.4, 0.34, 0.2 * vol);
        break;
      case 'levelup':
        this.tone('sine', 523, 523, 0.12, 0.12);
        this.tone('sine', 659, 659, 0.12, 0.12);
        this.tone('sine', 784, 784, 0.14, 0.12);
        this.tone('sine', 1046, 1046, 0.3, 0.14);
        break;
      case 'waveStart':
        this.tone('triangle', 196, 196, 0.18, 0.1);
        this.tone('triangle', 294, 294, 0.22, 0.1);
        break;
      case 'waveClear':
        this.tone('triangle', 392, 392, 0.14, 0.1);
        this.tone('triangle', 523, 523, 0.14, 0.1);
        this.tone('triangle', 659, 659, 0.18, 0.1);
        this.tone('sine', 784, 784, 0.4, 0.1);
        this.burst(3200, 2, 0.3, 0.04);
        break;
      case 'buy':
        if (!this.canPlay('buy', 0.05, 3)) return;
        this.tone('triangle', 660, 880, 0.1, 0.1 * vol);
        this.tone('sine', 1320, 1320, 0.12, 0.05 * vol);
        break;
      case 'sell':
        this.tone('triangle', 440, 300, 0.12, 0.08 * vol);
        break;
      case 'reroll':
        this.burst(2200, 0.8, 0.1, 0.07 * vol);
        this.tone('square', 520, 700, 0.08, 0.04 * vol);
        break;
      case 'combine':
        this.tone('sine', 440, 880, 0.18, 0.09 * vol);
        this.tone('sine', 660, 1320, 0.22, 0.07 * vol);
        this.tone('triangle', 1100, 1600, 0.26, 0.05 * vol);
        break;
      case 'deny':
        this.tone('square', 180, 140, 0.12, 0.07 * vol);
        break;
      case 'hover':
        if (!this.canPlay('hover', 0.05, 2)) return;
        this.tone('sine', 900, 900, 0.03, 0.025 * vol);
        break;
      case 'click':
        if (!this.canPlay('click', 0.03, 3)) return;
        this.tone('square', 520, 380, 0.05, 0.045 * vol);
        this.tone('sine', 1040, 780, 0.05, 0.025 * vol);
        break;
      case 'bossRoar':
        this.tone('sawtooth', 90, 55, 1.1, 0.18);
        this.tone('sawtooth', 46, 38, 1.2, 0.16);
        this.burst(180, 0.4, 1.0, 0.14);
        break;
      case 'heartbeat':
        if (!this.canPlay('heartbeat', 0.4, 1)) return;
        this.tone('sine', 70, 50, 0.12, 0.14);
        this.tone('sine', 62, 44, 0.16, 0.09);
        break;
      case 'shield':
        this.tone('triangle', 640, 940, 0.18, 0.07 * vol);
        break;
      case 'achievement':
        this.tone('sine', 784, 784, 0.12, 0.1);
        this.tone('sine', 988, 988, 0.12, 0.1);
        this.tone('sine', 1318, 1318, 0.4, 0.12);
        break;
      case 'tick':
        this.tone('square', 1200 + (opt.step || 0) * 40, 1400, 0.02, 0.02 * vol);
        break;
      default:
        this.tone('sine', 440, 220, 0.1, 0.05 * vol);
    }
    if (t && opt.echo) this.burst(opt.echo, 1, 0.2, 0.03);
  },

  /* ---------------------------------------------------------------------
     Music: a seven-step chord loop with a plucked arpeggio, sub bass, and a
     soft hat. Menu mode drops the drums and slows the feel. Everything is
     scheduled from a lookahead window so looping stays seamless.
     --------------------------------------------------------------------- */
  chords: [
    [110.0, 130.81, 164.81],  // A minor
    [87.31, 130.81, 174.61],  // F
    [98.0, 146.83, 196.0],    // G
    [110.0, 164.81, 220.0],   // Am
    [130.81, 164.81, 196.0],  // C
    [87.31, 130.81, 174.61],  // F
    [98.0, 123.47, 146.83],   // G
    [82.41, 110.0, 164.81],   // Em
  ],

  tick() {
    if (!this.ctx || !this.started) return;
    this.intensity = U.damp(this.intensity, this.targetIntensity, 0.8, 1 / 60);
    if (this.mode === 'silent') return;
    const now = this.ctx.currentTime;
    const stepDur = 60 / this.tempo / 2; // eighth notes
    if (this.nextNoteTime < now) this.nextNoteTime = now + 0.02;

    while (this.nextNoteTime < now + 0.25) {
      const t = this.nextNoteTime;
      const s = this.step % 32;
      const bar = Math.floor(s / 4) % this.chords.length;
      const chord = this.chords[bar];
      const menu = this.mode === 'menu';

      // Bass on the downbeats.
      if (s % 4 === 0) {
        const root = chord[0] / 2;
        this.musicTone('triangle', root, root, 0.34, menu ? 0.06 : 0.1, t);
      }
      // Plucked arpeggio; denser in waves.
      const arpMask = menu ? [0, 6] : [0, 2, 4, 6, 9, 12];
      if (arpMask.includes(s % 16)) {
        const note = chord[(s / 2 | 0) % chord.length] * (menu ? 2 : 4);
        this.musicTone('sine', note, note, 0.22, menu ? 0.022 : 0.03, t);
        this.musicTone('triangle', note * 2, note * 2, 0.1, 0.008, t);
      }
      // Drums only in wave/boss modes, and only above a little intensity.
      if (!menu && this.intensity > 0.05) {
        if (s % 8 === 0) this.musicNoise(160, 0.05 * this.intensity, 0.07, t);      // kick-ish thump
        if (s % 8 === 4) this.musicNoise(2600, 0.016 * this.intensity, 0.04, t);    // hat
        if (s === 14 || s === 30) this.musicNoise(900, 0.022 * this.intensity, 0.09, t); // snare
      }
      // Boss layer: a tense upper pedal every four bars.
      if (this.mode === 'boss' && s % 16 === 8) {
        this.musicTone('sawtooth', 220, 220, 0.6, 0.012, t);
      }

      this.nextNoteTime += stepDur;
      this.step++;
    }
  },

  musicTone(type, f0, f1, dur, gain, t) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.musicGain);
    o.start(t);
    o.stop(t + dur + 0.02);
  },

  musicNoise(freq, gain, dur, t) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = 0.9;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.musicGain);
    src.start(t);
    src.stop(t + dur + 0.02);
  },
};
