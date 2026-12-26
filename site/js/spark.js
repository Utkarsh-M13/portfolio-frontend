// Spark cursor: a tight gold glimmer that follows the pointer (fine pointers only, off for reduced motion).
const fine = matchMedia('(pointer: fine)').matches, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (fine && !reduced) {
  const cv = document.createElement('canvas'); cv.className = 'spark'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv);
  document.documentElement.classList.add('spark-on');
  let ctx, w, h, parts = [], mx = -999, my = -999, lx = 0, ly = 0, raf = 0, inside = false;
  const fit = () => { const d = Math.min(2, devicePixelRatio || 1); w = innerWidth; h = innerHeight; cv.width = w * d; cv.height = h * d; ctx = cv.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0); };
  fit(); addEventListener('resize', fit);
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
  addEventListener('pointermove', (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    mx = e.clientX; my = e.clientY; inside = true; const sp = Math.hypot(mx - lx, my - ly); lx = mx; ly = my;
    if (Math.random() < Math.min(0.7, 0.2 + sp / 45)) parts.push({ x: mx + (Math.random() - 0.5) * 4, y: my + (Math.random() - 0.5) * 4, vx: (Math.random() - 0.5) * 0.5, vy: (Math.random() - 0.5) * 0.5 + 0.15, l: 1, d: 0.035 + Math.random() * 0.03, r: 0.5 + Math.random() * 1.1, gl: Math.random() < 0.14 });
    kick();
  }, { passive: true });
  document.addEventListener('mouseleave', () => { inside = false; kick(); });
  const glint = (x, y, r, a) => { ctx.strokeStyle = `rgba(255,240,200,${a})`; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke(); };
  function loop(t) {
    ctx.clearRect(0, 0, w, h); parts = parts.filter((p) => (p.l -= p.d) > 0);
    for (const p of parts) { p.x += p.vx; p.y += p.vy; p.vx *= 0.94; p.vy *= 0.94; ctx.fillStyle = `rgba(246,${Math.round(204 + 40 * p.l)},${Math.round(130 + 70 * p.l)},${p.l})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.4 + 0.6 * p.l), 0, 6.283); ctx.fill(); if (p.gl) glint(p.x, p.y, 4 * p.l, 0.8 * p.l); }
    if (inside) { const g = ctx.createRadialGradient(mx, my, 0, mx, my, 11); g.addColorStop(0, 'rgba(255,246,220,1)'); g.addColorStop(0.25, 'rgba(240,206,130,.6)'); g.addColorStop(1, 'rgba(216,180,106,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(mx, my, 11, 0, 6.283); ctx.fill(); glint(mx, my, 5 + 1.5 * Math.sin((t || 0) / 180), 0.55); }
    // idle (pointer still, no particles): the glint's slow pulse is drawn at ~30 fps instead of 60
    raf = parts.length ? requestAnimationFrame(loop) : inside ? setTimeout(() => { raf = requestAnimationFrame(loop); }, 16) : 0;
  }
  window.__spark = (x, y, n) => { for (let i = 0; i < n; i++) dispatchEvent(new PointerEvent('pointermove', { clientX: x - i * 3, clientY: y + i, pointerType: 'mouse' })); };
}
