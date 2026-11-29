// Rendering der Hauptseite: Kerzen, Countdown, Status-Karte, Türchen-Raster, Rangliste, Verlauf, Toasts.

import { DOORS } from './draw.js';
import { ORDER, avatarHTML, nameOf } from './people.js';
import { adventSundays, candlesLit, msUntilChristmasEve, unlockedUpTo, nextDoor, YEAR } from './dates.js';

const $ = (sel) => document.querySelector(sel);

// Durchgemischte Anordnung wie bei einem echten Adventskalender
const LAYOUT = [13, 2, 19, 7, 24, 10, 4, 16, 21, 1, 11, 18, 6, 14, 23, 9, 3, 20, 12, 17, 5, 22, 8, 15];

const SAYINGS = [
  'Nicht schummeln! 🎅',
  'Der Weihnachtsmann sieht alles 👀',
  'Geduld ist auch ein Geschenk. Ein kleines.',
  'Netter Versuch. Ab auf die Unartig-Liste 📜',
  'Die Wichtel haben hier noch abgeschlossen 🔒',
  'Psst … das Rentier schläft noch 🦌',
  'Vorfreude ist die schönste Freude. Sagt man jedenfalls.',
  'Dieses Türchen hält noch Winterschlaf ❄️',
  'Finger weg, gleich kommt die Glühweinkontrolle 🍷',
  'Hier wird noch gebastelt und gekleistert ✂️',
  'So früh? Der Lebkuchen ist noch nicht mal gebacken 🍪',
  'Klopf, klopf. – Wer ist da? – Noch nicht Dezember genug.',
  'Zu früh! Die Elfen sind noch in der Mittagspause 🧝',
  'Rudolph hat das gesehen. Und er petzt 🔴',
  'Das Christkind sagt: Nein.',
  'Schütteln hilft auch nicht 🙃',
];
let lastSaying = -1;
export function randomSaying() {
  let i;
  do { i = Math.floor(Math.random() * SAYINGS.length); } while (i === lastSaying);
  lastSaying = i;
  return SAYINGS[i];
}

const WEEKDAY = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const pad = (n) => String(n).padStart(2, '0');
export function formatWhen(d) {
  if (!d) return '';
  return `${WEEKDAY[d.getDay()]}, ${pad(d.getDate())}.${pad(d.getMonth() + 1)}., ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export const sizeLabel = (size) => (size === 'gross' ? 'großes Geschenk' : 'kleines Geschenk');
export const sizeIcon = (size) => (size === 'gross' ? '🎁' : '🎀');

// ---------------------------------------------------------------------------
// Kerzen & Countdown
// ---------------------------------------------------------------------------

export function renderCandles(date) {
  const lit = candlesLit(date);
  const sundays = adventSundays();
  $('#candles').innerHTML = sundays.map((d, i) => `
    <div class="candle ${i < lit ? 'is-lit' : ''}" style="--i:${i}">
      <div class="candle__flame"><span></span></div>
      <div class="candle__wick"></div>
      <div class="candle__body"><span>${i + 1}</span></div>
      <div class="candle__date">${pad(d.getDate())}.${pad(d.getMonth() + 1)}.</div>
    </div>`).join('');
  $('#advent-label').textContent = lit === 0 ? 'Bald ist Advent' : `${lit}. Advent`;
}

export function renderCountdown(date) {
  const ms = msUntilChristmasEve(date);
  const el = $('#countdown');
  if (ms <= 0) {
    el.innerHTML = `<p class="countdown__done">Frohe Weihnachten! 🎄</p>`;
    return;
  }
  const s = Math.floor(ms / 1000);
  const parts = [[Math.floor(s / 86400), 'Tage'], [Math.floor(s / 3600) % 24, 'Std'], [Math.floor(s / 60) % 60, 'Min'], [s % 60, 'Sek']];
  el.innerHTML = `<p class="countdown__label">bis Heiligabend</p><div class="countdown__units">` +
    parts.map(([v, l]) => `<div class="countdown__unit"><span class="countdown__num">${pad(v)}</span><span class="countdown__lbl">${l}</span></div>`).join('') +
    `</div>`;
}

function formatDuration(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60, sec = s % 60;
  if (d > 0) return `${d} ${d === 1 ? 'Tag' : 'Tagen'} ${h} Std`;
  return `${pad(h)}:${pad(m)}:${pad(sec)}`;
}

// ---------------------------------------------------------------------------
// Status-Karte (was ist gerade dran?)
// ---------------------------------------------------------------------------

export function renderStatus(doors, date, { onSpin }) {
  const opened = new Set(doors.map((d) => d.door));
  const next = nextDoor(opened);
  const unlocked = unlockedUpTo(date);
  const el = $('#status');

  if (next === null) {
    el.className = 'status-card is-done';
    el.innerHTML = `<p class="status-card__kicker">Alle 24 Türchen sind offen</p><p class="status-card__title">Frohe Weihnachten! 🎄</p>`;
    return;
  }
  if (next <= unlocked) {
    const backlog = unlocked - next;
    el.className = 'status-card is-ready';
    el.innerHTML = `
      <p class="status-card__kicker">${next === unlocked ? 'Heute dran' : 'Nachholen'}</p>
      <p class="status-card__title">Türchen ${next} wartet!</p>
      ${backlog > 0 ? `<p class="status-card__sub">Danach ${backlog === 1 ? 'noch 1 weiteres' : `noch ${backlog} weitere`} bis heute.</p>` : ''}
      <button class="btn btn--gold" data-spin="${next}">Jetzt drehen 🎰</button>`;
    el.querySelector('[data-spin]').onclick = () => onSpin(next);
    return;
  }
  const unlockAt = new Date(YEAR, 11, next);
  el.className = 'status-card is-waiting';
  el.innerHTML = `
    <p class="status-card__kicker">Nächstes Türchen: ${next}</p>
    <p class="status-card__title" data-countdown-to="${unlockAt.getTime()}">in ${formatDuration(unlockAt - date)}</p>
    <p class="status-card__sub">${next === 1 ? 'Ab 1. Dezember geht’s los.' : 'Bis dahin: Plätzchen essen.'}</p>`;
}

/** Aktualisiert nur den Countdown-Text der Status-Karte (jede Sekunde). */
export function tickStatus(date) {
  const el = document.querySelector('[data-countdown-to]');
  if (el) el.textContent = 'in ' + formatDuration(Number(el.dataset.countdownTo) - date);
}

// ---------------------------------------------------------------------------
// Türchen-Raster – einmal aufbauen, danach nur Klassen/Inhalte aktualisieren,
// damit das Aufklappen als CSS-Transition sichtbar wird.
// ---------------------------------------------------------------------------

const doorEls = new Map();

export function buildDoors(onTap) {
  const grid = $('#doors');
  grid.innerHTML = '';
  LAYOUT.forEach((n, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'door';
    b.dataset.door = n;
    b.style.setProperty('--tone', i % 3);
    b.innerHTML = `
      <span class="door__inside"></span>
      <span class="door__panel tone-${(i * 7 + n) % 3}">
        <span class="door__num">${n}</span>
        ${n === DOORS ? '<span class="door__star">★</span>' : ''}
        <span class="door__knob"></span>
      </span>`;
    b.addEventListener('click', () => onTap(n, b));
    b.addEventListener('animationend', () => b.classList.remove('is-shaking'));
    grid.appendChild(b);
    doorEls.set(n, b);
  });
}

/** hidden: Set der Türchen, deren Ergebnis gerade (noch) animiert wird → noch nicht verraten */
export function updateDoors(doors, date, hidden = new Set()) {
  const byNum = new Map(doors.map((d) => [d.door, d]));
  const opened = new Set(doors.map((d) => d.door));
  hidden.forEach((n) => opened.delete(n));
  const next = nextDoor(opened);
  const unlocked = unlockedUpTo(date);

  for (const [n, el] of doorEls) {
    const rec = hidden.has(n) ? null : byNum.get(n);
    let state = 'locked';
    if (rec) state = 'open';
    else if (n === next && n <= unlocked) state = 'ready';
    else if (n <= unlocked) state = 'waiting';
    if (hidden.has(n)) state = 'spinning';

    if (el.dataset.state !== state) {
      el.dataset.state = state;
      el.className = `door is-${state}`;
    }
    const insideKey = rec ? `${rec.recipient}|${rec.size}` : '';
    if (el.dataset.inside !== insideKey) {
      el.dataset.inside = insideKey;
      el.querySelector('.door__inside').innerHTML = rec
        ? `${avatarHTML(rec.recipient, { size: 'sm' })}<span class="door__tag ${rec.size === 'gross' ? 'is-big' : ''}">${rec.size === 'gross' ? 'GROSS' : 'klein'}</span>`
        : '';
    }
    const label = rec
      ? `Türchen ${n}: ${nameOf(rec.recipient)} bekommt ein ${sizeLabel(rec.size)} von ${nameOf(rec.giver)}`
      : state === 'ready' ? `Türchen ${n}: jetzt drehen` : `Türchen ${n}: ${state === 'locked' ? 'noch verschlossen' : 'wartet'}`;
    el.setAttribute('aria-label', label);
  }
}

export function shakeDoor(el) {
  el.classList.remove('is-shaking');
  void el.offsetWidth; // Animation neu starten
  el.classList.add('is-shaking');
}

// ---------------------------------------------------------------------------
// Rangliste & Verlauf
// ---------------------------------------------------------------------------

export function renderStandings(doors) {
  const stats = Object.fromEntries(ORDER.map((id) => [id, { big: 0, small: 0, given: 0 }]));
  for (const d of doors) {
    stats[d.recipient][d.size === 'gross' ? 'big' : 'small']++;
    stats[d.giver].given++;
  }
  $('#standings').innerHTML = ORDER.map((id) => {
    const s = stats[id];
    const pips = (n, of, cls) => Array.from({ length: of }, (_, i) => `<span class="pip ${cls} ${i < n ? 'is-on' : ''}"></span>`).join('');
    return `
      <article class="person">
        ${avatarHTML(id, { size: 'md' })}
        <div class="person__body">
          <h3 class="person__name">${nameOf(id)} <span class="person__total">${s.big + s.small}/8</span></h3>
          <p class="person__line">🎁 ${s.big}/2 groß · 🎀 ${s.small}/6 klein</p>
          <div class="pips" role="img" aria-label="${s.big} von 2 großen, ${s.small} von 6 kleinen Geschenken">
            ${pips(s.big, 2, 'pip--big')}<span class="pips__gap"></span>${pips(s.small, 6, 'pip--small')}
          </div>
          <p class="person__given">verschenkt: ${s.given}/8</p>
        </div>
      </article>`;
  }).join('');
}

export function renderHistory(doors, onOpen, date) {
  const el = $('#history');
  if (!doors.length) {
    el.innerHTML = `<li class="history__empty">Noch kein Türchen offen. ${date < new Date(YEAR, 11, 1) ? 'Am 1. Dezember geht’s los!' : ''}</li>`;
    return;
  }
  el.innerHTML = [...doors].reverse().map((d) => `
    <li>
      <button class="history__row" data-door="${d.door}">
        <span class="history__num">${d.door}</span>
        ${avatarHTML(d.recipient, { size: 'xs' })}
        <span class="history__text">
          <strong>${nameOf(d.recipient)}</strong> ← ${nameOf(d.giver)}
          <small>${formatWhen(d.openedAt)}</small>
        </span>
        <span class="history__size ${d.size === 'gross' ? 'is-big' : ''}">${sizeIcon(d.size)} ${d.size === 'gross' ? 'groß' : 'klein'}</span>
      </button>
    </li>`).join('');
  el.querySelectorAll('[data-door]').forEach((b) => { b.onclick = () => onOpen(Number(b.dataset.door)); });
}

// ---------------------------------------------------------------------------
// Toasts
// ---------------------------------------------------------------------------

export function toast(text, { action, onAction, duration = 3800 } = {}) {
  const box = $('#toasts');
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = `<span>${text}</span>`;
  if (action) {
    const b = document.createElement('button');
    b.className = 'toast__action';
    b.textContent = action;
    b.onclick = () => { onAction?.(); dismiss(); };
    t.appendChild(b);
  }
  box.appendChild(t);
  // max. 2 Toasts gleichzeitig
  while (box.children.length > 2) box.firstElementChild.remove();
  const dismiss = () => { t.classList.add('is-leaving'); setTimeout(() => t.remove(), 300); };
  setTimeout(dismiss, duration);
}

