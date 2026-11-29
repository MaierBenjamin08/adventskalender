// Personen, Farben, Fotos und Avatar-Markup (Foto mit Initialen-Fallback, optional Weihnachtsmütze).

export const PEOPLE = {
  tina:     { id: 'tina',     name: 'Tina',     initials: 'T', color: '#a3283a', photo: 'img/tina.jpg' },
  lydia:    { id: 'lydia',    name: 'Lydia',    initials: 'L', color: '#25624f', photo: 'img/lydia.jpg' },
  benjamin: { id: 'benjamin', name: 'Benjamin', initials: 'B', color: '#2c4a7a', photo: 'img/benjamin.jpg' },
};
export const ORDER = ['tina', 'lydia', 'benjamin'];

const photoOk = {};

/** Prüft einmalig, welche Fotos existieren – fehlende werden als Initialen gezeigt (ohne Flackern). */
export function preloadPhotos(timeoutMs = 2500) {
  return Promise.all(ORDER.map((id) => new Promise((resolve) => {
    const img = new Image();
    const done = (ok) => { photoOk[id] = ok; resolve(); };
    const t = setTimeout(() => done(false), timeoutMs);
    img.onload = () => { clearTimeout(t); done(true); };
    img.onerror = () => { clearTimeout(t); done(false); };
    img.src = PEOPLE[id].photo;
  })));
}

export const HAT_SVG = `
<svg class="hat" viewBox="0 0 100 80" aria-hidden="true">
  <defs>
    <linearGradient id="hatRed" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#e0404f"/><stop offset="1" stop-color="#8e1424"/>
    </linearGradient>
  </defs>
  <path d="M10 62 C 14 34, 34 10, 62 9 C 80 8, 92 20, 93 42 L 85 43 C 82 31, 75 28, 70 34 C 67 42, 69 53, 72 62 Z" fill="url(#hatRed)"/>
  <path d="M30 30 C 40 18, 52 13, 64 13" stroke="#ffffff" stroke-opacity=".18" stroke-width="3" fill="none" stroke-linecap="round"/>
  <rect x="3" y="55" width="78" height="17" rx="8.5" fill="#fbf6ee"/>
  <rect x="3" y="55" width="78" height="17" rx="8.5" fill="none" stroke="#d9cfbf" stroke-width="1.5"/>
  <circle cx="90" cy="47" r="9" fill="#fbf6ee" stroke="#d9cfbf" stroke-width="1.5"/>
</svg>`;

/** size: xs | sm | md | lg | xl */
export function avatarHTML(id, { size = 'md', hat = false } = {}) {
  const p = PEOPLE[id];
  if (!p) return '';
  const img = photoOk[id] ? `<img src="${p.photo}" alt="" loading="lazy" decoding="async">` : '';
  return `<span class="avatar avatar--${size}" style="--c:${p.color}">
    <span class="avatar__face"><span class="avatar__initials">${p.initials}</span>${img}</span>
    ${hat ? HAT_SVG : ''}
  </span>`;
}

export const nameOf = (id) => PEOPLE[id]?.name ?? id;
