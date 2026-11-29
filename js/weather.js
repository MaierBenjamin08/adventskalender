// Echtes Wetter in Regensburg (Open-Meteo, ohne API-Schlüssel) → Schneemenge in der App.

const API = 'https://api.open-meteo.com/v1/forecast?latitude=49.0134&longitude=12.1016'
  + '&current=temperature_2m,snowfall,weather_code&timezone=Europe%2FBerlin';
const REFRESH_MS = 15 * 60 * 1000;
const TEST_KEY = 'advent.testWeather';

// WMO-Wettercodes: https://open-meteo.com/en/docs (Abschnitt „Weather variable documentation“)
const SNOW = { 71: 'leichter Schneefall', 73: 'Schneefall', 75: 'starker Schneefall', 77: 'Schneegriesel', 85: 'Schneeschauer', 86: 'starke Schneeschauer' };
function label(code) {
  if (SNOW[code]) return SNOW[code];
  if (code === 0) return 'klar';
  if (code <= 2) return 'leicht bewölkt';
  if (code === 3) return 'bewölkt';
  if (code === 45 || code === 48) return 'Nebel';
  if (code >= 51 && code <= 57) return 'Nieselregen';
  if (code >= 61 && code <= 67) return 'Regen';
  if (code >= 80 && code <= 82) return 'Regenschauer';
  if (code >= 95) return 'Gewitter';
  return '';
}

/** Schneestärke für die App: ohne Schnee nur ein paar Flocken, bei Schneefall deutlich mehr. */
export function levelFor({ code, snowfall }) {
  if (code === 75 || code === 86 || snowfall >= 1) return 2.6;
  if (code === 73 || code === 85 || snowfall >= 0.3) return 1.9;
  if (code === 71 || code === 77 || snowfall > 0) return 1.35;
  return 0.55;
}

export function describe(w) {
  const t = `${Math.round(w.temp)} °C`.replace('-', '−');
  return SNOW[w.code] || w.snowfall > 0
    ? `❄️ In Regensburg schneit es gerade · ${t}`
    : `Regensburg · ${t}${label(w.code) ? ' · ' + label(w.code) : ''}`;
}

// Für den Testmodus: Wetter vorgeben
export const TEST_PRESETS = {
  none: { code: 3, snowfall: 0, temp: 2 },
  light: { code: 71, snowfall: 0.1, temp: -1 },
  heavy: { code: 75, snowfall: 1.6, temp: -4 },
};
export const getTestWeather = () => localStorage.getItem(TEST_KEY) || '';
export function setTestWeather(key) {
  if (key) localStorage.setItem(TEST_KEY, key); else localStorage.removeItem(TEST_KEY);
}

async function fetchWeather() {
  const r = await fetch(API, { cache: 'no-store' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const { current } = await r.json();
  return { code: current.weather_code, snowfall: current.snowfall ?? 0, temp: current.temperature_2m };
}

/**
 * Ruft onUpdate(weather) sofort und danach alle 15 Minuten auf.
 * Fehler (offline, API down) werden ignoriert – dann bleibt der Schnee einfach, wie er ist.
 */
export function startWeather(onUpdate, { testMode = false } = {}) {
  const tick = async () => {
    const preset = testMode && TEST_PRESETS[getTestWeather()];
    if (preset) return onUpdate(preset);
    try { onUpdate(await fetchWeather()); } catch { /* kein Wetter → Standard-Schnee */ }
  };
  tick();
  setInterval(tick, REFRESH_MS);
  return { refresh: tick };
}
