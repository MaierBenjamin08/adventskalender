// Auslosungslogik – rein funktional, kein DOM, kein Firebase.
// Läuft im Browser und in Node (test/test-draw.mjs).

export const PERSONS = ['tina', 'lydia', 'benjamin'];
export const DOORS = 24;
export const LAST_BIG_DOOR = 21;
export const BIG_PER_PAIR = 1;
export const SMALL_PER_PAIR = 3;
export const MAX_SPREAD = 2;   // max(erhalten) - min(erhalten) nach jedem Türchen
export const MAX_STREAK = 2;   // gleiche Person höchstens 2× direkt hintereinander

const N = PERSONS.length;
const PER_PERSON = (N - 1) * (BIG_PER_PAIR + SMALL_PER_PAIR); // 8

// ---------------------------------------------------------------------------
// Zustand
// ---------------------------------------------------------------------------
// quota[r][g] = { gross, klein } noch offen (Empfänger r, Schenker g)
// door        = nächstes zu öffnendes Türchen (1-basiert)
// last/streak = letzter Empfänger (Index, -1 = keiner) und Länge seiner Serie
// prevBig     = war das vorige Türchen ein großes Geschenk?

export function initialState() {
  const quota = PERSONS.map((_, r) =>
    PERSONS.map((_, g) => (r === g ? { gross: 0, klein: 0 } : { gross: BIG_PER_PAIR, klein: SMALL_PER_PAIR })));
  return { quota, door: 1, last: -1, streak: 0, prevBig: false };
}

/** Wendet eine Ziehung an (immutable). Wirft bei Regelverstoß. */
export function applyDraw(state, { recipient, giver, size }) {
  const r = PERSONS.indexOf(recipient), g = PERSONS.indexOf(giver);
  if (r < 0 || g < 0 || r === g) throw new Error(`Ungültiges Paar ${recipient} ← ${giver}`);
  if (size !== 'gross' && size !== 'klein') throw new Error(`Ungültige Größe ${size}`);
  if (state.quota[r][g][size] <= 0) throw new Error(`Kein Kontingent mehr: ${recipient} ← ${giver} (${size})`);
  const quota = state.quota.map(row => row.map(c => ({ ...c })));
  quota[r][g][size]--;
  return {
    quota,
    door: state.door + 1,
    last: r,
    streak: state.last === r ? state.streak + 1 : 1,
    prevBig: size === 'gross',
  };
}

/** Rekonstruiert den Zustand aus den bereits geöffneten Türchen (sortiert nach Nummer). */
export function stateFromHistory(history) {
  return history.reduce(applyDraw, initialState());
}

// ---------------------------------------------------------------------------
// Machbarkeitsprüfung
// ---------------------------------------------------------------------------
// Für die Regeln ist egal, VON WEM ein Geschenk kommt – Kontingente sind pro
// Paar fest, also lässt sich jede Empfänger-Wahl einem passenden Schenker
// zuordnen. Daher reicht ein kompakter Zustand pro Empfänger:
//   big[r] ∈ 0..2, small[r] ∈ 0..6, plus last/streak/prevBig.
// Das sind < 21³·4·3·2 ≈ 222k Zustände → DFS mit Memo ist exakt und schnell.

const memo = new Map();

function compactKey(big, small, last, streak, prevBig) {
  let k = 0;
  for (let r = 0; r < N; r++) k = k * 21 + big[r] * 7 + small[r];
  return ((k * 4 + (last + 1)) * 3 + streak) * 2 + (prevBig ? 1 : 0);
}

function received(big, small, r) {
  return PER_PERSON - big[r] - small[r];
}

function spreadOk(big, small) {
  let lo = Infinity, hi = -Infinity;
  for (let r = 0; r < N; r++) {
    const c = received(big, small, r);
    if (c < lo) lo = c;
    if (c > hi) hi = c;
  }
  return hi - lo <= MAX_SPREAD;
}

/** Darf im nächsten Türchen Empfänger r ein Geschenk der Größe size bekommen? (nur lokale Regeln) */
function moveAllowed(big, small, last, streak, prevBig, door, r, size) {
  if (r === last && streak >= MAX_STREAK) return false;
  if (size === 'gross') {
    if (big[r] === 0 || door > LAST_BIG_DOOR || prevBig) return false;
  } else if (small[r] === 0) return false;
  // Spread nach dem Zug prüfen
  const b = big.slice(), s = small.slice();
  if (size === 'gross') b[r]--; else s[r]--;
  return spreadOk(b, s);
}

/** true ⇔ die restlichen Türchen lassen sich regelkonform füllen. */
function feasibleCompact(big, small, last, streak, prevBig) {
  let remaining = 0;
  for (let r = 0; r < N; r++) remaining += big[r] + small[r];
  if (remaining === 0) return true;

  const key = compactKey(big, small, last, streak, prevBig);
  const cached = memo.get(key);
  if (cached !== undefined) return cached;

  const door = DOORS - remaining + 1;
  let ok = false;
  outer:
  for (let r = 0; r < N; r++) {
    for (const size of ['gross', 'klein']) {
      if (!moveAllowed(big, small, last, streak, prevBig, door, r, size)) continue;
      const b = big.slice(), s = small.slice();
      if (size === 'gross') b[r]--; else s[r]--;
      if (feasibleCompact(b, s, r, r === last ? streak + 1 : 1, size === 'gross')) { ok = true; break outer; }
    }
  }
  memo.set(key, ok);
  return ok;
}

function compact(state) {
  const big = [], small = [];
  for (let r = 0; r < N; r++) {
    let b = 0, s = 0;
    for (let g = 0; g < N; g++) { b += state.quota[r][g].gross; s += state.quota[r][g].klein; }
    big.push(b); small.push(s);
  }
  return { big, small };
}

export function isFeasible(state) {
  const { big, small } = compact(state);
  return feasibleCompact(big, small, state.last, state.streak, state.prevBig);
}

// ---------------------------------------------------------------------------
// Kandidaten & Ziehung
// ---------------------------------------------------------------------------

/** Alle (Empfänger, Schenker, Größe), die regelkonform sind UND danach machbar bleiben. */
export function candidates(state) {
  if (state.door > DOORS) return [];
  const { big, small } = compact(state);
  const out = [];
  for (let r = 0; r < N; r++) {
    for (const size of ['gross', 'klein']) {
      if (!moveAllowed(big, small, state.last, state.streak, state.prevBig, state.door, r, size)) continue;
      const b = big.slice(), s = small.slice();
      if (size === 'gross') b[r]--; else s[r]--;
      if (!feasibleCompact(b, s, r, r === state.last ? state.streak + 1 : 1, size === 'gross')) continue;
      // Machbar → jeder Schenker mit Restkontingent ist gleichwertig
      for (let g = 0; g < N; g++) {
        const q = state.quota[r][g][size];
        if (q > 0) out.push({ recipient: PERSONS[r], giver: PERSONS[g], size, weight: q });
      }
    }
  }
  return out;
}

/**
 * Wahrscheinlichkeit, dass das aktuelle Türchen groß wird.
 * k große auf m Türchen (door..21) ohne Nachbarschaft: es gibt C(m-k+1, k)
 * solcher Platzierungen, davon C(m-k, k-1) mit einem großen im ersten Türchen
 * ⇒ P = k / (m-k+1). Damit sind die großen Geschenke gleichverteilt über alle
 * zulässigen Muster in 1–21 – weder vorne geklumpt noch hinten gestaut.
 */
export function bigProbability(state) {
  const { big } = compact(state);
  const k = big.reduce((a, b) => a + b, 0);
  const m = LAST_BIG_DOOR - state.door + 1;
  if (k === 0 || m <= 0 || state.prevBig) return 0;
  return Math.min(1, k / (m - k + 1));
}

export const defaultRng = (() => {
  const c = globalThis.crypto;
  if (c && typeof c.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    return () => { c.getRandomValues(buf); return buf[0] / 2 ** 32; };
  }
  return Math.random;
})();

function pickWeighted(items, rng) {
  const total = items.reduce((a, it) => a + it.weight, 0);
  let x = rng() * total;
  for (const it of items) { if ((x -= it.weight) < 0) return it; }
  return items[items.length - 1];
}

/**
 * Zieht das nächste Türchen.
 * 1. Größe: groß mit P = bigProbability (s. o.); fällt auf die andere Größe
 *    zurück, falls für die gezogene nichts machbar ist (z. B. Spread/Serie).
 * 2. Empfänger+Schenker: gewichtet nach Restkontingent („Griff in den Sack“).
 * Da nur machbare Kandidaten gezogen werden und der Start machbar ist, gibt es
 * per Induktion nie eine Sackgasse.
 */
export function drawNext(history, rng = defaultRng) {
  const state = stateFromHistory(history);
  const cands = candidates(state);
  if (cands.length === 0) {
    throw new Error(state.door > DOORS ? 'Alle Türchen sind schon offen.' : `Sackgasse bei Türchen ${state.door} – sollte nie passieren!`);
  }
  const bigC = cands.filter(c => c.size === 'gross');
  const smallC = cands.filter(c => c.size === 'klein');
  let pool;
  if (bigC.length === 0) pool = smallC;
  else if (smallC.length === 0) pool = bigC;
  else pool = rng() < bigProbability(state) ? bigC : smallC;
  const { recipient, giver, size } = pickWeighted(pool, rng);
  return { recipient, giver, size };
}

// ---------------------------------------------------------------------------
// Regelprüfung einer (Teil-)Saison – für Tests und als Plausibilitätscheck
// ---------------------------------------------------------------------------

/** Liefert eine Liste von Regelverstößen (leer = alles ok). complete=true prüft auch die Endbilanz. */
export function checkSeason(history, { complete = history.length === DOORS } = {}) {
  const errors = [];
  const got = Object.fromEntries(PERSONS.map(p => [p, 0]));
  const pair = {};
  let streak = 0;
  history.forEach((d, i) => {
    const door = i + 1;
    if (!PERSONS.includes(d.recipient) || !PERSONS.includes(d.giver)) errors.push(`#${door}: unbekannte Person`);
    if (d.recipient === d.giver) errors.push(`#${door}: Selbstbeschenkung`);
    if (d.size === 'gross' && door > LAST_BIG_DOOR) errors.push(`#${door}: großes Geschenk nach ${LAST_BIG_DOOR}`);
    if (d.size === 'gross' && i > 0 && history[i - 1].size === 'gross') errors.push(`#${door}: zwei große hintereinander`);
    streak = i > 0 && history[i - 1].recipient === d.recipient ? streak + 1 : 1;
    if (streak > MAX_STREAK) errors.push(`#${door}: ${d.recipient} ${streak}× hintereinander`);
    got[d.recipient]++;
    const counts = Object.values(got);
    if (Math.max(...counts) - Math.min(...counts) > MAX_SPREAD) errors.push(`#${door}: Abstand > ${MAX_SPREAD}`);
    const key = `${d.recipient}<${d.giver}:${d.size}`;
    pair[key] = (pair[key] || 0) + 1;
    const limit = d.size === 'gross' ? BIG_PER_PAIR : SMALL_PER_PAIR;
    if (pair[key] > limit) errors.push(`#${door}: Kontingent ${key} überschritten`);
  });
  if (history.length > DOORS) errors.push('mehr als 24 Türchen');
  if (complete) {
    for (const r of PERSONS) for (const g of PERSONS) {
      if (r === g) continue;
      if ((pair[`${r}<${g}:gross`] || 0) !== BIG_PER_PAIR) errors.push(`Ende: ${r}<${g} groß ≠ ${BIG_PER_PAIR}`);
      if ((pair[`${r}<${g}:klein`] || 0) !== SMALL_PER_PAIR) errors.push(`Ende: ${r}<${g} klein ≠ ${SMALL_PER_PAIR}`);
    }
  }
  return errors;
}
