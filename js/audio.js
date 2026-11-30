// Klang-Engine (Web Audio API, alles synthetisiert):
// Spieluhr-Musik mit Lookahead-Scheduler, Hall, Ducking beim Drehen, Walzen-Ticks,
// Trommelwirbel und Fanfaren. Der Musik-Knopf schaltet allen Ton an/aus.

import { buildEvents, songForDate } from './music.js';
import { now } from './dates.js';

const KEY = 'advent.music';
const MASTER = 0.9;
const MUSIC = 0.5;
const LOOKAHEAD = 0.3;   // s, so weit im Voraus werden Noten eingeplant
const PUMP_MS = 60;

let ctx = null, master, musicBus, sfxBus, reverb;
let noiseBuf = null;
const listeners = new Set();

const isOn = () => localStorage.getItem(KEY) !== 'off';
const freq = (midi) => 440 * 2 ** ((midi - 69) / 12);

// ---------------------------------------------------------------------------
// Grundgerüst
// ---------------------------------------------------------------------------

function makeImpulse(seconds = 2.4, decay = 3) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** decay;
  }
  return buf;
}

/** Muss synchron in einer Nutzer-Geste laufen (Autoplay-Regeln, v. a. iOS). */
function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* iOS: Stummschalter ignorieren */ }
  ctx = new AC({ latencyHint: 'playback' });

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.ratio.value = 3;
  master = ctx.createGain();
  master.gain.value = isOn() ? MASTER : 0;
  master.connect(comp).connect(ctx.destination);

  reverb = ctx.createConvolver();
  reverb.buffer = makeImpulse();
  const wet = ctx.createGain();
  wet.gain.value = 0.3;
  reverb.connect(wet).connect(master);

  musicBus = ctx.createGain();
  musicBus.gain.value = MUSIC;
  musicBus.connect(master);
  musicBus.connect(reverb);

  sfxBus = ctx.createGain();
  sfxBus.gain.value = 0.85;
  sfxBus.connect(master);
  const sfxSend = ctx.createGain();
  sfxSend.gain.value = 0.5;
  sfxBus.connect(sfxSend).connect(reverb);

  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  // iOS „entsperren“: ein stiller Buffer innerhalb der Geste
  const s = ctx.createBufferSource();
  s.buffer = ctx.createBuffer(1, 1, 22050);
  s.connect(ctx.destination);
  s.start(0);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) ctx.suspend();
    else if (isOn()) ctx.resume();
  });
  // Falls iOS den Kontext „unterbricht“: beim nächsten Antippen wieder starten
  document.addEventListener('pointerdown', () => { if (isOn() && ctx.state !== 'running') ctx.resume(); });
  return ctx;
}

// ---------------------------------------------------------------------------
// Klangfarben
// ---------------------------------------------------------------------------

/**
 * Spieluhr: Sinus-Grundton + Obertöne mit eigener Abklingzeit. Der leicht unharmonische
 * Teilton (≈5,9×) gibt den metallischen Anschlag einer Stahlzunge.
 */
function musicBox(t, midi, vel, dest, length = 1) {
  const f = freq(midi);
  const scale = Math.min(1.6, Math.sqrt(523 / f)) * length; // hohe Töne klingen kürzer
  const partials = [[1, 1, 1.5], [2, 0.3, 0.6], [3, 0.09, 0.3], [5.93, 0.07, 0.1]];
  for (const [ratio, amp, decay] of partials) {
    if (f * ratio > 14000) continue;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.value = f * ratio;
    const end = t + decay * scale;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(amp * vel, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(g).connect(dest);
    osc.start(t);
    osc.stop(end + 0.05);
  }
}

/** Blechbläser-artig: zwei verstimmte Sägezähne durch einen sich öffnenden Tiefpass. */
function brass(t, midi, dur, vel) {
  const f = freq(midi);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 1.2;
  filter.frequency.setValueAtTime(350, t);
  filter.frequency.linearRampToValueAtTime(Math.min(f * 7, 7000), t + 0.07);
  filter.frequency.exponentialRampToValueAtTime(Math.max(f * 2.5, 600), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vel, t + 0.035);
  g.gain.setTargetAtTime(vel * 0.75, t + 0.06, 0.1);
  g.gain.setTargetAtTime(0, t + dur, 0.06);
  for (const detune of [-7, 7]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    o.detune.value = detune;
    o.connect(filter);
    o.start(t);
    o.stop(t + dur + 0.4);
  }
  filter.connect(g).connect(sfxBus);
}

function noiseHit(t, { freq: fc = 2000, q = 0.8, type = 'bandpass', vel = 0.3, decay = 0.06 } = {}) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = fc;
  filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vel, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  src.connect(filter).connect(g).connect(sfxBus);
  src.start(t, Math.random() * 0.5);
  src.stop(t + decay + 0.05);
}

// ---------------------------------------------------------------------------
// Musik-Player mit Lookahead-Scheduler
// ---------------------------------------------------------------------------

const player = {
  song: null, events: [], length: 0, i: 0, loopStart: 0, timer: 0,

  play(song) {
    this.stop();
    this.load(song);
    this.loopStart = ctx.currentTime + 0.15;
    this.timer = setInterval(() => this.pump(), PUMP_MS);
    this.pump();
    listeners.forEach((fn) => fn(song));
  },

  load(song) {
    this.song = song;
    ({ events: this.events, length: this.length } = buildEvents(song));
    this.i = 0;
  },

  pump() {
    const horizon = ctx.currentTime + LOOKAHEAD;
    for (;;) {
      if (this.i >= this.events.length) {
        // Ende erreicht → wiederholen (bei Tageswechsel mit dem neuen Lied)
        this.loopStart += this.length;
        const today = songForDate(now());
        if (today !== this.song) { this.load(today); listeners.forEach((fn) => fn(today)); }
        this.i = 0;
      }
      const e = this.events[this.i];
      const t = this.loopStart + e.t;
      if (t > horizon) break;
      if (t >= ctx.currentTime - 0.02) musicBox(t, e.midi, e.vel, musicBus, e.voice === 'acc' ? 1.3 : 1);
      this.i++;
    }
  },

  stop() {
    clearInterval(this.timer);
    this.timer = 0;
  },

  get playing() { return !!this.timer; },
};

// ---------------------------------------------------------------------------
// Öffentliche Schnittstelle (von main.js / slot.js genutzt)
// ---------------------------------------------------------------------------

let lastTick = 0;

export const audio = {
  isOn,
  setOn(on) { localStorage.setItem(KEY, on ? 'on' : 'off'); },

  /** Nach Nutzer-Geste: Kontext anlegen/fortsetzen und Musik starten (falls an). */
  async start() {
    const c = ensureContext();
    if (!c) return;
    if (isOn()) {
      if (c.state !== 'running') { try { await c.resume(); } catch { /* ignoriert */ } }
      if (!player.playing) player.play(songForDate(now()));
    }
  },

  toggle() {
    const on = !isOn();
    this.setOn(on);
    if (ctx) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(on ? MASTER : 0, ctx.currentTime, 0.08);
      if (!on) setTimeout(() => { if (!isOn()) { player.stop(); ctx.suspend(); } }, 500);
    }
    return on;
  },

  /** Lied passend zum (ggf. simulierten) Datum – sofort wechseln, z. B. nach Datumswahl im Testmodus. */
  refreshSong() {
    if (!ctx || !player.playing) return;
    const today = songForDate(now());
    if (today !== player.song) player.play(today);
  },

  currentSong: () => player.song ?? songForDate(now()),
  onSongChange(fn) { listeners.add(fn); },

  duck() {
    if (!ctx) return;
    musicBus.gain.cancelScheduledValues(ctx.currentTime);
    musicBus.gain.setTargetAtTime(0, ctx.currentTime, 0.18);
  },

  restore() {
    if (!ctx) return;
    musicBus.gain.cancelScheduledValues(ctx.currentTime);
    musicBus.gain.setTargetAtTime(MUSIC, ctx.currentTime + 0.3, 0.7);
  },

  /** Walze rastet ein: kurzes Klicken (max. ~30 pro Sekunde). */
  tick() {
    if (!ctx || !isOn() || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    if (t - lastTick < 0.03) return;
    lastTick = t;
    noiseHit(t, { freq: 3500, q: 2, vel: 0.12, decay: 0.025 });
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = 1900;
    g.gain.setValueAtTime(0.07, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    o.connect(g).connect(sfxBus);
    o.start(t); o.stop(t + 0.05);
  },

  /** Trommelwirbel mit Crescendo; stop() setzt einen Schlussakzent. */
  drumroll() {
    if (!ctx || !isOn() || ctx.state !== 'running') return { stop() {} };
    const t0 = ctx.currentTime;
    let next = t0, n = 0, stopped = false;
    const schedule = () => {
      while (!stopped && next < ctx.currentTime + 0.15) {
        const k = Math.min(1, (next - t0) / 2.6);              // 0 → 1 über ~2,6 s
        noiseHit(next, { freq: 1800, q: 0.9, vel: 0.06 + 0.3 * k * k * (n % 2 ? 0.85 : 1), decay: 0.07 });
        if (n % 4 === 0) {                                     // tiefe Pauke darunter
          const o = ctx.createOscillator(); const g = ctx.createGain();
          o.frequency.setValueAtTime(110, next);
          o.frequency.exponentialRampToValueAtTime(70, next + 0.2);
          g.gain.setValueAtTime(0.08 + 0.2 * k, next);
          g.gain.exponentialRampToValueAtTime(0.0001, next + 0.25);
          o.connect(g).connect(sfxBus); o.start(next); o.stop(next + 0.3);
        }
        next += 0.045; n++;
      }
    };
    schedule();
    const timer = setInterval(schedule, 40);
    return {
      stop() {
        stopped = true;
        clearInterval(timer);
        const t = Math.max(ctx.currentTime, next);
        noiseHit(t, { freq: 6000, type: 'highpass', q: 0.5, vel: 0.35, decay: 1.2 }); // Becken
        noiseHit(t, { freq: 900, q: 0.7, vel: 0.5, decay: 0.15 });
      },
    };
  },

  /** Donner zum Blitz: scharfer Knall + tiefes Grollen. */
  thunder() {
    if (!ctx || !isOn() || ctx.state !== 'running') return;
    const t = ctx.currentTime + 0.01;
    noiseHit(t, { freq: 2500, type: 'highpass', q: 0.5, vel: 0.45, decay: 0.12 });
    noiseHit(t + 0.03, { freq: 260, type: 'lowpass', q: 0.6, vel: 0.5, decay: 1.4 });
    noiseHit(t + 0.25, { freq: 180, type: 'lowpass', q: 0.6, vel: 0.3, decay: 1.1 });
  },

  /** Explosion: tiefer Bass-Schlag mit Tonhöhen-Absturz (angezerrt), Druckwelle, Knistern. */
  explosion() {
    if (!ctx || !isOn() || ctx.state !== 'running') return;
    const t = ctx.currentTime + 0.01;
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(3 * (i / 511.5 - 1));
    shaper.curve = curve;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.95, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    shaper.connect(g).connect(sfxBus);
    for (const [f0, f1, amp] of [[120, 32, 0.9], [240, 64, 0.35]]) { // Oktave darüber für Handy-Lautsprecher
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f1, t + 1.1);
      og.gain.value = amp;
      o.connect(og).connect(shaper);
      o.start(t); o.stop(t + 1.9);
    }
    noiseHit(t, { freq: 900, type: 'lowpass', q: 0.5, vel: 0.7, decay: 1.3 });       // Druckwelle
    for (let i = 0; i < 14; i++) {                                                     // Knistern / Funken
      noiseHit(t + 0.15 + Math.random() * 1.1, { freq: 4000 + Math.random() * 3000, q: 4, vel: 0.08 + Math.random() * 0.1, decay: 0.03 });
    }
  },

  /** Schneesturm beim Schütteln: Windstoß (gefiltertes Rauschen) + Schneekugel-Glöckchen. */
  gust() {
    if (!ctx || !isOn() || ctx.state !== 'running') return;
    const t = ctx.currentTime + 0.02;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.7;
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.exponentialRampToValueAtTime(1400, t + 0.9);
    bp.frequency.exponentialRampToValueAtTime(350, t + 2.6);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
    src.connect(bp).connect(g).connect(sfxBus);
    src.start(t);
    src.stop(t + 3);
    [96, 100, 103, 98, 105, 101].forEach((m, i) => musicBox(t + 0.3 + i * 0.17 + Math.random() * 0.05, m, 0.16, sfxBus, 0.5));
  },

  /** Rentierschlitten: Schellen + „Jingle Bells“-Motiv, Hintergrundmusik kurz leiser. */
  sleighBells() {
    if (!ctx || !isOn() || ctx.state !== 'running') return;
    const t0 = ctx.currentTime + 0.05;
    this.duck();
    setTimeout(() => this.restore(), 3600);
    for (let i = 0; i < 40; i++) {                      // geschüttelte Glöckchen, an- und abschwellend
      const t = t0 + i * 0.11 + (i % 2) * 0.025;
      const v = 0.04 + 0.1 * Math.sin((Math.PI * i) / 40);
      noiseHit(t, { freq: 7800, q: 3, vel: v, decay: 0.08 });
      musicBox(t, 98 + ((i * 5) % 7), v * 0.7, sfxBus, 0.3);
    }
    const q = 0.19;
    [[88, 1], [88, 1], [88, 2], [88, 1], [88, 1], [88, 2], [88, 1], [91, 1], [84, 1.5], [86, 0.5], [88, 4]]
      .reduce((t, [m, d]) => { musicBox(t, m, 0.32, sfxBus); return t + d * q; }, t0 + 0.35);
  },

  /** kind: 'stop' (Walze steht) | 'winner' | 'small' | 'big' */
  fanfare(kind) {
    if (!ctx || !isOn() || ctx.state !== 'running') return;
    const t = ctx.currentTime + 0.02;
    if (kind === 'stop') {
      musicBox(t, 84, 0.5, sfxBus); musicBox(t + 0.09, 91, 0.45, sfxBus);
    } else if (kind === 'winner') {
      // ta-ta-taaa
      [[67, 0, 0.12], [72, 0.14, 0.12], [76, 0.28, 0.12], [79, 0.42, 0.7]].forEach(([m, dt, d]) => brass(t + dt, m, d, 0.14));
      brass(t + 0.42, 72, 0.7, 0.08); brass(t + 0.42, 76, 0.7, 0.08);
    } else if (kind === 'small') {
      [84, 88, 91, 96].forEach((m, i) => musicBox(t + i * 0.08, m, 0.42, sfxBus));
      musicBox(t + 0.4, 100, 0.3, sfxBus);
    } else if (kind === 'big') {
      // Große Fanfare: Auftakt-Triolen, dann voller Akkord + Glitzer-Glissando
      [[72, 0, 0.11], [72, 0.13, 0.11], [72, 0.26, 0.11], [79, 0.4, 0.35], [76, 0.78, 0.16], [79, 0.96, 0.16]]
        .forEach(([m, dt, d]) => brass(t + dt, m, d, 0.15));
      [60, 67, 72, 76, 79, 84].forEach((m) => brass(t + 1.15, m, 1.4, m < 70 ? 0.09 : 0.11));
      [84, 86, 88, 91, 93, 96, 98, 100, 103, 105, 108].forEach((m, i) => musicBox(t + 1.15 + i * 0.05, m, 0.28, sfxBus));
      noiseHit(t + 1.15, { freq: 7000, type: 'highpass', q: 0.4, vel: 0.25, decay: 1.6 });
    }
  },
};
