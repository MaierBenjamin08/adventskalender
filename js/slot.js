// Spielautomat + Enthüllung (wer → von wem → groß/klein) + Ergebnis-Ansicht.
// Ablauf beim Drehen: Walze läuft sofort los, WÄHREND die Transaktion zieht und speichert.
// Erst wenn das gespeicherte Ergebnis da ist, läuft die Walze genau darauf aus.

import { ORDER, avatarHTML, nameOf } from './people.js';
import { audio } from './audio.js';
import { formatWhen } from './ui.js';

const CONFETTI_URL = 'https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.3/+esm';
const COLORS = ['#e2b65c', '#f6dd9b', '#a3283a', '#25624f', '#fbf6ee'];
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ov = () => document.getElementById('overlay');

// ---------------------------------------------------------------------------
// Overlay & „Überspringen“
// ---------------------------------------------------------------------------

class Session {
  constructor() { this.skipped = false; this.waiters = new Set(); }
  wait(ms) {
    if (this.skipped || reduceMotion()) ms = Math.min(ms, this.skipped ? 0 : 450);
    return new Promise((resolve) => {
      let t;
      const done = () => { clearTimeout(t); this.waiters.delete(done); resolve(); };
      t = setTimeout(done, ms);
      this.waiters.add(done);
    });
  }
  skip() { this.skipped = true; [...this.waiters].forEach((f) => f()); }
}

function openOverlay(html) {
  const ov = $ov();
  ov.innerHTML = `<div class="stage">${html}</div>`;
  ov.hidden = false;
  document.body.classList.add('no-scroll');
  requestAnimationFrame(() => ov.classList.add('is-open'));
  return ov.firstElementChild;
}

function closeOverlay() {
  const ov = $ov();
  ov.classList.remove('is-open', 'is-flash');
  document.body.classList.remove('no-scroll');
  return new Promise((r) => setTimeout(() => { ov.hidden = true; ov.innerHTML = ''; r(); }, 250));
}

/** Zeigt Buttons an und wartet, bis einer gedrückt wird (Escape = letzter Button). */
function choose(stage, buttons) {
  const box = stage.querySelector('.stage__actions');
  box.innerHTML = buttons.map((b, i) => `<button class="btn ${b.primary ? 'btn--gold' : 'btn--ghost'}" data-i="${i}">${b.label}</button>`).join('');
  box.classList.add('is-visible');
  const primary = box.querySelector('.btn--gold') || box.querySelector('button');
  primary?.focus({ preventScroll: true });
  return new Promise((resolve) => {
    const onKey = (e) => { if (e.key === 'Escape') finish(buttons.length - 1); };
    const finish = (i) => { document.removeEventListener('keydown', onKey); resolve(buttons[i].value); };
    box.querySelectorAll('button').forEach((b) => { b.onclick = () => finish(Number(b.dataset.i)); });
    document.addEventListener('keydown', onKey);
  });
}

// ---------------------------------------------------------------------------
// Konfetti (lazy, optional – fehlt das CDN, gibt es halt keins)
// ---------------------------------------------------------------------------

let confettiPromise = null;
export function preloadConfetti() {
  confettiPromise ??= import(CONFETTI_URL).then((m) => m.default).catch(() => null);
  return confettiPromise;
}

async function fireConfetti(kind) {
  if (reduceMotion()) return;
  const confetti = await preloadConfetti();
  if (!confetti) return;
  const base = { colors: COLORS, zIndex: 2000, shapes: ['square', 'circle', 'star'], disableForReducedMotion: true };
  if (kind === 'big') {
    confetti({ ...base, particleCount: 180, spread: 110, startVelocity: 48, scalar: 1.1, origin: { y: 0.55 } });
    const end = Date.now() + 2200;
    (function cannons() {
      confetti({ ...base, particleCount: 5, angle: 60, spread: 55, startVelocity: 60, origin: { x: 0, y: 0.85 } });
      confetti({ ...base, particleCount: 5, angle: 120, spread: 55, startVelocity: 60, origin: { x: 1, y: 0.85 } });
      if (Date.now() < end) requestAnimationFrame(cannons);
    })();
  } else {
    confetti({ ...base, particleCount: 90, spread: 80, origin: { y: 0.6 } });
  }
}

// ---------------------------------------------------------------------------
// Walze
// ---------------------------------------------------------------------------

function slotHTML() {
  const items = Array.from({ length: ORDER.length * 4 }, (_, i) => {
    const id = ORDER[i % ORDER.length];
    return `<div class="slot__item">${avatarHTML(id, { size: 'md' })}<span>${nameOf(id)}</span></div>`;
  }).join('');
  const bulbs = '<i></i>'.repeat(11);
  return `
    <div class="slot">
      <div class="slot__lights">${bulbs}</div>
      <div class="slot__window">
        <div class="slot__reel">${items}</div>
        <div class="slot__line"></div>
      </div>
      <div class="slot__lights slot__lights--bottom">${bulbs}</div>
    </div>`;
}

/**
 * Endlos-Walze: Position p (px) wächst; angezeigt wird p mod L (L = eine Runde aller Personen).
 * landOn() bremst mit easeOutCubic so ab, dass die Startgeschwindigkeit genau der aktuellen
 * entspricht (kein Ruckeln) und die Zielperson exakt in der Mitte stehen bleibt.
 */
function createReel(slotEl, session) {
  const win = slotEl.querySelector('.slot__window');
  const reel = slotEl.querySelector('.slot__reel');
  const H = reel.firstElementChild.getBoundingClientRect().height;
  const Wh = win.clientHeight;
  const L = ORDER.length * H;
  const V = 1700; // px/s Höchstgeschwindigkeit
  const mod = (a, m) => ((a % m) + m) % m;
  let p = Math.floor(Math.random() * ORDER.length) * H + H / 2 - Wh / 2;
  let v = 0, raf = 0, lastIdx = null;

  function draw(sound = true) {
    reel.style.transform = `translate3d(0, ${-(L + mod(p, L))}px, 0)`;
    const idx = Math.floor((p + Wh / 2) / H);
    if (idx !== lastIdx) { if (sound && lastIdx !== null) audio.tick(); lastIdx = idx; }
    slotEl.classList.toggle('is-fast', v > 900);
  }

  function spin() {
    cancelAnimationFrame(raf);
    let last = performance.now();
    const step = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      v = Math.min(V, v + (V * dt) / 0.6); // ~0,6 s Anlauf
      p += v * dt;
      draw();
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  function landOn(id) {
    cancelAnimationFrame(raf);
    const r = ORDER.indexOf(id);
    const v0 = Math.max(v, 600);
    const c0 = p + Wh / 2;                  // aktuelle Mitte in Walzen-Koordinaten
    const minDist = (v0 * 3.4) / 3;          // ergibt ≈ 3,4 s Auslaufen
    let k = Math.ceil((c0 + minDist - H / 2) / H);
    while (mod(k, ORDER.length) !== r) k++;
    const D = k * H + H / 2 - c0;            // Strecke bis Zielmitte
    const T = (3 * D) / v0;                  // easeOutCubic: v(0) = 3D/T = v0
    const p0 = p, t0 = performance.now();
    return new Promise((resolve) => {
      const step = (t) => {
        const u = session.skipped ? 1 : Math.min(1, (t - t0) / 1000 / T);
        p = p0 + D * (1 - (1 - u) ** 3);
        v = v0 * (1 - u) ** 2;
        draw();
        if (u < 1) raf = requestAnimationFrame(step);
        else { v = 0; draw(false); resolve(); }
      };
      raf = requestAnimationFrame(step);
    });
  }

  function stop() { cancelAnimationFrame(raf); v = 0; draw(false); }

  draw(false);
  return { spin, landOn, stop };
}

// ---------------------------------------------------------------------------
// Bausteine der Enthüllung
// ---------------------------------------------------------------------------

const GIFT_SVG = `
<svg viewBox="0 0 120 120" aria-hidden="true">
  <defs>
    <linearGradient id="giftBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b33445"/><stop offset="1" stop-color="#6d1626"/></linearGradient>
    <linearGradient id="giftGold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b8892f"/><stop offset=".5" stop-color="#f6dd9b"/><stop offset="1" stop-color="#b8892f"/></linearGradient>
  </defs>
  <ellipse cx="60" cy="112" rx="42" ry="5" fill="#000" opacity=".3"/>
  <rect x="20" y="58" width="80" height="52" rx="4" fill="url(#giftBody)"/>
  <rect x="52" y="58" width="16" height="52" fill="url(#giftGold)"/>
  <g class="gift__lid">
    <path d="M60 39 C 47 20, 28 24, 39 37 C 44 42, 54 41, 60 39 Z" fill="url(#giftGold)" stroke="#9c7020" stroke-width="1.2"/>
    <path d="M60 39 C 73 20, 92 24, 81 37 C 76 42, 66 41, 60 39 Z" fill="url(#giftGold)" stroke="#9c7020" stroke-width="1.2"/>
    <rect x="14" y="40" width="92" height="20" rx="4" fill="#c03a4c"/>
    <rect x="52" y="40" width="16" height="20" fill="url(#giftGold)"/>
    <circle cx="60" cy="39" r="5.5" fill="#f6dd9b" stroke="#9c7020" stroke-width="1.2"/>
  </g>
</svg>`;

function winnerHTML(res, { animate = true } = {}) {
  return `
    <div class="winner ${animate ? '' : 'is-static'}">
      <div class="winner__avatar">${avatarHTML(res.recipient, { size: 'xl', hat: true })}</div>
      <p class="winner__name">${nameOf(res.recipient)}</p>
      <p class="winner__sub">darf Türchen ${res.door} öffnen!</p>
    </div>`;
}

function giverHTML(res, { animate = true } = {}) {
  const others = ORDER.filter((id) => id !== res.recipient);
  const chips = (animate ? others : [res.giver]).map((id) =>
    `<div class="chip ${animate ? '' : 'is-chosen'}" data-id="${id}">${avatarHTML(id, { size: 'sm' })}<span>${nameOf(id)}</span></div>`).join('');
  return `
    <div class="giver ${animate ? '' : 'is-static'}">
      <p class="reveal__label">Das Geschenk ist von …</p>
      <div class="giver__chips">${chips}</div>
    </div>`;
}

function sizeResultHTML(size) {
  return size === 'gross'
    ? `<div class="gift__big"><span class="gift__rays"></span><p class="gift__big-text">GROSSES<br>GESCHENK!</p><span class="gift__emoji">🎁</span></div>`
    : `<p class="gift__small">ein kleines Geschenk <span>🎀</span></p>`;
}

function giftHTML(res, { animate = true } = {}) {
  return `
    <div class="gift ${animate ? '' : 'is-static'}">
      <p class="reveal__label">Und es ist …</p>
      ${animate ? `<div class="gift__box">${GIFT_SVG}</div>` : ''}
      <div class="gift__result">${animate ? '' : sizeResultHTML(res.size)}</div>
    </div>`;
}

/** Abwechselndes Aufleuchten der beiden möglichen Schenker, immer langsamer, Ende beim echten Schenker. */
async function giverRoulette(el, giver, session) {
  const chips = [...el.querySelectorAll('.chip')];
  const target = chips.findIndex((c) => c.dataset.id === giver);
  const delays = reduceMotion() ? [] : [70, 75, 85, 95, 110, 130, 155, 185, 225, 275, 340, 420];
  // Parität so wählen, dass der letzte Schritt beim Schenker landet
  let idx = Math.floor(Math.random() * 2);
  if (delays.length && (idx + delays.length - 1) % 2 !== target) delays.unshift(65);
  for (const d of delays) {
    if (session.skipped) break;
    chips.forEach((c, i) => c.classList.toggle('is-hot', i === idx));
    audio.tick();
    await session.wait(d);
    idx = 1 - idx;
  }
  chips.forEach((c, i) => {
    c.classList.remove('is-hot');
    if (i === target) c.classList.add('is-chosen');
    else c.classList.add('is-out');
  });
  await session.wait(350);
  chips.forEach((c, i) => { if (i !== target) c.remove(); });
}

// ---------------------------------------------------------------------------
// Spezialeffekt bei großem Geschenk: Blitze schlagen in die Box, sie explodiert
// ---------------------------------------------------------------------------

/** Gezackter Blitz per Mittelpunkt-Verschiebung (jede Runde halbiert sich die Auslenkung). */
function boltPoints(x0, y0, x1, y1, rounds = 6) {
  let pts = [[x0, y0], [x1, y1]];
  let disp = Math.hypot(x1 - x0, y1 - y0) / 3.5;
  for (let r = 0; r < rounds; r++) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      next.push([(ax + bx) / 2 + (Math.random() - 0.5) * disp, (ay + by) / 2 + (Math.random() - 0.5) * disp * 0.35], [bx, by]);
    }
    pts = next;
    disp /= 2;
  }
  return pts;
}

function fxElement(className, styles = {}, html = '') {
  const el = document.createElement('div');
  el.className = className;
  el.setAttribute('aria-hidden', 'true');
  Object.assign(el.style, styles);
  el.innerHTML = html;
  el.addEventListener('animationend', () => el.remove(), { once: true });
  document.body.appendChild(el);
  return el;
}

function lightning(tx, ty) {
  const w = innerWidth, h = innerHeight;
  const sx = w * (0.15 + Math.random() * 0.7);
  const main = boltPoints(sx, -10, tx, ty);
  // Seitenast ab einem Punkt im oberen Drittel
  const k = Math.floor(main.length * (0.2 + Math.random() * 0.25));
  const [bx, by] = main[k];
  const branch = boltPoints(bx, by, bx + (Math.random() < 0.5 ? -1 : 1) * w * (0.2 + Math.random() * 0.2), by + h * 0.18, 5);
  const line = (pts, cls) => `<polyline class="${cls}" points="${pts.map((p) => p.map(Math.round).join(',')).join(' ')}"/>`;
  fxElement('fx-bolt', {}, `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
    ${line(main, 'glow')}${line(branch, 'glow thin')}${line(main, 'core')}${line(branch, 'core thin')}</svg>`);
  fxElement('fx-flash fx-flash--soft');
  audio.thunder();
}

async function sparks(x, y) {
  const confetti = await preloadConfetti();
  if (!confetti || reduceMotion()) return;
  const origin = { x: x / innerWidth, y: y / innerHeight };
  const base = { origin, zIndex: 2000, disableForReducedMotion: true };
  // Funken: klein, schnell, in alle Richtungen
  confetti({ ...base, particleCount: 140, spread: 360, startVelocity: 58, gravity: 0.7, decay: 0.9, scalar: 0.7, ticks: 140,
    shapes: ['circle'], colors: ['#ffffff', '#fff2c9', '#f6dd9b', '#ffb347', '#ff7b39'] });
  // Splitter der Box: rot-golden
  confetti({ ...base, particleCount: 40, spread: 360, startVelocity: 40, gravity: 1.1, scalar: 1.3, ticks: 160,
    shapes: ['square'], colors: ['#a3283a', '#c03a4c', '#e2b65c'] });
  // Feuerwerk an zufälligen Stellen
  setTimeout(() => {
    for (let i = 0; i < 4; i++) {
      setTimeout(() => confetti({ zIndex: 2000, disableForReducedMotion: true, particleCount: 70, spread: 360, startVelocity: 26,
        gravity: 0.5, decay: 0.92, ticks: 160, scalar: 0.8, shapes: ['circle', 'star'],
        origin: { x: 0.15 + Math.random() * 0.7, y: 0.12 + Math.random() * 0.35 },
        colors: [['#f6dd9b', '#fff'], ['#ff5c6c', '#ffd1d6'], ['#7ee0b5', '#e8fff4'], ['#9fc4ff', '#fff']][i] }), i * 260);
    }
  }, 350);
}

async function bigExplosion(stage, box, session) {
  const r = box.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height * 0.6;
  const calm = reduceMotion();

  // 1) Aufladen + Blitze schlagen ein (bewusst nur 3 Blitze, sanfter Bildschirm-Blitz → fotosensitiv unkritisch)
  box.className = 'gift__box lvl-3 is-charging';
  if (!calm) {
    lightning(cx, cy);
    setTimeout(() => lightning(cx, cy), 280);
    setTimeout(() => lightning(cx, cy), 620);
  } else {
    audio.thunder();
  }
  await session.wait(900);

  // 2) Explosion
  box.className = 'gift__box is-explode';
  audio.explosion();
  if (!calm) {
    fxElement('fx-flash fx-flash--white');
    fxElement('fx-shockwave', { left: `${cx}px`, top: `${cy}px` });
    fxElement('fx-shockwave fx-shockwave--2', { left: `${cx}px`, top: `${cy}px` });
    stage.classList.remove('is-bigquake');
    void stage.offsetWidth;
    stage.classList.add('is-bigquake');
  }
  sparks(cx, cy);
  await session.wait(750);
}

async function revealSequence(stage, res, session) {
  const reveal = stage.querySelector('.reveal');
  const title = stage.querySelector('.stage__title');

  // 1) WER
  title.textContent = 'Gewonnen hat …';
  reveal.insertAdjacentHTML('beforeend', winnerHTML(res));
  audio.fanfare('winner');
  fireConfetti('small');
  await session.wait(2200);

  // 2) VON WEM
  title.textContent = 'Und jetzt …';
  reveal.insertAdjacentHTML('beforeend', giverHTML(res));
  await session.wait(500);
  await giverRoulette(reveal.querySelector('.giver'), res.giver, session);
  await session.wait(1200);

  // 3) GROSS oder klein – Box wackelt immer stärker, dann Deckel ab
  reveal.insertAdjacentHTML('beforeend', giftHTML(res));
  const gift = reveal.querySelector('.gift');
  const box = gift.querySelector('.gift__box');
  gift.scrollIntoView?.({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' });
  const roll = audio.drumroll();
  for (const lvl of [1, 2, 3]) {
    box.className = `gift__box lvl-${lvl}`;
    await session.wait(lvl === 3 ? 900 : 700);
  }
  roll.stop();
  if (res.size === 'gross') {
    await bigExplosion(stage, box, session);   // Blitze + Explosion statt Deckel-Abheben
  } else {
    box.className = 'gift__box is-open';
    await session.wait(450);
  }
  box.remove();
  gift.querySelector('.gift__result').innerHTML = sizeResultHTML(res.size);
  title.textContent = res.size === 'gross' ? 'WOW!' : 'Wie schön!';
  audio.fanfare(res.size === 'gross' ? 'big' : 'small');
  if (res.size === 'gross') {
    $ov().classList.add('is-flash');
    stage.classList.add('is-quake');
    fireConfetti('big');
  } else {
    fireConfetti('small');
  }
  await session.wait(600);
}

// ---------------------------------------------------------------------------
// Öffentliche Funktionen
// ---------------------------------------------------------------------------

function spinStageHTML(door, { replay = false, live = false } = {}) {
  const tag = live ? ' · <span class="live-badge">live</span>' : replay ? ' · Wiederholung' : '';
  return `
    <button class="stage__skip" type="button">Überspringen ⏭</button>
    <p class="stage__kicker">Türchen ${door}${tag}</p>
    <h2 class="stage__title">Wer darf öffnen?</h2>
    ${slotHTML()}
    <p class="stage__status" aria-live="polite"></p>
    <div class="reveal"></div>
    <div class="stage__actions"></div>`;
}

/**
 * Dreht Türchen `door`. doDraw() → Promise des gespeicherten Ergebnisses (store.spin).
 * Löst auf, sobald das Overlay geschlossen wurde (Ergebnis oder null bei Abbruch).
 */
/** Ist gerade ein Overlay (Spin oder Ergebnis) offen? */
export const isOverlayOpen = () => !$ov().hidden;

export async function playSpin(door, doDraw, { replay = false, live = false } = {}) {
  preloadConfetti();
  const session = new Session();
  const stage = openOverlay(spinStageHTML(door, { replay, live }));
  const skipBtn = stage.querySelector('.stage__skip');
  const status = stage.querySelector('.stage__status');
  const slot = stage.querySelector('.slot');
  skipBtn.hidden = true;
  skipBtn.onclick = () => { session.skip(); skipBtn.hidden = true; };

  await new Promise(requestAnimationFrame); // Layout steht → Walze ausmessen
  const calm = reduceMotion();               // reduced motion: keine Walze, nur Einblenden
  if (calm) slot.hidden = true;
  const reel = calm ? { spin() {}, async landOn() {}, stop() {} } : createReel(slot, session);

  let res;
  for (;;) {
    status.textContent = reduceMotion() ? 'Die Wichtel losen aus …' : '';
    status.classList.remove('is-error');
    reel.spin();
    try {
      // kurz Spannung aufbauen; live: das Ergebnis ist schon da → nur kurz anlaufen, damit es synchron bleibt
      [res] = await Promise.all([doDraw(), session.wait(live ? 300 : replay ? 900 : 1400)]);
      break;
    } catch (e) {
      reel.stop();
      status.textContent = e.message || 'Das hat nicht geklappt.';
      status.classList.add('is-error');
      const again = await choose(stage, [{ label: 'Nochmal versuchen', value: true, primary: true }, { label: 'Abbrechen', value: false }]);
      stage.querySelector('.stage__actions').innerHTML = '';
      if (!again) { await closeOverlay(); return null; }
    }
  }

  status.textContent = '';

  if (!res.drawnByMe) {
    // Anderes Handy war schneller: gespeichertes Ergebnis zeigen
    reel.stop();
    await closeOverlay();
    await showResult(res, { note: 'Da war jemand schneller – das Türchen ist schon offen!' });
    return res;
  }

  skipBtn.hidden = false;
  await reel.landOn(res.recipient);
  slot.classList.add('is-won');
  audio.fanfare('stop');
  await session.wait(1000);
  slot.classList.add('is-gone');
  await session.wait(350);
  slot.remove();

  await revealSequence(stage, res, session);
  skipBtn.remove();
  await choose(stage, [{ label: 'Frohe Weihnachten! 🎄', value: true, primary: true }]);
  await closeOverlay();
  return res;
}

/** Statische Ansicht eines geöffneten Türchens (mit „Nochmal ansehen“). */
export async function showResult(rec, { note = '' } = {}) {
  const stage = openOverlay(`
    <p class="stage__kicker">Türchen ${rec.door}${rec.openedAt ? ' · ' + formatWhen(rec.openedAt) : ''}</p>
    ${note ? `<p class="stage__note">${note}</p>` : ''}
    <div class="reveal">${winnerHTML(rec, { animate: false })}${giverHTML(rec, { animate: false })}${giftHTML(rec, { animate: false })}</div>
    <div class="stage__actions"></div>`);
  const replay = await choose(stage, [
    { label: '▶ Nochmal ansehen', value: true },
    { label: 'Schließen', value: false, primary: true },
  ]);
  await closeOverlay();
  if (replay) {
    audio.duck();
    await playSpin(rec.door, () => Promise.resolve({ ...rec, drawnByMe: true }), { replay: true });
    audio.restore();
  }
}
