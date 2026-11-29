// Datumslogik: Freischaltung, Adventskerzen, Countdown, simuliertes Datum (Testmodus).
// Alles in Gerätezeit (die Handys stehen auf Europe/Berlin).

import { DOORS } from './draw.js';

export const YEAR = 2026;
const TEST_DATE_KEY = 'advent.testDate'; // 'YYYY-MM-DD'

let simulatedDate = null; // nur im Testmodus gesetzt

export function enableDateSimulation() {
  simulatedDate = localStorage.getItem(TEST_DATE_KEY);
}

export function setSimulatedDate(isoDay) {
  simulatedDate = isoDay || null;
  if (simulatedDate) localStorage.setItem(TEST_DATE_KEY, simulatedDate);
  else localStorage.removeItem(TEST_DATE_KEY);
}

export function getSimulatedDate() {
  return simulatedDate;
}

/** Aktuelle Zeit – im Testmodus der simulierte Tag mit der echten Uhrzeit. */
export function now() {
  const real = new Date();
  if (!simulatedDate) return real;
  const [y, m, d] = simulatedDate.split('-').map(Number);
  return new Date(y, m - 1, d, real.getHours(), real.getMinutes(), real.getSeconds(), real.getMilliseconds());
}

/** Höchstes freigeschaltetes Türchen (0 = noch keins). Türchen N ab N.12. 00:00. */
export function unlockedUpTo(date = now()) {
  if (date < new Date(YEAR, 11, 1)) return 0;
  if (date.getFullYear() > YEAR) return DOORS;
  return Math.min(date.getDate(), DOORS);
}

export function isUnlocked(door, date = now()) {
  return door <= unlockedUpTo(date);
}

/** Ältestes noch ungeöffnetes Türchen (oder null, wenn alle offen). */
export function nextDoor(openedDoors) {
  for (let n = 1; n <= DOORS; n++) if (!openedDoors.has(n)) return n;
  return null;
}

/** Das Türchen, das gerade gedreht werden darf – oder null. */
export function spinnableDoor(openedDoors, date = now()) {
  const n = nextDoor(openedDoors);
  return n !== null && isUnlocked(n, date) ? n : null;
}

/** Die vier Adventssonntage: 4. Advent = letzter Sonntag vor dem 25.12. */
export function adventSundays(year = YEAR) {
  const xmas = new Date(year, 11, 25);
  const back = xmas.getDay() === 0 ? 7 : xmas.getDay();
  const fourth = new Date(year, 11, 25 - back);
  return [3, 2, 1, 0].map(w => new Date(year, 11, fourth.getDate() - 7 * w));
}

/** Anzahl brennender Kerzen (0–4). */
export function candlesLit(date = now()) {
  const year = date.getMonth() === 0 ? date.getFullYear() - 1 : date.getFullYear(); // Januar: Kerzen noch an
  return adventSundays(year).filter(d => date >= d).length;
}

/** Zeit bis Heiligabend 24.12. 00:00 (ms, ≥ 0). */
export function msUntilChristmasEve(date = now()) {
  return Math.max(0, new Date(YEAR, 11, 24) - date);
}

export function formatDateTime(d) {
  return d.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}
