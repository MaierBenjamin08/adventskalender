// Einstieg: Modus (echt / ?test=1), Store + Live-Sync, Rendering, Spin-Ablauf, Testmodus-Steuerung.

import { createStore } from './store.js';
import { now, enableDateSimulation, setSimulatedDate, getSimulatedDate, unlockedUpTo, candlesLit, isUnlocked, nextDoor } from './dates.js';
import { preloadPhotos } from './people.js';
import * as ui from './ui.js';
import { playSpin, showResult, preloadConfetti } from './slot.js';
import { startSnow } from './snow.js';
import { audio } from './audio.js';

const testMode = new URLSearchParams(location.search).get('test') === '1';

const state = {
  store: null,
  doors: [],          // alle gespeicherten Türchen (sortiert)
  hiddenDoor: null,   // Türchen, das gerade animiert wird → noch nicht verraten
  spinning: false,
  loaded: false,
};

const visibleDoors = () => (state.hiddenDoor ? state.doors.filter((d) => d.door !== state.hiddenDoor) : state.doors);
const findDoor = (n) => visibleDoors().find((d) => d.door === n);

function render() {
  const date = now();
  ui.renderCandles(date);
  ui.renderCountdown(date);
  if (!state.loaded) return;
  ui.renderStatus(visibleDoors(), date, { onSpin: startSpin });
  ui.updateDoors(state.doors, date, state.hiddenDoor);
  ui.renderStandings(visibleDoors());
  ui.renderHistory(visibleDoors(), (n) => { const r = findDoor(n); if (r) showResult(r); }, date);
}

// ---------------------------------------------------------------------------
// Interaktion
// ---------------------------------------------------------------------------

function onDoorTap(n, el) {
  if (!state.loaded || state.spinning) return;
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
  state.hiddenDoor = n;
  audio.duck();
  try {
    await playSpin(n, () => state.store.spin(n));
  } finally {
    state.hiddenDoor = null;
    state.spinning = false;
    audio.restore();
    // kurz nach dem Schließen rendern → das Türchen klappt sichtbar auf
    setTimeout(render, 150);
  }
}

function onDoors(doors) {
  if (state.loaded) {
    const before = new Set(state.doors.map((d) => d.door));
    for (const d of doors) {
      if (!before.has(d.door) && d.door !== state.hiddenDoor) {
        ui.toast(`Türchen ${d.door} wurde gerade geöffnet!`, { action: 'Ansehen', onAction: () => showResult(d) });
      }
    }
  }
  state.doors = doors;
  state.loaded = true;
  render();
}

// ---------------------------------------------------------------------------
// Testmodus
// ---------------------------------------------------------------------------

function isoDay(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function setupTestMode() {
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
}

// ---------------------------------------------------------------------------
// Start-Screen & Musik-Knopf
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

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------

async function boot() {
  if (testMode) setupTestMode();
  setupStartScreen();
  setupMusicToggle();
  startSnow(document.getElementById('snow'));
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
