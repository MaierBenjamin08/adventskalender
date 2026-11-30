// Einstieg: Modus (echt / ?test=1), Store + Live-Sync, Rendering, Spin-Ablauf, Testmodus-Steuerung.

import { createStore } from './store.js';
import { now, enableDateSimulation, setSimulatedDate, getSimulatedDate, unlockedUpTo, candlesLit, isUnlocked, nextDoor } from './dates.js';
import { preloadPhotos } from './people.js';
import * as ui from './ui.js';
import { playSpin, showResult, preloadConfetti, isOverlayOpen } from './slot.js';
import { startSnow } from './snow.js';
import { audio } from './audio.js';
import { startWeather, levelFor, describe, getTestWeather, setTestWeather } from './weather.js';
import { setupShake, secretTaps, flySleigh } from './fun.js';
import { startCandleMode, getTestDaytime, setTestDaytime } from './evening.js';
import { memeFor } from './memes.js';

const testMode = new URLSearchParams(location.search).get('test') === '1';
const LIVE_MAX_AGE_MS = 45_000; // nur frisch geöffnete Türchen live mitzeigen (nicht beim Neuladen)

const state = {
  store: null,
  doors: [],          // alle gespeicherten Türchen (sortiert)
  hidden: new Set(),  // Türchen, deren Ergebnis gerade animiert wird → noch nicht verraten
  spinning: false,    // eigener Spin oder Live-Ziehung läuft
  loaded: false,
};
const liveQueue = [];
const sleighTaps = secretTaps(5);
let snow;

const visibleDoors = () => state.doors.filter((d) => !state.hidden.has(d.door));
const findDoor = (n) => visibleDoors().find((d) => d.door === n);
// Meme nur bei frischen Ziehungen (eigener Spin + Live), Historie aller gespeicherten Türchen
const memeOpt = { memeFor: (rec) => memeFor(rec, state.doors) };

function render() {
  const date = now();
  ui.renderCandles(date);
  ui.renderCountdown(date);
  if (!state.loaded) return;
  ui.renderStatus(visibleDoors(), date, { onSpin: startSpin });
  ui.updateDoors(state.doors, date, state.hidden);
  ui.renderStandings(visibleDoors());
  ui.renderHistory(visibleDoors(), (n) => { const r = findDoor(n); if (r) showResult(r); }, date);
}

// ---------------------------------------------------------------------------
// Interaktion
// ---------------------------------------------------------------------------

function onDoorTap(n, el) {
  if (!state.loaded || state.spinning) return;

  // Easter Egg: 5× schnell auf Türchen 24 → Rentierschlitten
  if (n === 24 && !findDoor(24)) {
    const { triggered, streak } = sleighTaps.tap();
    if (triggered) {
      if (!flySleigh()) ui.toast('🦌 Ho, ho, ho!');
      return;
    }
    if (streak >= 2) { ui.shakeDoor(el); return; } // beim schnellen Tippen keine Sprüche-Flut
  }

  const rec = findDoor(n);
  if (rec) return showResult(rec);

  const date = now();
  if (!isUnlocked(n, date)) {
    ui.shakeDoor(el);
    ui.toast(ui.randomSaying());
    return;
  }
  const next = nextDoor(new Set(visibleDoors().map((d) => d.door)));
  if (n === next) startSpin(n);
  else {
    ui.shakeDoor(el);
    ui.toast(`Schön der Reihe nach: erst Türchen ${next}! 🎄`);
  }
}

async function startSpin(n) {
  if (state.spinning || !state.store) return;
  state.spinning = true;
  state.hidden.add(n);
  audio.duck();
  try {
    await playSpin(n, () => state.store.spin(n), memeOpt);
  } finally {
    state.hidden.delete(n);
    state.spinning = false;
    audio.restore();
    // kurz nach dem Schließen rendern → das Türchen klappt sichtbar auf
    setTimeout(render, 150);
    if (liveQueue.length) setTimeout(runLiveQueue, 400);
  }
}

// ---------------------------------------------------------------------------
// Live-Ziehung: Öffnet ein anderes Gerät ein Türchen, läuft hier dieselbe Animation
// mit dem bereits gespeicherten Ergebnis ab (ohne neue Ziehung).
// ---------------------------------------------------------------------------

function canShowLive(d) {
  const fresh = !d.openedAt || Date.now() - d.openedAt.getTime() < LIVE_MAX_AGE_MS;
  const startScreenUp = !document.getElementById('start-screen').hidden;
  const busyWithResultView = isOverlayOpen() && !state.spinning; // statische Ergebnis-Ansicht offen
  return fresh && document.visibilityState === 'visible' && !startScreenUp && !busyWithResultView;
}

async function runLiveQueue() {
  if (state.spinning || !liveQueue.length) return;
  state.spinning = true;
  audio.duck();
  try {
    while (liveQueue.length) {
      const d = liveQueue.shift();
      await playSpin(d.door, () => Promise.resolve({ ...d, drawnByMe: true }), { live: true, ...memeOpt });
      state.hidden.delete(d.door);
      render();
    }
  } finally {
    state.spinning = false;
    audio.restore();
    setTimeout(render, 150);
  }
}

function onDoors(doors) {
  if (state.loaded) {
    const before = new Set(state.doors.map((d) => d.door));
    for (const d of doors) {
      if (before.has(d.door) || state.hidden.has(d.door)) continue;
      if (canShowLive(d)) {
        state.hidden.add(d.door);   // bis zur Enthüllung verdeckt lassen
        liveQueue.push(d);
      } else {
        ui.toast(`Türchen ${d.door} wurde gerade geöffnet!`, { action: 'Ansehen', onAction: () => showResult(d) });
      }
    }
  }
  // Im Testmodus zurückgesetzt? Dann verdeckte Türchen, die es nicht mehr gibt, vergessen
  const exists = new Set(doors.map((d) => d.door));
  state.hidden.forEach((n) => { if (!exists.has(n) && !state.spinning) state.hidden.delete(n); });

  state.doors = doors;
  state.loaded = true;
  render();
  if (liveQueue.length && !state.spinning) runLiveQueue();
}

// ---------------------------------------------------------------------------
// Testmodus
// ---------------------------------------------------------------------------

function isoDay(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function setupTestMode({ weather, candle }) {
  enableDateSimulation();
  document.body.classList.add('is-test');
  const banner = document.getElementById('test-banner');
  banner.hidden = false;
  const input = document.getElementById('test-date');
  input.value = getSimulatedDate() || isoDay(new Date());
  input.onchange = () => { setSimulatedDate(input.value || null); render(); audio.refreshSong(); };
  document.getElementById('test-today').onclick = () => {
    setSimulatedDate(null);
    input.value = isoDay(new Date());
    render();
    audio.refreshSong();
  };
  document.getElementById('test-reset').onclick = async () => {
    if (state.spinning || !confirm('Alle Test-Türchen löschen?')) return;
    try { await state.store.reset(); ui.toast('Test-Türchen zurückgesetzt 🧹'); } catch (e) { ui.toast(e.message); }
  };
  const w = document.getElementById('test-weather');
  w.value = getTestWeather();
  w.onchange = () => { setTestWeather(w.value); weather.refresh(); };
  const dt = document.getElementById('test-daytime');
  dt.value = getTestDaytime();
  dt.onchange = () => { setTestDaytime(dt.value); candle.refresh(); };
  document.getElementById('test-shake').onclick = () => { snow.storm(); audio.gust(); };
}

// ---------------------------------------------------------------------------
// Start-Screen, Musik-Knopf, Wetter
// ---------------------------------------------------------------------------

function showNowPlaying(song = audio.currentSong()) {
  const el = document.getElementById('now-playing');
  el.textContent = `♪ ${song.title}`;
  el.hidden = !audio.isOn();
}

function setupMusicToggle() {
  const btn = document.getElementById('music-toggle');
  const sync = () => {
    const on = audio.isOn();
    btn.setAttribute('aria-pressed', String(on));
    btn.querySelector('.icon-on').hidden = !on;
    btn.querySelector('.icon-off').hidden = on;
    showNowPlaying();
  };
  audio.onSongChange(showNowPlaying);
  btn.onclick = async () => { audio.toggle(); await audio.start(); sync(); };
  sync();
}

function setupStartScreen() {
  const screen = document.getElementById('start-screen');
  if (!audio.isOn()) return; // ohne Musik braucht es keine Nutzer-Geste
  screen.hidden = false;
  const go = async () => {
    screen.removeEventListener('click', go);
    screen.classList.add('is-leaving');
    audio.start();
    setTimeout(() => { screen.hidden = true; }, 600);
  };
  screen.addEventListener('click', go);
  screen.querySelector('button').focus({ preventScroll: true });
}

function showWeather(w) {
  const el = document.getElementById('weather');
  el.textContent = describe(w);
  el.classList.toggle('is-snowing', levelFor(w) > 1);
  el.hidden = false;
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------

async function boot() {
  snow = startSnow(document.getElementById('snow'));
  const weather = startWeather((w) => { snow.setLevel(levelFor(w)); showWeather(w); }, { testMode });
  const candle = startCandleMode({ testMode });
  if (testMode) setupTestMode({ weather, candle });

  // Schneekugel: Schütteln → Schneesturm. iOS fragt einmalig nach (beim ersten Antippen).
  const shake = setupShake(() => { snow.storm(); audio.gust(); });
  document.addEventListener('click', () => shake.requestPermission(), { once: true });

  setupStartScreen();
  setupMusicToggle();
  render(); // Kerzen & Countdown sofort, Rest nach dem ersten Snapshot

  await preloadPhotos();
  ui.buildDoors(onDoorTap);
  preloadConfetti();

  try {
    state.store = await createStore({ testMode });
  } catch (e) {
    showFatal(e.message);
    return;
  }
  if (state.store.mode === 'local') document.getElementById('demo-note').hidden = false;
  state.store.subscribe(onDoors, (e) => ui.toast(e.message, { duration: 6000 }));

  // Sekundentakt: Countdown; bei Tageswechsel (Mitternacht / Testdatum) alles neu
  let dayKey = '';
  setInterval(() => {
    const date = now();
    ui.renderCountdown(date);
    ui.tickStatus(date);
    const key = `${unlockedUpTo(date)}|${candlesLit(date)}|${date.toDateString()}`;
    if (key !== dayKey) { dayKey = key; render(); audio.refreshSong(); }
  }, 1000);
}

function showFatal(msg) {
  const el = document.getElementById('status');
  el.className = 'status-card is-error';
  el.innerHTML = `<p class="status-card__kicker">Oh nein</p><p class="status-card__title">${msg}</p>
    <button class="btn btn--gold" onclick="location.reload()">Neu laden</button>`;
}

boot();
