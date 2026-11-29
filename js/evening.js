// Kerzenmodus: abends/nachts (16:30–7:00 Gerätezeit) wird das Design dunkler und wärmer,
// darüber liegt ein sanft flackerndes Kerzenlicht (CSS: body.is-evening + .candlelight).

import { now } from './dates.js';

const TEST_KEY = 'advent.testDaytime'; // '' = echt, 'day', 'evening'
const FROM = 16.5, UNTIL = 7;          // Stunden

export function isEvening(date = now()) {
  const h = date.getHours() + date.getMinutes() / 60;
  return h >= FROM || h < UNTIL;
}

export const getTestDaytime = () => localStorage.getItem(TEST_KEY) || '';
export function setTestDaytime(v) {
  if (v) localStorage.setItem(TEST_KEY, v); else localStorage.removeItem(TEST_KEY);
}

export function startCandleMode({ testMode = false } = {}) {
  const apply = () => {
    const forced = testMode ? getTestDaytime() : '';
    const on = forced ? forced === 'evening' : isEvening();
    document.body.classList.toggle('is-evening', on);
  };
  apply();
  setInterval(apply, 60_000);
  return { refresh: apply };
}
