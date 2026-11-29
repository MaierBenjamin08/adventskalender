// Fallender Schnee auf einem Canvas. Wenig Partikel, Pause im Hintergrund-Tab, aus bei reduced-motion.

export function startSnow(canvas) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduce.matches) { canvas.remove(); return; }

  const ctx = canvas.getContext('2d');
  let w = 0, h = 0, dpr = 1, flakes = [], raf = 0, last = 0;

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const target = Math.round(Math.min(140, (w * h) / 9000));
    while (flakes.length < target) flakes.push(makeFlake(true));
    flakes.length = target;
  }

  function makeFlake(anywhere) {
    const depth = Math.random();              // 0 = weit weg, 1 = nah
    return {
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : -10,
      r: 0.8 + depth * 2.4,
      vy: 18 + depth * 45,                     // px/s
      sway: 10 + Math.random() * 25,
      phase: Math.random() * Math.PI * 2,
      freq: 0.3 + Math.random() * 0.6,
      a: 0.35 + depth * 0.5,
    };
  }

  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0);
    last = t;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#fff';
    for (const f of flakes) {
      f.y += f.vy * dt;
      f.phase += f.freq * dt;
      if (f.y > h + 10) Object.assign(f, makeFlake(false));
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
}
