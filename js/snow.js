// Fallender Schnee auf einem Canvas. Wenig Partikel, Pause im Hintergrund-Tab, aus bei reduced-motion.
// Steuerung: setLevel(x) = Grundstärke (Wetter), storm() = kurzer Schneesturm (Schütteln).

const MAX_FLAKES = 420;

export function startSnow(canvas) {
  const noop = { setLevel() {}, storm() {}, get level() { return 1; } };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { canvas.remove(); return noop; }

  const ctx = canvas.getContext('2d');
  let w = 0, h = 0, dpr = 1, flakes = [], raf = 0, last = 0;
  let level = 1;               // Grundstärke (Wetter)
  let stormUntil = 0;          // Zeitstempel (ms) bis wann gestürmt wird
  let boost = 0;               // 0 … 1, weich zum Sturm hin/zurück geblendet
  let wind = 0, windPhase = 0;

  const baseCount = () => Math.min(140, (w * h) / 9000);
  const targetCount = () => Math.min(MAX_FLAKES, Math.round(baseCount() * level * (1 + 2.2 * boost)));

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    while (flakes.length < targetCount()) flakes.push(makeFlake(true));
  }

  function makeFlake(anywhere) {
    const depth = Math.random();              // 0 = weit weg, 1 = nah
    return {
      x: Math.random() * (w + 200) - 100,
      y: anywhere ? Math.random() * h : -10,
      r: 0.8 + depth * 2.4,
      vy: 18 + depth * 45,                     // px/s
      depth,
      sway: 10 + Math.random() * 25,
      phase: Math.random() * Math.PI * 2,
      freq: 0.3 + Math.random() * 0.6,
      a: 0.35 + depth * 0.5,
    };
  }

  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0);
    last = t;

    // Sturm weich ein- und ausblenden, Wind in Böen
    const target = performance.now() < stormUntil ? 1 : 0;
    boost += (target - boost) * Math.min(1, dt * (target ? 3 : 0.8));
    windPhase += dt * 1.7;
    wind = boost * (160 + 120 * Math.sin(windPhase)) + (level - 1) * 15;
    const speed = 1 + (level - 1) * 0.25 + boost * 1.6;

    const want = targetCount();
    if (flakes.length < want) {                // Nachschub: im Sturm überall, sonst von oben
      for (let i = 0; i < Math.min(8, want - flakes.length); i++) flakes.push(makeFlake(boost > 0.3));
    }

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#fff';
    for (let i = flakes.length - 1; i >= 0; i--) {
      const f = flakes[i];
      f.y += f.vy * speed * dt;
      f.x += wind * (0.4 + f.depth * 0.8) * dt;
      f.phase += f.freq * dt * (1 + boost);
      if (f.y > h + 10 || f.x > w + 120 || f.x < -120) {
        if (flakes.length > want) { flakes.splice(i, 1); continue; }   // ausdünnen
        Object.assign(f, makeFlake(false));
        if (wind > 40) { f.x = -100 + Math.random() * (w * 0.6); f.y = Math.random() * h * 0.5 - 10; }
      }
      const x = f.x + Math.sin(f.phase) * f.sway;
      ctx.globalAlpha = f.a;
      ctx.beginPath();
      ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    raf = requestAnimationFrame(frame);
  }

  resize();
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(raf);
    if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); }
  });
  raf = requestAnimationFrame(frame);

  return {
    setLevel(x) { level = Math.max(0.2, Math.min(3, x)); },
    storm(ms = 6500) { stormUntil = performance.now() + ms; },
    get level() { return level; },
  };
}
