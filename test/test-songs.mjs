// Aufruf: node test/test-songs.mjs – prüft js/songs.js und die Musik-Logik.
import { SONGS, parseNotes, harmonize, buildEvents, songForDate } from '../js/music.js';

let failures = 0;
const fail = (msg) => { failures++; console.log('  ✗ ' + msg); };

if (SONGS.length !== 24) fail(`${SONGS.length} statt 24 Lieder`);
if (new Set(SONGS.map((s) => s.title)).size !== SONGS.length) fail('Titel doppelt');
SONGS.forEach((s, i) => { if (s.day !== i + 1) fail(`${s.title}: day ${s.day} an Position ${i + 1}`); });

for (const s of SONGS) {
  try {
    const notes = parseNotes(s.notes);
    const total = notes.reduce((a, n) => a + n.dur, 0);
    const pickup = s.pickup || 0;
    // Takt-Bilanz: Rest nach dem Auftakt geht in ganzen Takten auf – oder der letzte Takt ergänzt den Auftakt
    const rest = (((total - pickup) % s.meter) + s.meter) % s.meter;
    if (rest > 1e-9 && Math.abs(rest - (s.meter - pickup)) > 1e-9) fail(`${s.title}: Taktbilanz geht nicht auf (Rest ${rest})`);
    if (notes.some((n) => !(n.dur > 0))) fail(`${s.title}: Dauer ≤ 0`);

    const chords = harmonize(s, notes);
    const tonic = chords[chords.length - 1];
    if (!tonic.tones.includes(tonic.root)) fail(`${s.title}: Akkord ohne Grundton`);

    const { events, length } = buildEvents(s);
    const mel = events.filter((e) => e.voice === 'mel').map((e) => e.midi);
    const lo = Math.min(...mel), hi = Math.max(...mel);
    if (lo < 64 || hi > 96) fail(`${s.title}: Melodie außerhalb Spieluhr-Bereich (${lo}–${hi})`);
    if (length < 8 || length > 120) fail(`${s.title}: Länge ${length.toFixed(1)} s unplausibel`);
    console.log(`  ✓ ${String(s.day).padStart(2)} ${s.title.padEnd(34)} ${notes.length} Töne · ${length.toFixed(0)} s · Melodie ${lo}–${hi} · ${chords.length} Akkorde`);
  } catch (e) {
    fail(`${s.title}: ${e.message}`);
  }
}

for (let d = 1; d <= 24; d++) {
  if (songForDate(new Date(2026, 11, d, 12)).day !== d) fail(`songForDate(${d}.12.) falsch`);
}
for (const d of [new Date(2026, 10, 29), new Date(2026, 11, 25), new Date(2027, 0, 6)]) {
  if (!songForDate(d)) fail(`songForDate(${d.toDateString()}) leer`);
}

console.log(failures ? `\n❌ ${failures} Fehler` : '\n✅ Alle Lieder ok');
process.exit(failures ? 1 : 0);
