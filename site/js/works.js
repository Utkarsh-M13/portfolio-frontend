
import { PROJECTS, EXPERIENCE, GROUPS } from './data.js';
import { mountViz } from './viz.js';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const P = PROJECTS, byId = Object.fromEntries(P.map((p) => [p.id, p]));
const statsHTML = (p) => `<div class="stats">${p.stats.map(([b, s]) => `<div><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join('')}</div>`;
const viz = (kind) => `<canvas class="viz" data-viz="${kind}"></canvas>`;
function mountAll(root) { root.querySelectorAll('canvas[data-viz]').forEach((c) => mountViz(c, c.dataset.viz)); root.querySelectorAll('[data-open]').forEach((el) => el.addEventListener('click', () => openCS(el.dataset.open))); }

// preview only: stands in for text Utkarsh hasn't written yet
// preview switch: ?sky=b draws the two group outlines; the default is the plain sky
const GROUPED = new URLSearchParams(location.search).get('sky') === 'b';
const DRAFT = '<p class="draft">Text coming</p>';
// one sky: a line means two projects have something real in common, whichever group they're in
const LINKS = [['agent', 'datafixer'], ['agent', 'crm'], ['agent', 'kws'], ['kws', 'har'], ['har', 'boilerpark'], ['datafixer', 'trader'], ['trader', 'crm'], ['boilerpark', 'agent'],
  ['horse', 'har'], ['horse', 'boilerpark'], ['site', 'trader']];
const PL = {
  obs2: { name: 'A · Observatory II', blurb: 'The night sky from the hero, with every project as a star; the constellation draws itself in. The agent is featured from the start. Hover or tap any star to feature it instead; click the featured star (or "Open") for the case study. Arrow keys step through them.',
    html: () => `<section class="o2" id="o2"><canvas class="o2bg" id="o2bg"></canvas><div class="o2head"><div class="wrap"><h2 class="sh">Projects</h2>${GROUPED ? '' : '<p class="o2lede">Problems I found, and what I built to fix them.</p>'}</div></div>
      <div class="o2world" id="o2w"><svg id="o2svg"></svg>${GROUPED ? [1, 2].map((g) => `<p class="o2g g${g}" data-g="${g}">${esc(GROUPS[g])}</p>`).join('') : ''}${P.map((p, i) => `<button class="o2s${GROUPED ? ' g' + p.group : ''}${p.lead ? ' lead' : ''}" data-id="${p.id}" style="--dl:${(i * 0.57) % 4}s"><i></i><span>${esc(p.title)}</span></button>`).join('')}</div>
      <div class="o2card" id="o2c"></div></section>`,
    after: () => {
      const sec = $('#o2'), svg = $('#o2svg'), cv = $('#o2bg'), C = $('#o2c');
      const stars = [...sec.querySelectorAll('.o2s')], reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const PD = { datafixer: [51, 25], kws: [83, 21], agent: [65, 41], boilerpark: [89, 52], crm: [55, 56], horse: [76, 59], trader: [47, 71], site: [62, 80], har: [79, 76] };
      const PM = { datafixer: [20, 26], kws: [78, 25], agent: [50, 32], crm: [18, 39], boilerpark: [82, 38], horse: [52, 44], trader: [20, 54], har: [80, 54], site: [50, 59.5] };
      let cur = null, w = 0, h = 0, POS2 = PD;
      // a soft outline around one group: the hull of its stars and names, rounded out with a little wobble so it reads as a shape, not a box
      const hull = (pts) => { pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
        for (const q of pts) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
        for (const q of pts.slice().reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
        return lo.slice(0, -1).concat(up.slice(0, -1)); };
      const blob = (g) => { const pts = [], pad = (g === 1 ? 22 : 16) * (POS2 === PM ? .6 : 1); stars.filter((s) => byId[s.dataset.id].group === g).forEach((s, k) => { const x = parseFloat(s.style.left), y = parseFloat(s.style.top), hw = s.offsetWidth / 2 - 10, hh = s.offsetHeight / 2 - 10;
          for (const [dx, dy] of [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]]) { const r = pad * (.75 + .5 * ((Math.sin(k * 12.9 + dx * .07 + g) + 1) / 2)); for (let a = 0; a < 6.283; a += .5) pts.push([x + dx + r * Math.cos(a), y + dy + r * Math.sin(a)]); } });
        let ring = hull(pts); const sm = (r) => r.flatMap((q, k) => { const n = r[(k + 1) % r.length]; return [[q[0] * .75 + n[0] * .25, q[1] * .75 + n[1] * .25], [q[0] * .25 + n[0] * .75, q[1] * .25 + n[1] * .75]]; });
        // densify, push out by a slow wave around the centre, then smooth: the edges bulge instead of running straight
        ring = ring.flatMap((q, k) => { const n = ring[(k + 1) % ring.length], m = Math.max(1, Math.round(Math.hypot(n[0] - q[0], n[1] - q[1]) / 18)); return Array.from({ length: m }, (_, t) => [q[0] + (n[0] - q[0]) * t / m, q[1] + (n[1] - q[1]) * t / m]); });
        const mx = ring.reduce((s, q) => s + q[0], 0) / ring.length, my = ring.reduce((s, q) => s + q[1], 0) / ring.length;
        ring = ring.map(([x, y]) => { const t = Math.atan2(y - my, x - mx), d = pad * (.55 + .45 * Math.sin(3 * t + g * 1.7) + .3 * Math.sin(5 * t + g)); return [x + Math.cos(t) * Math.max(0, d), y + Math.sin(t) * Math.max(0, d)]; });
        for (let it = 0; it < 3; it++) ring = sm(ring); ring = ring.filter((_, k) => k % 4 === 0);
        const bb = ring.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [1e9, 1e9, -1e9, -1e9]); blobBox[g] = bb;
        return `<path class="blob g${g}" pathLength="1" style="stroke-dasharray:1;stroke-dashoffset:${sec._drawn ? 0 : 1}" d="M${ring.map(([x, y]) => x.toFixed(1) + ' ' + y.toFixed(1)).join('L')}Z"/>`; };
      const blobBox = {};
      // each group's line sits outside its outline: the first above it, the second below it (or beside it when there's no room)
      const label = () => sec.querySelectorAll('.o2g').forEach((el) => { const [x0, y0, , y1] = blobBox[el.dataset.g], eh = el.offsetHeight, up = el.dataset.g === '1', room = h - y1 > eh + 28;
        el.style.left = Math.min(w - el.offsetWidth - 16, Math.max(16, up || room ? x0 + 12 : x0 - el.offsetWidth - 14)) + 'px'; el.style.top = (up ? y0 - eh - 6 : room ? y1 + 8 : (y0 + y1) / 2 - eh / 2) + 'px'; el.style.textAlign = up || room ? 'left' : 'right'; });
      const pt = (id) => [POS2[id][0] / 100 * w, POS2[id][1] / 100 * h];
      const lay = () => { w = sec.clientWidth; h = sec.clientHeight; POS2 = matchMedia('(max-width: 860px)').matches ? PM : PD; /* matches the card's 860px breakpoint */ stars.forEach((s) => { const [x, y] = pt(s.dataset.id); s.style.left = x + 'px'; s.style.top = y + 'px'; });
        svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.innerHTML = (GROUPED ? [1, 2].map(blob).join('') : '') + LINKS.map(([a, b]) => { const [x1, y1] = pt(a), [x2, y2] = pt(b), L = Math.hypot(x2 - x1, y2 - y1); return `<line data-a="${a}" data-b="${b}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" style="stroke-dasharray:${L};stroke-dashoffset:${sec._drawn ? 0 : L}"/>`; }).join('');
        if (GROUPED) label(); if (cur) hot(cur); };
      // drawn once; CSS fades the three layers, so nothing repaints per frame
      const layers = [cv, cv.cloneNode(), cv.cloneNode()]; layers.slice(1).forEach((c) => cv.after(c)); layers.forEach((c, i) => c.classList.add('o2l' + i));
      let vis = false;
      const seed = () => { const d = Math.min(1.5, devicePixelRatio || 1); const cx = layers.map((c) => { c.width = w * d; c.height = h * d; const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); return x; });
        let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; const n = Math.round(w * h / 1400);
        for (let k = 0; k < n; k++) { const dt = { x: rnd() * w, y: rnd() * h, r: rnd() ** 3 * 1.4 + .25, p: rnd(), z: rnd(), g: rnd() < .06 }; const x = cx[k % 3], a = (.45 + .35 * dt.z) * (dt.r > .9 ? 1 : .7);
          x.fillStyle = dt.g ? `rgba(216,180,106,${a})` : `rgba(244,239,230,${a * .8})`; x.beginPath(); x.arc(dt.x, dt.y, dt.r, 0, 6.283); x.fill(); } };
      const draw = () => {};
      new IntersectionObserver((es) => { vis = es[0].isIntersecting; sec.classList.toggle('live', vis); if (vis) {
        if (!sec._drawn) { sec._drawn = true; svg.querySelectorAll('path, line').forEach((l, i) => { l.style.transitionDelay = i * 0.12 + 's'; l.style.strokeDashoffset = 0; }); sec.classList.add('drawn'); } } }, { threshold: .25 }).observe(sec);
      const hot = (id) => { const nb = new Set(LINKS.filter((l) => l.includes(id)).flat()); stars.forEach((st) => { st.classList.toggle('sel', st.dataset.id === id); st.classList.toggle('nb', nb.has(st.dataset.id) && st.dataset.id !== id); });
        svg.querySelectorAll('line').forEach((l) => l.classList.toggle('hot', l.dataset.a === id || l.dataset.b === id)); };
      const show = (id) => { if (id === cur) return; cur = id; const p = byId[id]; hot(id); C.classList.remove('on');
        clearTimeout(C._t); C._t = setTimeout(() => { C.innerHTML = `<div class="rn">${p.n}</div><div class="k">${esc(p.kind)} · ${esc(p.date)}</div><h3>${esc(p.title)}</h3>${p.draft ? DRAFT : `<p>${esc(p.line)}</p><div class="st"><b>${esc(p.stat[0])}</b><span>${esc(p.stat[1])}</span></div>`}<button class="go" type="button">Open the case study →</button>`;
          C.querySelector('.go').addEventListener('click', () => openCS(id)); C.classList.add('on'); }, C._shown ? 110 : 0); C._shown = true; };
      const hover = matchMedia('(hover:hover)').matches;
      // short delay so crossing other stars on the way to the card doesn't switch it
      stars.forEach((st) => { if (hover) { st.addEventListener('pointerenter', () => { clearTimeout(st._h); st._h = setTimeout(() => show(st.dataset.id), 140); }); st.addEventListener('pointerleave', () => clearTimeout(st._h)); }
        st.addEventListener('focus', () => show(st.dataset.id));
        st.addEventListener('click', () => { clearTimeout(st._h); if (cur === st.dataset.id) openCS(cur); else show(st.dataset.id); }); });
      addEventListener('keydown', (e) => { if ($('#cs').classList.contains('on') || !vis) return; const i = P.findIndex((p) => p.id === cur); if (e.key === 'ArrowRight') show(P[(i + 1) % P.length].id); if (e.key === 'ArrowLeft') show(P[(i + P.length - 1) % P.length].id); });
      addEventListener('resize', () => { lay(); seed(); }); lay(); seed(); draw(0); show(P[0].id);
    } },
};
const EL = {
  timeline: { name: 'Timeline', blurb: 'Gold fills the line as you scroll; each role has a 2024-2026 track and a More toggle.',
    html: () => { const R = { 2026: 'MMXXVI', 2025: 'MMXXV', 2024: 'MMXXIV' }, lo = 2024, hi = 2027;
      return `<section class="block wrap"><div class="head"><h2 class="sh">Experience</h2></div><div class="tlw"><div class="fill" aria-hidden="true"></div><div class="tl">${EXPERIENCE.map((e) => { const now = /now/i.test(e.when), a = ((e.s - lo) / (hi - lo)) * 100, b = ((Math.min(e.e, hi) - lo) / (hi - lo)) * 100;
        return `<div class="e${now ? ' now' : ''}"><div class="yr">${R[e.y]}</div><h3>${esc(e.org)}</h3><div class="r">${esc(e.role)} · ${esc(e.when)}</div><p class="ln">${esc(e.line)}</p>`
        + `<div class="tlk" aria-hidden="true"><div class="tlb"><i style="left:${a.toFixed(1)}%;width:${(b - a).toFixed(1)}%"></i>${now ? `<b style="left:${b.toFixed(1)}%"></b>` : ''}</div><div class="tly"><span>2024</span><span>2025</span><span>2026</span></div></div>`
        + `<div class="tlm"><button class="tg" type="button" aria-expanded="false">More ↓</button><div class="body"><div><div class="tech">${e.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>${e.where ? `<div class="where">${esc(e.where)}</div>` : ''}</div></div></div></div>`; }).join('')}</div></div></section>`; },
    after: () => { const els = [...document.querySelectorAll('.tl .e')], io = new IntersectionObserver((es) => es.forEach((x) => x.isIntersecting && x.target.classList.add('in')), { threshold: .2 }); els.forEach((e) => io.observe(e));
      document.querySelectorAll('.tl .tlm .tg').forEach((t) => t.addEventListener('click', () => { const m = t.parentElement, on = !m.classList.contains('on'); m.classList.toggle('on', on); t.setAttribute('aria-expanded', on); t.textContent = on ? 'Less ↑' : 'More ↓'; }));
      const tlw = document.querySelector('.tlw'), fill = tlw.querySelector('.fill'); let tick = 0;
      const upd = () => { tick = 0; const r = tlw.getBoundingClientRect(), h = Math.max(0, Math.min(r.height, innerHeight * 0.55 - r.top)); fill.style.height = h + 'px'; els.forEach((e) => e.classList.toggle('lit', e.getBoundingClientRect().top - r.top + 14 <= h)); };
      addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(upd); }, { passive: true }); addEventListener('resize', upd); upd(); } },
};
const PHOTO = ['plain', 'toned'].find((v) => v === new URLSearchParams(location.search).get('photos')); // allow-listed: this value goes into HTML
const cs = $('#cs'), panel = $('.panel', cs); let last = null;
function openCS(id) {
  const p = byId[id]; if (!p) return; const i = P.indexOf(p), prev = P[(i + P.length - 1) % P.length], next = P[(i + 1) % P.length];
  panel.innerHTML = `<div class="top"><span class="eyebrow">${p.n} · Case study</span><button class="x" type="button">Close</button></div><div class="cshero">${PHOTO && p.photo ? `<img class="csphoto ${PHOTO}" src="${p.photo}" alt="">` : viz(p.viz)}</div><div class="in">${p.draft ? `<div class="cstop"><div class="eyebrow cs-tech" style="color:var(--ink3)">${p.stack.map(esc).join(' · ')}</div></div><h3 id="csT">${esc(p.full || p.title)}</h3>${DRAFT}` : `<div class="cstop"><div class="eyebrow cs-tech" style="color:var(--ink3)">${(p.key || p.stack.slice(0, 4)).map(esc).join(' · ')}</div>${p.links ? `<p class="cslinks">${p.links.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)} <span aria-hidden="true">↗</span></a>`).join('')}</p>` : ''}</div><h3 id="csT">${esc(p.full || p.title)}</h3><p class="one">${esc(p.one)}</p>${statsHTML(p)}<div class="tags" style="margin-bottom:22px">${p.stack.map((s) => `<span class="pill">${esc(s)}</span>`).join('')}</div>${p.sections.map(([h, t]) => `<div class="sec"><h5>${esc(h)}</h5><p>${esc(t)}</p></div>`).join('')}<div class="sec"><h5>Built with</h5><p class="bw">${p.stack.map(esc).join(' · ')}</p></div>`}<div class="nav"><button data-go="${prev.id}">← ${esc(prev.title)}</button><button data-go="${next.id}">${esc(next.title)} →</button></div></div>`;
  panel.querySelectorAll('canvas[data-viz]').forEach((c) => mountViz(c, c.dataset.viz));
  panel.querySelector('.x').addEventListener('click', closeCS); panel.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => openCS(b.dataset.go)));
  last = last || document.activeElement; cs.classList.add('on'); cs.inert = false; document.documentElement.classList.add('cs-open'); cs.setAttribute('aria-hidden', 'false'); panel.scrollTop = 0; panel.querySelector('.x').focus();
  history.replaceState(null, '', '#' + id);
}
cs.inert = true;
function closeCS() { cs.classList.remove('on'); cs.inert = true; document.documentElement.classList.remove('cs-open'); cs.setAttribute('aria-hidden', 'true'); last?.focus?.(); last = null; history.replaceState(null, '', location.pathname + location.search); }
$('.scrim', cs).addEventListener('click', closeCS); addEventListener('keydown', (e) => { if (e.key === 'Escape' && cs.classList.contains('on')) closeCS(); });
for (const [id, L] of [['#P', PL.obs2], ['#E', EL.timeline]]) { const root = $(id); root.innerHTML = L.html(); mountAll(root); L.after?.(); }
if (byId[location.hash.slice(1)]) openCS(location.hash.slice(1));

{ const nav = $('#topnav'), links = [...nav.querySelectorAll('a[data-s]')], secs = links.map((a) => document.getElementById(a.dataset.s));
  let tick = 0; const upd = () => { tick = 0; const P0 = secs[0].getBoundingClientRect().top; const past = P0 < innerHeight * 0.35;
    nav.classList.toggle('on', past); document.documentElement.classList.toggle('past', past);
    let cur = -1; secs.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * 0.4) cur = i; }); links.forEach((a, i) => a.classList.toggle('cur', i === cur)); };
  addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(upd); }, { passive: true }); addEventListener('resize', upd); upd(); }


