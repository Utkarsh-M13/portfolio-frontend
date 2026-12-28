
import * as THREE from 'three';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s);
const v = 'c';

const VS = `attribute vec2 aStart; attribute float aSize, aLum, aRnd;
uniform float uT, uTime, uDpr; uniform vec2 uMouse, uRes; varying float vLum, vA, vHot;
float ease(float x){ x = clamp(x,0.,1.); return 1. - pow(1. - x, 3.); }
void main(){ float k = ease((uT - aRnd * 0.8) / 1.2); vec2 p = mix(aStart, position.xy, k);
  vec2 d = p - uMouse; float near = exp(-dot(d,d) / 3600.0); p += normalize(d + 0.001) * near * 8.0 * k; vHot = near;
  vLum = aLum * (0.88 + 0.12 * sin(uTime * 1.6 + aRnd * 61.0)); vA = 0.2 + 0.8 * k;
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0); gl_PointSize = aSize * uDpr * (1.0 + near * 0.6); }`;
const FS = `varying float vLum, vA, vHot; void main(){ vec2 q = gl_PointCoord - 0.5; float m = smoothstep(0.5, 0.18, length(q));
  vec3 col = mix(vec3(0.847,0.706,0.416) * 0.85, vec3(0.957,0.937,0.902), smoothstep(0.12, 0.8, vLum)); col = mix(col, vec3(1.0,0.86,0.6), vHot * 0.8);
  gl_FragColor = vec4(col, m * vA * (0.14 + 0.86 * vLum) + vHot * m * 0.3); }`;
function portrait(cv) {
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: false }); } catch (e) { return; }
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(); let mat, pts, t0 = 0, started = false, onScreen = false, running = false, mouse = [-9999, -9999], W = 0, H = 0;
  const img = new Image(); img.src = 'assets/about_me.webp';
  function build() {
    const r = cv.getBoundingClientRect(); W = r.width; H = r.height; const dpr = Math.min(2, devicePixelRatio || 1);
    const s = Math.min(W / img.naturalWidth, H / img.naturalHeight), dw = img.naturalWidth * s, dh = img.naturalHeight * s, ox = (W - dw) / 2, oy = H - dh;
    const g = W < 500 ? 2.9 : 3.3, cw = Math.ceil(dw / g), ch = Math.ceil(dh / g);
    const oc = document.createElement('canvas'); oc.width = cw; oc.height = ch; const c2 = oc.getContext('2d', { willReadFrequently: true }); c2.drawImage(img, 0, 0, cw, ch);
    const d = c2.getImageData(0, 0, cw, ch).data, P = [], ST = [], SZ = [], LU = [], RN = [];
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const o = (j * cw + i) * 4, al = d[o + 3] / 255; if (al < 0.3) continue;
      const lum = d[o] / 255, x = ox + (i + .5) * g, y = oy + (j + .5) * g; P.push(x, y, 0); LU.push(lum); RN.push(Math.random()); SZ.push(g * (0.32 + 0.78 * lum) * Math.min(1, al * 1.2));
      const a = Math.random() * 6.283, rr = Math.max(W, H) * (0.3 + Math.random() * 0.5); ST.push(reduced ? x : W / 2 + Math.cos(a) * rr, reduced ? y : H / 2 + Math.sin(a) * rr); }
    const geo = new THREE.BufferGeometry(), A = (n, arr) => geo.setAttribute(n, new THREE.BufferAttribute(new Float32Array(arr), n === 'position' ? 3 : (n === 'aStart' ? 2 : 1)));
    A('position', P); A('aStart', ST); A('aSize', SZ); A('aLum', LU); A('aRnd', RN);
    mat = mat || new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthTest: false, uniforms: { uT: { value: reduced ? 9 : 0 }, uTime: { value: 0 }, uDpr: { value: dpr }, uMouse: { value: new THREE.Vector2(-9999, -9999) }, uRes: { value: new THREE.Vector2(W, H) } } });
    mat.uniforms.uRes.value.set(W, H); mat.uniforms.uDpr.value = dpr;
    if (pts) { scene.remove(pts); pts.geometry.dispose(); } pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); window.__aboutDots = P.length / 3;
  }
  function frame(now) { if (!t0) t0 = now; const t = (now - t0) / 1000; mat.uniforms.uT.value = reduced ? 9 : t; mat.uniforms.uTime.value = reduced ? 0 : t; mat.uniforms.uMouse.value.set(mouse[0], mouse[1]); renderer.render(scene, cam); if (!reduced && onScreen) requestAnimationFrame(frame); else running = false; }
  img.decode().then(() => { build(); new IntersectionObserver((es) => { onScreen = es[0].isIntersecting; if (onScreen && !running) { started = true; running = true; requestAnimationFrame(frame); } }, { threshold: 0 }).observe(cv); });
  let lastW = innerWidth; addEventListener('resize', () => { if (innerWidth === lastW) return; lastW = innerWidth; img.complete && build(); });   // phones fire resize when the toolbar hides; only a width change needs a rebuild
  cv.parentElement.addEventListener('pointermove', (e) => { const r = cv.getBoundingClientRect(); mouse = [e.clientX - r.left, e.clientY - r.top]; });
  cv.parentElement.addEventListener('pointerleave', () => { mouse = [-9999, -9999]; });
  window.__aboutStep = (s) => { t0 = performance.now() - s * 1000; };
}
portrait($('#me'));

async function roadMap(cv) {
  const D = await (await fetch('assets/about_land.json')).json(); const ctx = cv.getContext('2d'); let t0 = 0, vis = false, arrived = 0;
  let off = D.start || 0, vel = 0, drag = null, moved = 0; const VIEW = D.view || 1;
  cv.style.cursor = 'grab'; cv.style.touchAction = 'pan-y';
  let geom = null, land = null;
  function frame(now) {
    if (!t0) t0 = now; const t = reduced ? 9 : (now - t0) / 1000, dpr = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    if (!drag && Math.abs(vel) > 1e-5) { off += vel; vel *= 0.94; }
    off = ((off % 1) + 1) % 1;
    const sc = w < 700 ? h : Math.min(w / D.aspect, h), mw = sc * D.aspect, mh = sc, ox = (w - mw) / 2, oy = (h - mh) / 2, WW = mw / VIEW;
    geom = { WW, ox, oy, mh, w };
    const base = (u) => ox + (u - off) * WW, Y = (q) => oy + q * mh;
    const shifts = [-WW, 0, WW, 2 * WW].filter((s) => true);
    ctx.save(); ctx.beginPath(); ctx.rect(ox, 0, mw, h); ctx.clip();
    const r = Math.max(0.9, mw / 900);
    // ~10k land dots: drawn once per size into one world-wide strip, then copied each frame
    const key = `${w}x${h}x${dpr}`;
    if (!land || land.key !== key) {
      const c = document.createElement('canvas'); c.width = Math.round(WW * dpr); c.height = Math.round(h * dpr); const g = c.getContext('2d'), P = c.width / dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = 'rgba(244,239,230,.2)'; g.beginPath();
      for (const [u, q] of D.pts) { const x = ((u % 1) + 1) % 1 * P, y = Y(q); for (const e of [x, x - P, x + P]) if (e > -3 && e < P + 3) { g.moveTo(e + r, y); g.arc(e, y, r, 0, 6.283); } }
      g.fill(); land = { key, c, P };
    }
    { const P = land.P, x0 = Math.round((ox + ((((-off * P) % P) + P) % P)) * dpr) / dpr; for (let x = x0 - P; x < ox + mw; x += P) ctx.drawImage(land.c, x, 0, P, h); }
    const S = D.stops.map(([n, u, q]) => [n, base(u), Y(q)]);
    for (const k of shifts) for (const [n, u, q] of D.visited || []) { const x = base(u) + k, y = Y(q); if (x < ox - 10 || x > ox + mw + 10) continue; const tw = 0.5 + 0.5 * Math.sin(t * 1.3 + u * 40);
      ctx.fillStyle = `rgba(216,180,106,${0.28 + 0.14 * tw})`; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 6.283); ctx.fill(); ctx.fillStyle = 'rgba(216,180,106,.08)'; ctx.beginPath(); ctx.arc(x, y, 6, 0, 6.283); ctx.fill(); }
    for (const k of shifts) for (const [n, u, q] of D.want || []) { const x = base(u) + k, y = Y(q); if (x < ox - 10 || x > ox + mw + 10) continue; ctx.strokeStyle = 'rgba(244,239,230,.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 6.283); ctx.stroke(); }
    const total = S.length - 1, prog = Math.min(total, t * 0.45);
    // a soft note each time the gold line reaches a city (sound.js listens)
    if (!reduced) { const k = Math.floor(prog + 1e-6); if (k > arrived) { arrived = k; if (k > 0) dispatchEvent(new CustomEvent('map:arrive', { detail: { k, last: k === total } })); } else if (k < arrived) arrived = k; }
    for (const s of shifts) for (let k = 0; k < total; k++) {
      const [, x0r, y0] = S[k], [, x1r, y1] = S[k + 1], x0 = x0r + s, x1 = x1r + s, mx = (x0 + x1) / 2, my = Math.min(y0, y1) - Math.abs(x1 - x0) * 0.22, seg = Math.max(0, Math.min(1, prog - k));
      if (Math.max(x0, x1) < ox - 20 || Math.min(x0, x1) > ox + mw + 20) continue;
      const n = Math.max(12, Math.hypot(x1 - x0, y1 - y0) / 7);
      for (let i = 0; i <= n * seg; i++) { const u = i / n, a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u; const x = a * x0 + b * mx + c * x1, y = a * y0 + b * my + c * y1;
        const fl = 0.55 + 0.45 * Math.sin(u * 30 - t * 4); ctx.fillStyle = `rgba(232,196,120,${0.35 + 0.6 * fl})`; ctx.beginPath(); ctx.arc(x, y, 1.6, 0, 6.283); ctx.fill(); }
    }
    ctx.font = `${Math.max(11, Math.min(13, w / 70))}px "Geist Mono", ui-monospace, monospace`; ctx.textBaseline = 'middle';
    for (const s of shifts) S.forEach(([n, xr, y], k) => { const x = xr + s; if (prog < k - 0.05 || x < ox - 60 || x > ox + mw + 60) return; const last = k === S.length - 1; ctx.fillStyle = last ? 'rgba(255,74,51,.95)' : 'rgba(216,180,106,.95)';
      const col = last ? '255,74,51' : '232,196,120', R0 = last ? 6.5 : 5.5, pu = 0.5 + 0.5 * Math.sin(t * 2.2 + k);
      const g = ctx.createRadialGradient(x, y, 0, x, y, R0 * 4); g.addColorStop(0, `rgba(${col},.42)`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R0 * 4, 0, 6.283); ctx.fill();
      ctx.strokeStyle = `rgba(${col},${0.55 - 0.4 * pu})`; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, R0 + 3 + pu * 5, 0, 6.283); ctx.stroke();
      ctx.fillStyle = `rgb(${col})`; ctx.strokeStyle = 'rgba(13,12,11,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, R0, 0, 6.283); ctx.stroke(); ctx.fill(); ctx.fillStyle = 'rgba(244,239,230,.92)'; const right = x < w * 0.5; ctx.textAlign = right ? 'left' : 'right';
      ctx.fillText(n.toUpperCase(), x + (right ? 15 : -15), y - 15); });
    if (hov[0] > -1 && !drag) { let best = null, bd = 14; for (const s of shifts) for (const [n, u, q] of (D.visited || []).concat(D.want || [])) { const x = base(u) + s, d = Math.hypot(x - hov[0], Y(q) - hov[1]); if (d < bd) { bd = d; best = [n, x, Y(q)]; } }
      if (best) { ctx.fillStyle = 'rgba(216,180,106,.95)'; ctx.beginPath(); ctx.arc(best[1], best[2], 3.4, 0, 6.283); ctx.fill(); const rt = best[1] < w * .8; ctx.textAlign = rt ? 'left' : 'right'; ctx.fillStyle = 'rgba(244,239,230,.9)'; ctx.fillText(best[0], best[1] + (rt ? 10 : -10), best[2] - 10); } }
    ctx.restore(); ctx.textAlign = 'left';
    if (vis && (!reduced || drag || Math.abs(vel) > 1e-5)) requestAnimationFrame(frame);
  }
  let hov = [-1, -1];
  const kick = () => { if (reduced || !vis) requestAnimationFrame(frame); };
  cv.addEventListener('pointerdown', (e) => { showLeg(true); drag = { x: e.clientX, y: e.clientY, id: e.pointerId, last: e.clientX, lt: performance.now() }; moved = 0; vel = 0; cv.style.cursor = 'grabbing'; });
  cv.addEventListener('pointermove', (e) => { const r = cv.getBoundingClientRect(); hov = [e.clientX - r.left, e.clientY - r.top];
    if (drag && geom) { const dx = e.clientX - drag.last; if (!moved && Math.abs(e.clientX - drag.x) > 4 && Math.abs(e.clientX - drag.x) > Math.abs(e.clientY - drag.y)) { moved = 1; cv.setPointerCapture(drag.id); }
      if (moved) { const now = performance.now(), d = -dx / geom.WW; off += d; vel = d / Math.max(1, now - drag.lt) * 16; drag.lt = now; e.preventDefault(); } drag.last = e.clientX; }
    kick(); });
  const leg = document.createElement('div'); leg.className = 'maplegend'; leg.setAttribute('role', 'note');
  leg.innerHTML = '<div><i class="lv"></i>Places I\'ve lived</div><div><i class="bn"></i>Places I\'ve been</div><div><i class="wt"></i>Places I want to go</div>';
  cv.parentElement.append(leg); let legT = 0;
  const showLeg = (on, ms = 6000) => { leg.classList.toggle('on', on); clearTimeout(legT); if (on) legT = setTimeout(() => leg.classList.remove('on'), ms); };
  const end = () => { if (drag) { showLeg(true); drag = null; cv.style.cursor = 'grab'; kick(); } };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); cv.addEventListener('pointerleave', () => { hov = [-1, -1]; if (!moved) end(); });
  addEventListener('keydown', (e) => { if (document.activeElement !== cv) return; if (e.key === 'ArrowLeft') { vel = -0.006; showLeg(true); kick(); } if (e.key === 'ArrowRight') { vel = 0.006; showLeg(true); kick(); } });
  cv.tabIndex = 0;
  let legShown = false;
  new IntersectionObserver((es) => { const was = vis; vis = es[0].isIntersecting; if (vis && !was) requestAnimationFrame(frame); if (vis && !legShown) { legShown = true; showLeg(true, reduced ? 4000 : (D.stops.length - 1) / 0.45 * 1000 + 1500); } }, { threshold: 0.2 }).observe(cv);
  addEventListener('resize', () => requestAnimationFrame(frame));
  window.__mapStep = (s) => { t0 = performance.now() - s * 1000; arrived = Math.floor(s * 0.45); requestAnimationFrame(frame); };
  window.__mapPan = (d) => { off += d; requestAnimationFrame(frame); };
}
// too heavy for phones; on desktop the 152 KB land file loads only once the map is close
// each map is set up when it first becomes the visible one (a rotation or resize can switch them)
const narrow = matchMedia('(max-width: 700px)');
let deskMap = false;
const wantDesk = () => { if (deskMap || v === 'a' || narrow.matches) return; deskMap = true; const road = $('#road'); const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { io.disconnect(); roadMap(road); } }, { rootMargin: '1000px 0px' }); io.observe(road); };
wantDesk(); narrow.addEventListener('change', wantDesk);

// phones: one city at a time; a tap flies the view along the gold line to the next stop
async function roadPhone(root) {
  const D = await (await fetch('assets/about_land.json')).json(), A = D.aspect, cv = root.querySelector('canvas'), ctx = cv.getContext('2d');
  const LINES = { 'Mumbai': 'Where I grew up.', 'Dubai': 'Where I went to school.', 'West Lafayette': 'Hail Purdue.' };
  const C = D.stops.map(([n, u, q]) => ({ n, x: u * A, y: q })), last = C.length - 1;
  // the same lifted curve as the desktop map, in map units (x across, y down)
  const curve = (a, b, u) => { const mx = (a.x + b.x) / 2, my = Math.min(a.y, b.y) - Math.abs(b.x - a.x) * 0.22, i = 1 - u; return [i * i * a.x + 2 * i * u * mx + u * u * b.x, i * i * a.y + 2 * i * u * my + u * u * b.y]; };
  const at = (s) => { const k = Math.min(last - 1, Math.floor(s)); return curve(C[k], C[k + 1], s - k); };
  const gap = Math.sqrt(A / D.pts.length);
  let s = 0, from = 0, to = 0, t0 = 0, dur = 1, raf = 0, played = false;
  const dots = root.querySelector('.rmdots'), nm = root.querySelector('.rmname'), ln = root.querySelector('.rmline');
  C.forEach((c, k) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', c.n); b.innerHTML = '<span></span>'; b.addEventListener('click', (e) => { e.stopPropagation(); go(k); }); dots.append(b); });
  const label = (k) => { nm.textContent = C[k].n; ln.textContent = LINES[C[k].n] || ''; [...dots.children].forEach((b, i) => b.setAttribute('aria-current', i === k)); };
  function draw(e) {
    const dpr = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    const [px, py] = at(s), far = Math.abs(at(to)[0] - at(from)[0]) + Math.abs(to - from) * 0.05, span = 0.42 + Math.sin(Math.PI * e) * Math.min(far * 0.75, 0.75), k = w / span;
    const X = (x) => w / 2 + (x - px) * k, Y = (y) => h / 2 + (y - py) * k, r = Math.max(0.8, Math.min(1.6, gap * k * 0.28));
    ctx.fillStyle = 'rgba(244,239,230,.22)'; ctx.beginPath();
    for (const [u, q] of D.pts) { let x = u * A; x += Math.round((px - x) / A) * A; const sx = X(x), sy = Y(q); if (sx < -3 || sx > w + 3 || sy < -3 || sy > h + 3) continue; ctx.moveTo(sx + r, sy); ctx.arc(sx, sy, r, 0, 6.283); }
    ctx.fill();
    // the line shows the road travelled so far, in the site's dotted gold
    const n = Math.ceil(s * 90); ctx.fillStyle = 'rgba(232,196,120,.85)';
    for (let i = 0; i <= n; i++) { const [x, y] = at(Math.min(s, i / 90)); ctx.beginPath(); ctx.arc(X(x), Y(y), 1.6, 0, 6.283); ctx.fill(); }
    C.forEach((c, i) => { const x = X(c.x), y = Y(c.y), here = Math.abs(s - i) < 0.02, R = here ? 6 : 4.5;
      const g = ctx.createRadialGradient(x, y, 0, x, y, R * 4); g.addColorStop(0, `rgba(232,196,120,${here ? .5 : .3})`); g.addColorStop(1, 'rgba(232,196,120,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R * 4, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgb(232,196,120)'; ctx.strokeStyle = 'rgba(13,12,11,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, R, 0, 6.283); ctx.stroke(); ctx.fill(); });
  }
  function go(k) {
    if (k === to && !raf) return; from = s; to = k; label(k); played = true; cancelAnimationFrame(raf); raf = 0;
    if (reduced) { s = to; draw(0); return; }
    t0 = performance.now(); dur = 1100 + 450 * Math.abs(to - from) + (Math.abs(C[to].x - C[Math.round(from)].x) > 0.5 ? 500 : 0);
    const f = (now) => { const t = Math.min(1, (now - t0) / dur), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; s = from + (to - from) * e; draw(t); raf = t < 1 ? requestAnimationFrame(f) : 0;
      if (t >= 1) dispatchEvent(new CustomEvent('map:arrive', { detail: { k: to, last: to === last } })); };
    raf = requestAnimationFrame(f);
  }
  const stage = root.querySelector('.rmstage'), next = () => go((to + 1) % C.length);
  stage.addEventListener('click', next); stage.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); next(); } });
  label(0); draw(0); addEventListener('resize', () => draw(0));
  // one flight by itself, so people see that it moves
  if (!reduced) new IntersectionObserver((es, io) => { if (es[0].isIntersecting) { io.disconnect(); setTimeout(() => { if (!played) go(1); }, 700); } }, { threshold: 0.6 }).observe(stage);
}
// phones: the same flights pre-recorded as video (assets/map, filmed from roadPhone's drawing), so a flight is one decoded
// frame per screen frame instead of ~10k dots; going back plays a reversed copy. Falls back to drawing if video fails.
async function roadVideo(root) {
  const D = await (await fetch('assets/about_land.json')).json(), names = D.stops.map(([n]) => n), last = names.length - 1;
  const LINES = { 'Mumbai': 'Where I grew up.', 'Dubai': 'Where I went to school.', 'West Lafayette': 'Hail Purdue.' };
  const FPS = 60, STOP = [0, 93, 216], END = STOP[last] / FPS, at = (k) => STOP[k] / FPS;
  const stage = root.querySelector('.rmstage'), cv = stage.querySelector('canvas');
  const dots = root.querySelector('.rmdots'), nm = root.querySelector('.rmname'), ln = root.querySelector('.rmline');
  const mk = (src, pre) => { const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.preload = pre; v.disablePictureInPicture = true; v.setAttribute('aria-hidden', 'true');
    v.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;pointer-events:none'; v.src = src; return v; };
  const fwd = mk('assets/map/flight.mp4', 'auto'), back = mk('assets/map/flight-back.mp4', 'none'); fwd.poster = 'assets/map/flight.webp'; back.style.visibility = 'hidden';
  let failed = false; const fail = () => { if (failed) return; failed = true; fwd.remove(); back.remove(); dots.innerHTML = ''; cv.style.visibility = ''; roadPhone(root); };
  fwd.addEventListener('error', fail); back.addEventListener('error', fail);
  cv.style.visibility = 'hidden'; stage.append(fwd, back);
  let cur = 0, busy = false, played = false;
  names.forEach((n, k) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', n); b.innerHTML = '<span></span>'; b.addEventListener('click', (e) => { e.stopPropagation(); go(k); }); dots.append(b); });
  const label = (k) => { nm.textContent = names[k]; ln.textContent = LINES[names[k]] || ''; [...dots.children].forEach((b, i) => b.setAttribute('aria-current', i === k)); };
  // every wait has a time limit, so a browser that skips an event can't lock the taps
  const once = (v, ev, ms = 1500) => new Promise((ok) => { const t = setTimeout(ok, ms); v.addEventListener(ev, () => { clearTimeout(t); ok(); }, { once: true }); });
  const seek = async (v, t) => {
    if (v.readyState < 1) await once(v, 'loadedmetadata', 8000);
    if (Math.abs(v.currentTime - t) > 1e-3) { const done = once(v, 'seeked'); v.currentTime = t; await done; }
    if (v.readyState < 2) await once(v, 'loadeddata', 8000);
  };
  const show = (v) => { fwd.style.visibility = v === fwd ? '' : 'hidden'; back.style.visibility = v === back ? '' : 'hidden'; };
  async function go(k) {
    if (busy || failed || k === cur) return; busy = true; played = true; label(k);
    const v = k > cur ? fwd : back, a = k > cur ? at(cur) : END - at(cur), b = k > cur ? at(k) : END - at(k);
    if (v === back && back.preload === 'none') { back.preload = 'auto'; back.load(); }
    try {
      await seek(v, a); show(v);
      if (reduced) { await seek(v, b); }
      else {
        await v.play();
        // stop on the city's frame; the frame callback is exact where it exists, rAF elsewhere
        // frame callbacks stop once a video ends, so 'ended' and a timer also finish the flight
        await new Promise((ok) => { let done = false; const end = () => { if (done) return; done = true; v.pause(); clearTimeout(t); ok(); };
          const t = setTimeout(end, (b - a) * 1000 + 1500); v.addEventListener('ended', end, { once: true });
          const tick = () => { if (done) return; if (v.currentTime >= b - 0.5 / FPS || v.ended) end(); else if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(tick); else requestAnimationFrame(tick); }; tick(); });
        await seek(v, b);
      }
      // keep both copies on this city so the next flight starts without a jump
      const o = v === fwd ? back : fwd; if (o.preload !== 'none') seek(o, o === fwd ? at(k) : END - at(k));
      cur = k; dispatchEvent(new CustomEvent('map:arrive', { detail: { k, last: k === last } }));
    } catch (e) { console.error(e); fail(); }
    busy = false;
  }
  const next = () => go(cur === last ? 0 : cur + 1);
  stage.addEventListener('click', next); stage.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); next(); } });
  label(0);
  if (!reduced) new IntersectionObserver((es, io) => { if (es[0].isIntersecting) { io.disconnect(); setTimeout(() => { if (!played) go(1); }, 700); } }, { threshold: 0.6 }).observe(stage);
}
let phoneMap = false;
const wantPhone = () => { if (phoneMap || !narrow.matches) return; phoneMap = true; const rm = $('.roadm'); const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { io.disconnect(); roadVideo(rm); } }, { rootMargin: '800px 0px' }); io.observe(rm); };
wantPhone(); narrow.addEventListener('change', wantPhone);



// via our own /api/last so the Spotify keys stay server-side
(async () => {
  const el = document.getElementById('np'); if (!el) return;
  try {
    const r = await fetch('/api/last', { headers: { accept: 'application/json' } });
    if (!r.ok) return;
    const t = await r.json(); if (!t || !t.name) return;
    const a = document.createElement('a');
    a.textContent = t.name;
    if (/^https:\/\/open\.spotify\.com\//.test(t.url || '')) { a.href = t.url; a.target = '_blank'; a.rel = 'noopener'; }
    const by = document.createElement('i'); by.textContent = t.artists || '';
    a.title = t.name; by.title = t.artists || '';
    el.replaceChildren(a, by); el.title = 'Last played on Spotify';
  } catch (e) { /* keep the fallback text */ }
})();
