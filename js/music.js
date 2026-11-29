// Musik-Logik ohne Web Audio: Noten parsen, Begleitung erzeugen, Lied des Tages wählen.
// Testbar in Node (test/test-songs.mjs); abgespielt wird in audio.js.

import { SONGS } from './songs.js';

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** „F#4:1.5“ → { midi, dur } ; „R:.5“ → { midi: null, dur } */
export function parseNotes(text) {
  const out = [];
  for (const tok of text.split(/\s+/)) {
    if (!tok || tok === '|') continue;
    const m = tok.match(/^(?:(R)|([A-G])([#b]?)(-?\d))(?::(\d*\.?\d+))?$/);
    if (!m) throw new Error(`Unbekannter Ton „${tok}“`);
    const dur = m[5] ? Number(m[5]) : 1;
    if (m[1]) { out.push({ midi: null, dur }); continue; }
    const midi = 12 * (Number(m[4]) + 1) + PC[m[2]] + (m[3] === '#' ? 1 : m[3] === 'b' ? -1 : 0);
    out.push({ midi, dur });
  }
  return out;
}

function parseKey(key) {
  const m = key.match(/^([A-G])([#b]?)(m?)$/);
  if (!m) throw new Error(`Unbekannte Tonart ${key}`);
  return { tonic: (PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12, minor: m[3] === 'm' };
}

// Kandidaten-Akkorde relativ zur Tonika: Grundton, Akkordtöne, Vorliebe (Bias)
const CHORDS_MAJOR = [
  { root: 0, tones: [0, 4, 7], bias: 0.35 },  // I
  { root: 5, tones: [5, 9, 0], bias: 0.2 },   // IV
  { root: 7, tones: [7, 11, 2], bias: 0.25 }, // V
  { root: 9, tones: [9, 0, 4], bias: 0.05 },  // vi
  { root: 2, tones: [2, 5, 9], bias: 0 },     // ii
];
const CHORDS_MINOR = [
  { root: 0, tones: [0, 3, 7], bias: 0.35 },  // i
  { root: 5, tones: [5, 8, 0], bias: 0.2 },   // iv
  { root: 7, tones: [7, 11, 2], bias: 0.25 }, // V (harmonisch Moll)
  { root: 3, tones: [3, 7, 10], bias: 0.1 },  // III
  { root: 8, tones: [8, 0, 3], bias: 0.05 },  // VI
  { root: 10, tones: [10, 2, 5], bias: 0.05 },// VII
];

/**
 * Automatische Begleitung: Das Stück wird in Segmente zerlegt (3/4 → ganzer Takt,
 * 4/4 → halber Takt, 2/4 → ganzer Takt). Pro Segment gewinnt der Akkord, dessen Töne
 * die Melodie am längsten abdecken (betonte Zählzeit zählt mehr, Fremdtöne kosten Punkte).
 * Das letzte Segment endet immer auf der Tonika.
 */
export function harmonize(song, notes = parseNotes(song.notes)) {
  const { tonic, minor } = parseKey(song.key);
  const chords = minor ? CHORDS_MINOR : CHORDS_MAJOR;
  const seg = song.meter === 4 ? 2 : song.meter;
  const pickup = song.pickup || 0;
  const total = notes.reduce((a, n) => a + n.dur, 0);

  // Melodie als Intervalle [start, end, pc]
  let t = 0;
  const spans = notes.map((n) => { const s = { start: t, end: t + n.dur, pc: n.midi == null ? null : ((n.midi - tonic) % 12 + 12) % 12 }; t += n.dur; return s; });

  const segments = [];
  if (pickup > 0) segments.push({ start: 0, len: pickup });
  for (let s = pickup; s < total - 1e-9; s += seg) segments.push({ start: s, len: Math.min(seg, total - s) });

  let prev = null;
  return segments.map((sg, i) => {
    let best = chords[0], bestScore = -Infinity;
    for (const c of chords) {
      let score = c.bias + (prev === c ? 0.1 : 0);
      for (const sp of spans) {
        if (sp.pc == null) continue;
        const ov = Math.min(sp.end, sg.start + sg.len) - Math.max(sp.start, sg.start);
        if (ov <= 0) continue;
        const w = Math.abs(sp.start - sg.start) < 1e-9 ? 1.5 : 1;
        score += ov * w * (c.tones.includes(sp.pc) ? 1 : -0.6);
      }
      if (score > bestScore) { bestScore = score; best = c; }
    }
    if (i === segments.length - 1) best = chords[0];
    prev = best;
    return { start: sg.start, len: sg.len, root: (tonic + best.root) % 12, tones: best.tones.map((x) => (tonic + x) % 12) };
  });
}

/** MIDI-Ton mit Tonklasse pc im Bereich [lo, lo+11] */
const place = (pc, lo) => lo + ((pc - lo) % 12 + 12) % 12;

/**
 * Alle Ereignisse eines Durchlaufs in Sekunden:
 * { t, dur, midi, vel, voice: 'mel'|'acc' } + Gesamtlänge (inkl. einem Takt Pause zum Loopen).
 */
export function buildEvents(song) {
  const notes = parseNotes(song.notes);
  const beat = 60 / song.bpm;
  // Oktavlage: Median der Melodie Richtung E5 (MIDI 76) verschieben → Spieluhr-Register
  const pitches = notes.filter((n) => n.midi != null).map((n) => n.midi).sort((a, b) => a - b);
  const median = pitches[Math.floor(pitches.length / 2)];
  let shift = 12 * Math.round((76 - median) / 12);
  if (pitches[0] + shift < 64 && pitches[pitches.length - 1] + shift + 12 <= 96) shift += 12; // nicht unter E4

  const events = [];
  let t = 0;
  for (const n of notes) {
    if (n.midi != null) {
      const downbeat = Math.abs(((t - (song.pickup || 0)) % song.meter + song.meter) % song.meter) < 1e-9;
      events.push({ t: t * beat, dur: n.dur * beat, midi: n.midi + shift, vel: downbeat ? 0.62 : 0.5, voice: 'mel' });
    }
    t += n.dur;
  }

  for (const c of harmonize(song, notes)) {
    const bass = place(c.root, 55);           // G3 … F#4
    events.push({ t: c.start * beat, dur: c.len * beat, midi: bass, vel: 0.34, voice: 'acc' });
    const third = place(c.tones[1], 60), fifth = place(c.tones[2], 60);
    if (c.len >= 3) {                          // Walzer: „hm-ta-ta“
      for (const off of [1, 2]) {
        events.push({ t: (c.start + off) * beat, dur: beat, midi: third, vel: 0.14, voice: 'acc' });
        events.push({ t: (c.start + off) * beat, dur: beat, midi: fifth, vel: 0.12, voice: 'acc' });
      }
    } else if (c.len >= 2) {
      events.push({ t: (c.start + 1) * beat, dur: beat, midi: fifth, vel: 0.16, voice: 'acc' });
    }
  }
  events.sort((a, b) => a.t - b.t);
  const length = (t + song.meter) * beat; // ein Takt Luft vor der Wiederholung
  return { events, length };
}

/** Lied des Tages: 1.–24.12. → Lied Nr. Tag; sonst reihum nach Tag im Jahr. */
export function songForDate(date) {
  if (date.getMonth() === 11 && date.getDate() <= 24) return SONGS[date.getDate() - 1];
  const start = new Date(date.getFullYear(), 0, 1);
  const dayOfYear = Math.floor((date - start) / 86400000);
  return SONGS[dayOfYear % SONGS.length];
}

export { SONGS };
