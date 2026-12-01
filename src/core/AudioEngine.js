// Áudio 100% procedural (Web Audio API): músicas originais do som automotivo, efeitos e ambiente.
// Nenhum arquivo de áudio externo — tudo é sintetizado em tempo real, livre de direitos autorais.

const mtof = (n) => 440 * Math.pow(2, (n - 69) / 12);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const TRACKS = [
  {
    name: 'Funk da Beira-Mar',
    short: 'FUNK',
    bpm: 130,
    kick: [0, 3, 6, 10, 16, 19, 22, 26],
    clap: [4, 12, 20, 28],
    tom: { 7: 196, 13: 165, 23: 196, 29: 147, 31: 131 },
    hat: 'even',
    bass808: { 0: 36, 3: 36, 6: 39, 10: 34, 16: 36, 19: 36, 22: 41, 26: 39 },
    stab: { 0: [60, 63, 67], 16: [56, 60, 63] },
    lead: { 8: 72, 10: 70, 11: 67, 12: 70, 14: 72, 24: 75, 25: 74, 26: 72, 28: 70, 30: 67 },
    leadType: 'square',
  },
  {
    name: 'Vanerão Eletrônico',
    short: 'VANERA',
    bpm: 146,
    kick: [0, 4, 8, 12, 16, 20, 24, 28],
    clap: [8, 24],
    hat: 'off',
    bass: { 0: 43, 6: 50, 8: 43, 14: 50, 16: 38, 22: 45, 24: 38, 30: 45 },
    chords: {
      2: [55, 59, 62], 6: [55, 59, 62], 10: [55, 59, 62], 14: [55, 59, 62],
      18: [54, 57, 62], 22: [54, 57, 62], 26: [54, 57, 62], 30: [54, 57, 62],
    },
    accordion: {
      0: 67, 2: 71, 4: 74, 6: 71, 8: 72, 10: 74, 12: 76, 14: 74,
      16: 74, 18: 72, 20: 71, 22: 69, 24: 66, 26: 69, 28: 72, 30: 71,
    },
  },
  {
    name: 'Bandinha do Stein (Polca)',
    short: 'POLCA',
    bpm: 120,
    kick: [0, 8, 16, 24],
    clap: [4, 12, 20, 28],
    hat: 'none',
    tuba: { 0: 36, 4: 31, 8: 36, 12: 31, 16: 29, 20: 36, 24: 31, 28: 38 },
    chords: {
      2: [60, 64, 67], 6: [60, 64, 67], 10: [60, 64, 67], 14: [60, 64, 67],
      18: [60, 65, 69], 22: [60, 65, 69], 26: [59, 62, 67], 30: [59, 62, 67],
    },
    trumpet: { 0: 72, 2: 72, 4: 76, 6: 79, 8: 79, 10: 76, 12: 74, 14: 72, 16: 77, 18: 77, 20: 76, 22: 74, 24: 72, 26: 71, 28: 72 },
  },
];

const SAD = {
  bpm: 66,
  piano: { 0: 69, 4: 72, 8: 71, 12: 69, 16: 67, 20: 64, 22: 65, 24: 64, 28: 62 },
  pad: { 0: [57, 60, 64], 8: [53, 57, 60], 16: [48, 52, 55], 24: [52, 56, 59] },
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.mode = 'off'; // off | stereo | menu | sad | party
    this.track = 0;
    this.level = 0;
    this.masterVolume = 0.8;
    this.musicVolume = 1;
    this.stepQueue = [];
    this.kickQueue = [];
    this.lastStep = { i: 0, time: 0 };
    this.lastKick = -10;
    this.step = 0;
    this.nextTime = 0;
    this.engine = null;
    this.siren = null;
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = this.masterVolume;
    this.master.connect(ctx.destination);

    this.musicIn = ctx.createGain();
    this.musicFilter = ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = 18000;
    this.musicOut = ctx.createGain();
    this.musicOut.gain.value = 0;
    this.musicIn.connect(this.musicFilter).connect(this.musicOut).connect(this.master);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.7;
    this.sfxBus.connect(this.master);
    this.ambBus = ctx.createGain();
    this.ambBus.gain.value = 0.0;
    this.ambBus.connect(this.master);

    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    this._startAmbience();
    this.nextTime = ctx.currentTime + 0.1;
    this.timer = setInterval(() => this._schedule(), 25);
  }

  resume() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  get now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  setMasterVolume(v) {
    this.masterVolume = v;
    if (this.master) this.master.gain.setTargetAtTime(v, this.now, 0.05);
  }

  // ------------------------------------------------- faixas gravadas (mp3)
  /** Carrega e decodifica uma faixa (fica em cache). */
  loadClip(url) {
    this.init();
    if (!this.ctx) return Promise.reject(new Error('sem áudio'));
    this.clips = this.clips || new Map();
    if (!this.clips.has(url)) {
      const p = fetch(url)
        .then((r) => {
          if (!r.ok) throw new Error(`faixa ${url}: ${r.status}`);
          return r.arrayBuffer();
        })
        .then((b) => this.ctx.decodeAudioData(b));
      p.catch(() => this.clips.delete(url));
      this.clips.set(url, p);
    }
    return this.clips.get(url);
  }

  /** Toca uma faixa decodificada a partir de `offset` s. A música procedural abaixa enquanto ela toca.
   *  Retorna { start, stop() }: `start` é o instante (relógio do áudio) que corresponde ao 0 da faixa. */
  playClip(buffer, { offset = 0, gain = 0.9 } = {}) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const g = ctx.createGain();
    g.gain.value = gain * this.musicVolume;
    src.connect(g).connect(this.master);
    const at = ctx.currentTime + 0.06;
    src.start(at, Math.max(0, offset));
    const h = {
      start: at - offset,
      stopped: false,
      stop: () => {
        if (h.stopped) return;
        h.stopped = true;
        g.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
        try {
          src.stop(ctx.currentTime + 0.4);
        } catch {
          /* já parou */
        }
        if (this.clipActive === h) {
          this.clipActive = null;
          this.clipDuck = 1;
        }
      },
    };
    src.onended = () => {
      h.stopped = true;
      if (this.clipActive === h) {
        this.clipActive = null;
        this.clipDuck = 1;
      }
    };
    this.clipActive?.stop();
    this.clipActive = h;
    this.clipDuck = 0.05;
    return h;
  }

  // ---------------------------------------------------------------- música
  setMode(mode, track) {
    if (track !== undefined) this.track = track;
    if (mode !== this.mode) {
      this.mode = mode;
      this.step = 0;
      if (this.ctx) this.nextTime = this.ctx.currentTime + 0.06;
    }
  }
  setTrack(i) {
    this.track = i;
  }
  setLevel(v) {
    this.level = v;
  }

  /** Ajusta volume percebido do som do carro conforme distância do ouvinte. */
  setListener({ distance = 0, radius = 30, inCar = false, duck = 1 }) {
    if (!this.ctx) return;
    let gain = 0;
    let cutoff = 18000;
    if (this.mode === 'stereo') {
      const lvl = Math.pow(this.level / 10, 1.25) * 0.85;
      let att = 1;
      if (!inCar) {
        att = clamp(1 - distance / (radius * 1.3 + 12), 0.03, 1);
        att = Math.pow(att, 1.3);
        cutoff = 350 + att * 16000;
      } else cutoff = 9000;
      gain = lvl * att;
    } else if (this.mode === 'menu') gain = 0.22;
    else if (this.mode === 'sad') gain = 0.5;
    else if (this.mode === 'party') gain = 0.5;
    gain *= duck * this.musicVolume * (this.clipDuck ?? 1);
    this.musicOut.gain.setTargetAtTime(gain, this.now, 0.08);
    this.musicFilter.frequency.setTargetAtTime(cutoff, this.now, 0.08);
  }

  currentBpm() {
    if (this.mode === 'sad') return SAD.bpm;
    return TRACKS[this.track].bpm;
  }

  /** Posição atual em batidas (para NPCs dançarem e minigame de ritmo). */
  beat() {
    if (!this.ctx) return performance.now() / 1000 * 2;
    const now = this.ctx.currentTime;
    while (this.stepQueue.length && this.stepQueue[0].time <= now) this.lastStep = this.stepQueue.shift();
    const stepDur = 60 / this.currentBpm() / 4;
    return (this.lastStep.i + (now - this.lastStep.time) / stepDur) / 4;
  }

  /** Envelope do grave (0..1) — faz os alto-falantes pulsarem. */
  bassPulse() {
    if (!this.ctx || this.mode === 'off') return 0;
    const now = this.ctx.currentTime;
    while (this.kickQueue.length && this.kickQueue[0] <= now) this.lastKick = this.kickQueue.shift();
    return Math.exp(-(now - this.lastKick) * 9);
  }

  _schedule() {
    if (!this.ctx) return;
    if (this.mode === 'off') {
      this.nextTime = this.ctx.currentTime + 0.05;
      return;
    }
    const bpm = this.currentBpm();
    const stepDur = 60 / bpm / 4;
    let guard = 0;
    while (this.nextTime < this.ctx.currentTime + 0.12 && guard++ < 16) {
      const s = this.step % 32;
      this._playStep(s, this.nextTime, stepDur);
      this.stepQueue.push({ i: this.step, time: this.nextTime });
      this.step++;
      this.nextTime += stepDur;
    }
    if (this.stepQueue.length > 64) this.stepQueue.splice(0, this.stepQueue.length - 64);
  }

  _playStep(s, t, sd) {
    if (this.mode === 'sad') {
      if (SAD.piano[s] !== undefined) this._piano(t, SAD.piano[s], 0.35, sd * 6);
      if (SAD.pad[s]) this._pad(t, SAD.pad[s], 0.07, sd * 8);
      return;
    }
    const T = TRACKS[this.track];
    if (T.kick.includes(s)) {
      this._kick(t, 0.9);
      this.kickQueue.push(t);
    }
    if (T.clap.includes(s)) this._clap(t, this.track === 2 ? 0.18 : 0.35);
    if (T.hat === 'even' && s % 2 === 0) this._hat(t, s % 4 === 2 ? 0.12 : 0.06);
    if (T.hat === 'off' && s % 4 === 2) this._hat(t, 0.14, true);
    if (T.tom && T.tom[s]) this._tom(t, T.tom[s], 0.4);
    if (T.bass808 && T.bass808[s] !== undefined) this._bass808(t, T.bass808[s], 0.55, sd * 3);
    if (T.stab && T.stab[s]) this._brass(t, T.stab[s], 0.08, sd * 2);
    if (T.lead && T.lead[s] !== undefined) this._synth(t, T.lead[s], 0.06, sd * 1.4, T.leadType || 'square', 2600);
    if (T.bass && T.bass[s] !== undefined) this._synth(t, T.bass[s], 0.22, sd * 2, 'sawtooth', 500);
    if (T.chords && T.chords[s]) {
      const inst = this.track === 2 ? 'brass' : 'acc';
      if (inst === 'brass') this._brass(t, T.chords[s], 0.06, sd * 1.1);
      else for (const n of T.chords[s]) this._accordion(t, n, 0.035, sd * 1.2);
    }
    if (T.accordion && T.accordion[s] !== undefined) this._accordion(t, T.accordion[s], 0.08, sd * 1.9);
    if (T.tuba && T.tuba[s] !== undefined) this._tuba(t, T.tuba[s], 0.32, sd * 1.6);
    if (T.trumpet && T.trumpet[s] !== undefined) this._trumpet(t, T.trumpet[s], 0.07, sd * 1.8);
  }

  // --------------------------------------------------------- instrumentos
  _gain(t, peak, attack, decay, dest = this.musicIn) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(dest);
    return g;
  }
  _osc(type, freq, t, dur, dest) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }
  _noise(t, dur, dest) {
    const n = this.ctx.createBufferSource();
    n.buffer = this.noise;
    n.connect(dest);
    n.start(t, Math.random() * 1.5);
    n.stop(t + dur + 0.05);
    return n;
  }
  _kick(t, v) {
    const g = this._gain(t, v, 0.003, 0.36);
    const o = this._osc('sine', 150, t, 0.4, g);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  }
  _clap(t, v) {
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1600;
    f.Q.value = 0.8;
    f.connect(this._gain(t, v, 0.002, 0.16));
    this._noise(t, 0.2, f);
  }
  _hat(t, v, open = false) {
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7000;
    f.connect(this._gain(t, v, 0.001, open ? 0.14 : 0.035));
    this._noise(t, 0.2, f);
  }
  _tom(t, freq, v) {
    const g = this._gain(t, v, 0.002, 0.22);
    const o = this._osc('sine', freq, t, 0.25, g);
    o.frequency.exponentialRampToValueAtTime(freq * 0.6, t + 0.2);
  }
  _bass808(t, n, v, dur) {
    const g = this._gain(t, v, 0.005, dur);
    const o = this._osc('sine', mtof(n + 2), t, dur, g);
    o.frequency.exponentialRampToValueAtTime(mtof(n), t + 0.06);
    const g2 = this._gain(t, v * 0.25, 0.005, dur * 0.6);
    this._osc('triangle', mtof(n + 12), t, dur, g2);
  }
  _synth(t, n, v, dur, type, cutoff) {
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    f.connect(this._gain(t, v, 0.01, dur));
    this._osc(type, mtof(n), t, dur, f);
  }
  _accordion(t, n, v, dur) {
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 2600;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.03);
    g.gain.setValueAtTime(v, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    f.connect(g).connect(this.musicIn);
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 5.5;
    const lg = this.ctx.createGain();
    lg.gain.value = 6;
    lfo.connect(lg);
    for (const det of [-9, 9]) {
      const o = this._osc('sawtooth', mtof(n), t, dur, f);
      o.detune.value = det;
      lg.connect(o.detune);
    }
    lfo.start(t);
    lfo.stop(t + dur + 0.05);
  }
  _brass(t, notes, v, dur) {
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(700, t);
    f.frequency.linearRampToValueAtTime(2600, t + 0.05);
    f.frequency.linearRampToValueAtTime(1100, t + dur);
    f.connect(this._gain(t, v, 0.015, dur));
    for (const n of notes) this._osc('sawtooth', mtof(n), t, dur, f);
  }
  _tuba(t, n, v, dur) {
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 650;
    f.connect(this._gain(t, v, 0.02, dur));
    this._osc('triangle', mtof(n), t, dur, f);
    this._osc('square', mtof(n), t, dur, f).detune.value = 4;
  }
  _trumpet(t, n, v, dur) {
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 2300;
    f.connect(this._gain(t, v, 0.03, dur));
    this._osc('sawtooth', mtof(n), t, dur, f);
  }
  _piano(t, n, v, dur) {
    const g = this._gain(t, v, 0.005, dur);
    this._osc('triangle', mtof(n), t, dur, g);
    const g2 = this._gain(t, v * 0.3, 0.005, dur * 0.5);
    this._osc('sine', mtof(n + 12), t, dur, g2);
  }
  _pad(t, notes, v, dur) {
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + dur * 0.3);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    f.connect(g).connect(this.musicIn);
    for (const n of notes) this._osc('sawtooth', mtof(n), t, dur, f).detune.value = Math.random() * 10 - 5;
  }

  // ------------------------------------------------------------- efeitos
  sfx(name, opts = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.01;
    const out = this.sfxBus;
    const tone = (type, f0, f1, v, dur, delay = 0) => {
      const g = this._gain(t + delay, v, 0.005, dur, out);
      const o = this._osc(type, f0, t + delay, dur, g);
      if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + delay + dur);
    };
    const noise = (freq, type, v, dur, delay = 0, q = 0.7) => {
      const f = this.ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      f.connect(this._gain(t + delay, v, 0.005, dur, out));
      this._noise(t + delay, dur, f);
    };
    switch (name) {
      case 'blip':
        tone('square', opts.pitch || 520, null, 0.025, 0.04);
        break;
      case 'click':
        tone('triangle', 880, 660, 0.12, 0.06);
        break;
      case 'achievement':
        [72, 76, 79, 84].forEach((n, i) => tone('triangle', mtof(n), null, 0.18, 0.25, i * 0.09));
        tone('sine', mtof(96), null, 0.06, 0.6, 0.36);
        break;
      case 'stat':
        tone('sine', 880, 1320, 0.12, 0.12);
        break;
      case 'statdown':
        tone('sine', 520, 300, 0.12, 0.18);
        break;
      case 'complaint':
        tone('sawtooth', 160, 120, 0.12, 0.35);
        break;
      case 'horn':
        tone('square', 415, null, 0.12, 0.45);
        tone('square', 523, null, 0.1, 0.45);
        break;
      case 'door':
        noise(400, 'lowpass', 0.4, 0.12);
        tone('sine', 120, 70, 0.3, 0.12);
        break;
      case 'drink':
        for (let i = 0; i < 5; i++) tone('sine', 300 + Math.random() * 500, 900, 0.08, 0.07, i * 0.09);
        break;
      case 'splash':
        noise(1200, 'lowpass', 0.35, 0.5);
        break;
      case 'step':
        noise(opts.sand ? 500 : 1800, 'bandpass', opts.sand ? 0.05 : 0.035, 0.05, 0, 1.2);
        break;
      case 'selfie':
        noise(4000, 'highpass', 0.25, 0.05);
        tone('square', 1800, null, 0.05, 0.03, 0.06);
        break;
      case 'faint':
        tone('sine', 700, 120, 0.2, 1.2);
        break;
      case 'cheer':
        noise(1100, 'bandpass', 0.35, 1.6, 0, 0.4);
        for (let i = 0; i < 10; i++) noise(1500, 'bandpass', 0.15, 0.06, 0.1 + Math.random() * 1.3, 1);
        break;
      case 'crash':
        noise(600, 'lowpass', 0.6, 0.35);
        tone('square', 90, 40, 0.2, 0.3);
        break;
      case 'seagull':
        tone('sine', 1500, 900, 0.05, 0.25);
        tone('sine', 1500, 950, 0.05, 0.22, 0.3);
        break;
      case 'whoosh':
        noise(900, 'bandpass', 0.2, 0.35, 0, 0.6);
        break;
      case 'fail':
        tone('square', 300, 150, 0.08, 0.4);
        break;
      case 'success':
        [67, 71, 74, 79].forEach((n, i) => tone('square', mtof(n), null, 0.06, 0.12, i * 0.07));
        break;
      case 'phase':
        [60, 64, 67, 72, 76, 79].forEach((n, i) => tone('triangle', mtof(n), null, 0.16, 0.3, i * 0.08));
        break;
      case 'punch':
        noise(300, 'lowpass', 0.5, 0.12);
        tone('sine', 140, 50, 0.35, 0.12);
        break;
      case 'scream':
        noise(2500, 'bandpass', 0.6, 1.1, 0, 2);
        tone('sawtooth', 900, 1700, 0.18, 0.7);
        tone('sawtooth', 1250, 600, 0.14, 0.9, 0.25);
        tone('square', 60, 30, 0.35, 0.8);
        break;
      case 'roar':
        noise(180, 'lowpass', 0.8, 1.6, 0, 0.5);
        tone('sawtooth', 70, 38, 0.45, 1.6);
        tone('sawtooth', 110, 55, 0.3, 1.4, 0.1);
        break;
      case 'bark':
        tone('square', 900, 500, 0.12, 0.09);
        tone('square', 800, 420, 0.1, 0.08, 0.14);
        break;
      case 'shot':
        noise(2000, 'highpass', 0.4, 0.08);
        tone('square', 300, 80, 0.15, 0.1);
        break;
      case 'slowmo':
        tone('sine', 220, 55, 0.25, 1.2);
        noise(500, 'lowpass', 0.25, 1.0, 0, 0.5);
        break;
      case 'coin':
        tone('square', 1320, null, 0.06, 0.07);
        tone('square', 1760, null, 0.06, 0.12, 0.07);
        break;
      case 'heart':
        [76, 79, 84].forEach((n, i) => tone('sine', mtof(n), null, 0.1, 0.3, i * 0.12));
        break;
      case 'whisper':
        noise(3000, 'bandpass', 0.12, 1.4, 0, 3);
        break;
      default:
        break;
    }
  }

  setEngine(on) {
    if (!this.ctx) return;
    if (on && !this.engine) {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = 40;
      const o2 = this.ctx.createOscillator();
      o2.type = 'square';
      o2.frequency.value = 20;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 380;
      const g = this.ctx.createGain();
      g.gain.value = 0;
      o.connect(f);
      o2.connect(f);
      f.connect(g).connect(this.sfxBus);
      o.start();
      o2.start();
      this.engine = { o, o2, g, f };
      g.gain.setTargetAtTime(0.07, this.now, 0.2);
    } else if (!on && this.engine) {
      const e = this.engine;
      e.g.gain.setTargetAtTime(0, this.now, 0.15);
      setTimeout(() => {
        try {
          e.o.stop();
          e.o2.stop();
        } catch {
          /* ignore */
        }
      }, 800);
      this.engine = null;
    }
  }
  setEngineLoad(speedRatio, throttle) {
    if (!this.engine) return;
    const f = 38 + speedRatio * 90 + throttle * 12;
    this.engine.o.frequency.setTargetAtTime(f, this.now, 0.08);
    this.engine.o2.frequency.setTargetAtTime(f / 2, this.now, 0.08);
    this.engine.g.gain.setTargetAtTime(0.05 + throttle * 0.05 + speedRatio * 0.03, this.now, 0.1);
  }

  setSiren(on) {
    if (!this.ctx) return;
    if (on && !this.siren) {
      const o = this.ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = 760;
      const lfo = this.ctx.createOscillator();
      lfo.type = 'square';
      lfo.frequency.value = 1.4;
      const lg = this.ctx.createGain();
      lg.gain.value = 160;
      lfo.connect(lg).connect(o.frequency);
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 1800;
      const g = this.ctx.createGain();
      g.gain.value = 0;
      o.connect(f).connect(g).connect(this.sfxBus);
      o.start();
      lfo.start();
      g.gain.setTargetAtTime(0.05, this.now, 0.3);
      this.siren = { o, lfo, g };
    } else if (!on && this.siren) {
      const s = this.siren;
      s.g.gain.setTargetAtTime(0, this.now, 0.3);
      setTimeout(() => {
        try {
          s.o.stop();
          s.lfo.stop();
        } catch {
          /* ignore */
        }
      }, 1500);
      this.siren = null;
    }
  }

  _startAmbience() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 520;
    const g = ctx.createGain();
    g.gain.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lg = ctx.createGain();
    lg.gain.value = 0.35;
    lfo.connect(lg).connect(g.gain);
    src.connect(f).connect(g).connect(this.ambBus);
    src.start();
    lfo.start();
    const w = ctx.createBufferSource();
    w.buffer = this.noise;
    w.loop = true;
    const wf = ctx.createBiquadFilter();
    wf.type = 'bandpass';
    wf.frequency.value = 280;
    wf.Q.value = 0.4;
    const wg = ctx.createGain();
    wg.gain.value = 0.12;
    w.connect(wf).connect(wg).connect(this.ambBus);
    w.start(0, 0.7);
  }

  setAmbience(level) {
    if (this.ambBus) this.ambBus.gain.setTargetAtTime(level, this.now, 0.5);
  }
}
