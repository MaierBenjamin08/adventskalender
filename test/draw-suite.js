// Gemeinsame Test-Suite für Node (test-draw.mjs) und Browser (test-draw.html).
import {
  PERSONS, DOORS, LAST_BIG_DOOR, initialState, applyDraw, stateFromHistory,
  isFeasible, candidates, drawNext, checkSeason, defaultRng,
} from '../js/draw.js';

// Reproduzierbarer Zufall für einzelne Testläufe
function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function simulate(rng, drawFn = drawNext) {
  const history = [];
  for (let d = 1; d <= DOORS; d++) history.push(drawFn(history, rng));
  return history;
}

// Alternative Ziehung: gleichverteilt über alle machbaren Kandidaten, ohne Gewichtung
// → prüft, dass JEDER angebotene Kandidat wirklich in keine Sackgasse führt.
function drawUniform(history, rng) {
  const c = candidates(stateFromHistory(history));
  if (!c.length) throw new Error(`Sackgasse bei Türchen ${history.length + 1}`);
  const { recipient, giver, size } = c[Math.floor(rng() * c.length)];
  return { recipient, giver, size };
}

export function runSuite({ seasons = 10000, log = console.log } = {}) {
  let failures = 0;
  const fail = (msg) => { failures++; if (failures <= 20) log('  ✗ ' + msg); };
  const t0 = performance.now();

  // 1) Grundlagen
  log('1) Startzustand & Regelprüfer');
  if (!isFeasible(initialState())) fail('Startzustand nicht machbar');
  const bad = [
    { name: 'zwei große hintereinander', h: [
      { recipient: 'tina', giver: 'lydia', size: 'gross' },
      { recipient: 'lydia', giver: 'tina', size: 'gross' }] },
    { name: 'dreimal dieselbe Person', h: [
      { recipient: 'tina', giver: 'lydia', size: 'klein' },
      { recipient: 'tina', giver: 'lydia', size: 'klein' },
      { recipient: 'tina', giver: 'benjamin', size: 'klein' }] },
    { name: 'Selbstbeschenkung', h: [{ recipient: 'tina', giver: 'tina', size: 'klein' }] },
  ];
  for (const { name, h } of bad) {
    if (checkSeason(h, { complete: false }).length === 0) fail(`Prüfer erkennt „${name}“ nicht`);
  }
  try {
    let s = initialState();
    s = applyDraw(s, { recipient: 'tina', giver: 'lydia', size: 'gross' });
    applyDraw(s, { recipient: 'tina', giver: 'lydia', size: 'gross' });
    fail('applyDraw erlaubt überzogenes Kontingent');
  } catch { /* erwartet */ }

  // 2) Haupttest: echte Ziehung, echter Zufall
  log(`2) ${seasons} Saisons mit drawNext (crypto-Zufall)`);
  const bigAt = new Array(DOORS + 1).fill(0);
  const recAt = PERSONS.map(() => new Array(DOORS + 1).fill(0));
  const lastBigAt = new Array(DOORS + 1).fill(0);
  const firstBigAt = new Array(DOORS + 1).fill(0);
  const seen = new Set();
  for (let i = 0; i < seasons; i++) {
    let h;
    try { h = simulate(defaultRng); } catch (e) { fail(`Saison ${i}: ${e.message}`); continue; }
    const errs = checkSeason(h, { complete: true });
    if (errs.length) fail(`Saison ${i}: ${errs.join('; ')}`);
    let first = 0, last = 0;
    h.forEach((d, k) => {
      if (d.size === 'gross') { bigAt[k + 1]++; if (!first) first = k + 1; last = k + 1; }
      recAt[PERSONS.indexOf(d.recipient)][k + 1]++;
    });
    firstBigAt[first]++; lastBigAt[last]++;
    seen.add(h.map(d => d.recipient[0] + d.giver[0] + d.size[0]).join(''));
  }

  // 3) Härtetests
  log('3) Härtetests: gleichverteilte Kandidatenwahl (2000×), extreme RNGs');
  for (let i = 0; i < 2000; i++) {
    try {
      const h = simulate(mulberry32(i), drawUniform);
      const errs = checkSeason(h, { complete: true });
      if (errs.length) fail(`Uniform ${i}: ${errs.join('; ')}`);
    } catch (e) { fail(`Uniform ${i}: ${e.message}`); }
  }
  for (const [name, rng] of [['immer 0', () => 0], ['immer 0.9999', () => 0.9999999], ['immer 0.5', () => 0.5]]) {
    for (const fn of [drawNext, drawUniform]) {
      try {
        const errs = checkSeason(simulate(rng, fn), { complete: true });
        if (errs.length) fail(`RNG ${name}: ${errs.join('; ')}`);
      } catch (e) { fail(`RNG ${name}: ${e.message}`); }
    }
  }

  const ms = performance.now() - t0;

  // Statistik
  const pct = (x) => (100 * x / seasons).toFixed(1).padStart(5) + '%';
  log('');
  log('Statistik (Anteil der Saisons):');
  log('Türchen | groß  | ' + PERSONS.map(p => p.padEnd(8)).join(' | '));
  for (let d = 1; d <= DOORS; d++) {
    log(`  ${String(d).padStart(2)}    |${pct(bigAt[d])} | ` + PERSONS.map((_, r) => pct(recAt[r][d]).padEnd(8)).join(' | '));
  }
  const fmt = (arr) => arr.map((v, d) => v ? `${d}:${(100 * v / seasons).toFixed(0)}%` : '').filter(Boolean).join(' ');
  log('Erstes großes Geschenk in Türchen: ' + fmt(firstBigAt));
  log('Letztes großes Geschenk in Türchen: ' + fmt(lastBigAt));
  log(`Verschiedene Saisons: ${seen.size} von ${seasons}`);
  log('');
  log(failures === 0
    ? `✅ Alle Tests bestanden (${(ms / 1000).toFixed(1)} s)`
    : `❌ ${failures} Fehler (${(ms / 1000).toFixed(1)} s)`);
  return failures;
}
