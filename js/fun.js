// Spielereien: Schneekugel (Handy schütteln → Schneesturm) und Rentierschlitten (5× auf Türchen 24).

import { audio } from './audio.js';

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------------------
// Schütteln
// ---------------------------------------------------------------------------

/**
 * Schüttel-Erkennung über devicemotion: 3 kräftige Ausschläge innerhalb von ~0,9 s.
 * iOS verlangt eine Erlaubnis, die nur in einer Nutzer-Geste angefragt werden darf →
 * requestPermission() wird beim Start-Screen-Tipp (bzw. beim ersten Tipp) aufgerufen.
 */
export function setupShake(onShake) {
  let attached = false, hits = [], lastShake = 0;

  function onMotion(e) {
    let mag;
    const a = e.acceleration;
    if (a && a.x != null) mag = Math.hypot(a.x, a.y, a.z);
    else {
      const g = e.accelerationIncludingGravity;
      if (!g || g.x == null) return;
      mag = Math.abs(Math.hypot(g.x, g.y, g.z) - 9.81);
    }
    if (mag < 13) return;
    const t = performance.now();
    hits = hits.filter((h) => t - h < 900);
    hits.push(t);
    if (hits.length >= 3 && t - lastShake > 2500) {
      lastShake = t;
      hits = [];
      onShake();
    }
  }

  function attach() {
    if (attached || typeof DeviceMotionEvent === 'undefined') return;
    attached = true;
    addEventListener('devicemotion', onMotion);
  }

  const needsPermission = typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function';
  if (!needsPermission) attach(); // Android & Desktop: kein Dialog nötig

  return {
    /** Muss aus einem click/touchend-Handler kommen (iOS). */
    async requestPermission() {
      if (!needsPermission || attached) return;
      try { if ((await DeviceMotionEvent.requestPermission()) === 'granted') attach(); } catch { /* abgelehnt */ }
    },
  };
}

// ---------------------------------------------------------------------------
// Geheimer Tipp-Zähler (5× schnell hintereinander)
// ---------------------------------------------------------------------------

export function secretTaps(count = 5, windowMs = 2500) {
  let taps = [];
  return {
    /** → { triggered, streak } */
    tap() {
      const t = performance.now();
      taps = taps.filter((x) => t - x < windowMs);
      taps.push(t);
      if (taps.length >= count) { taps = []; return { triggered: true, streak: count }; }
      return { triggered: false, streak: taps.length };
    },
  };
}

// ---------------------------------------------------------------------------
// Rentierschlitten
// ---------------------------------------------------------------------------

// Ein Rentier im Sprung (Blickrichtung rechts), Goldlinien-Stil passend zum Design
const deer = (x, y, nose = false) => `
  <g transform="translate(${x} ${y})">
    <ellipse cx="40" cy="34" rx="22" ry="9.5" fill="url(#sleighGold)"/>
    <path d="M57 31 L66 18" stroke="url(#sleighGold)" stroke-width="7" stroke-linecap="round"/>
    <ellipse cx="70.5" cy="15" rx="8" ry="4.8" fill="url(#sleighGold)" transform="rotate(-12 70.5 15)"/>
    <path d="M67 11 L63 2 M65 6 L59 5 M71 11 L75 2 M73.5 6 L79 4" stroke="#f6dd9b" stroke-width="2.2" stroke-linecap="round" fill="none"/>
    <path d="M56 39 L67 45 L75 43 M53 41 L61 51 L66 52 M25 39 L13 45 L6 43 M29 41 L21 51 L16 53 M19 29 L12 25"
          stroke="#f6dd9b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    ${nose ? '<circle cx="78.5" cy="14" r="3.2" fill="#ff4b5c"/><circle cx="78.5" cy="14" r="7" fill="#ff4b5c" opacity=".35"/>' : '<circle cx="78" cy="14.5" r="1.8" fill="#2b1d07"/>'}
  </g>`;

const SLEIGH_SVG = `
<svg viewBox="0 0 430 130" aria-hidden="true">
  <defs>
    <linearGradient id="sleighGold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff2c9"/><stop offset=".5" stop-color="#e2b65c"/><stop offset="1" stop-color="#a87d2a"/>
    </linearGradient>
  </defs>
  <path d="M112 74 Q 190 66 168 44 M112 74 Q 250 64 248 38 M112 74 Q 320 60 330 30" stroke="#f6dd9b" stroke-width="1.4" fill="none" opacity=".8"/>
  ${deer(128, 18)}${deer(208, 12)}${deer(290, 4, true)}
  <g class="sleigh__body">
    <circle cx="32" cy="64" r="13" fill="#8b5a2b"/>
    <path d="M24 56 Q 32 50 40 57" stroke="#c49a5a" stroke-width="2" fill="none"/>
    <circle cx="57" cy="62" r="14" fill="#c8323f"/>
    <circle cx="61" cy="43" r="7.5" fill="#f3d2b3"/>
    <path d="M55 46 Q 61 56 68 46 Z" fill="#fbf6ee"/>
    <path d="M53 40 L69 38 L72 26 Q 66 22 60 28 Z" fill="#c8323f"/>
    <rect x="52" y="37" width="18" height="4.5" rx="2.2" fill="#fbf6ee" transform="rotate(-6 61 39)"/>
    <circle cx="73" cy="26" r="3.2" fill="#fbf6ee"/>
    <path d="M14 74 L96 74 Q 112 74 114 62 L120 60 L116 96 L22 96 Q 10 96 14 74 Z" fill="#a3283a" stroke="url(#sleighGold)" stroke-width="2.5"/>
    <path d="M24 84 Q 60 78 104 84" stroke="#f6dd9b" stroke-width="1.5" fill="none" opacity=".7"/>
    <path d="M34 96 L34 110 M92 96 L92 110" stroke="url(#sleighGold)" stroke-width="3"/>
    <path d="M6 100 Q 2 112 16 112 L114 112 Q 128 112 124 99" stroke="url(#sleighGold)" stroke-width="4" fill="none" stroke-linecap="round"/>
  </g>
</svg>`;

let flying = false;

/** Lässt den Schlitten einmal quer über den Bildschirm fliegen (mit Glitzerspur und Schellen). */
export function flySleigh() {
  if (flying) return true;
  if (reduceMotion()) return false; // statt Animation zeigt main.js einen Hinweis
  flying = true;
  audio.sleighBells();

  const el = document.createElement('div');
  el.className = 'sleigh';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<div class="sleigh__bob">${SLEIGH_SVG}</div>`;
  document.body.appendChild(el);

  // Glitzerspur hinter dem Schlitten
  const body = () => el.querySelector('.sleigh__body');
  const trail = setInterval(() => {
    const r = body()?.getBoundingClientRect();
    if (!r) return;
    for (let i = 0; i < 2; i++) {
      const s = document.createElement('span');
      s.className = 'sleigh-sparkle';
      s.textContent = Math.random() < 0.3 ? '✦' : '•';
      s.style.left = `${r.left + 6 + Math.random() * 12}px`;
      s.style.top = `${r.top + r.height * (0.55 + Math.random() * 0.3)}px`;
      s.style.setProperty('--dx', `${-20 - Math.random() * 40}px`);
      s.style.setProperty('--dy', `${30 + Math.random() * 60}px`);
      s.addEventListener('animationend', () => s.remove());
      document.body.appendChild(s);
    }
  }, 45);

  el.addEventListener('animationend', (e) => {
    if (e.target !== el) return;
    clearInterval(trail);
    el.remove();
    flying = false;
  });
  return true;
}
