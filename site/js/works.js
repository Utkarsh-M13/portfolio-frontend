
import { PROJECTS, EXPERIENCE } from './data.js';
import { mountViz } from './viz.js';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const P = PROJECTS, byId = Object.fromEntries(P.map((p) => [p.id, p]));
const head = (eyebrow, title, sub) => `<div class="head"><div class="eyebrow">${eyebrow}</div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>`;
const statsHTML = (p) => `<div class="stats">${p.stats.map(([b, s]) => `<div><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join('')}</div>`;
const viz = (kind) => `<canvas class="viz" data-viz="${kind}"></canvas>`;
function mountAll(root) { root.querySelectorAll('canvas[data-viz]').forEach((c) => mountViz(c, c.dataset.viz)); root.querySelectorAll('[data-open]').forEach((el) => el.addEventListener('click', () => openCS(el.dataset.open))); }

const POS = { agent: [50, 46], datafixer: [22, 28], kws: [78, 24], boilerpark: [80, 70], har: [60, 82], trader: [22, 74], crm: [36, 58] };
const LINKS = [['agent', 'datafixer'], ['agent', 'crm'], ['agent', 'kws'], ['kws', 'har'], ['har', 'boilerpark'], ['datafixer', 'trader'], ['trader', 'crm'], ['boilerpark', 'agent']];
const skyHTML = (extra = '') => `<div class="sky">${'<svg viewBox="0 0 100 100" preserveAspectRatio="none">' + LINKS.map(([a, b]) => `<line data-a="${a}" data-b="${b}" x1="${POS[a][0]}" y1="${POS[a][1]}" x2="${POS[b][0]}" y2="${POS[b][1]}" stroke="rgba(216,180,106,.28)" stroke-width=".15" vector-effect="non-scaling-stroke" stroke-dasharray="2 2"/>`).join('') + '</svg>'}${P.map((p) => `<button class="star" data-id="${p.id}" style="left:${POS[p.id][0]}%;top:${POS[p.id][1]}%"><i style="width:${p.lead ? 20 : 10}px;height:${p.lead ? 20 : 10}px"></i><span>${esc(p.title)}</span><small>${esc(p.kind.split(' · ')[0])}</small></button>`).join('')}${extra}</div>`;
const hotLinks = (root, id) => root.querySelectorAll('.sky line').forEach((l) => l.classList.toggle('hot', !!id && (l.dataset.a === id || l.dataset.b === id)));
const first = (t) => (t.match(/^.*?[.!?](\s|$)/) || [t])[0].trim();
const ROM = (n) => { const r = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]; let o = ''; for (const [v, c] of r) while (n >= v) { o += c; n -= v; } return o; };
const PL = {
  obs2: { name: 'A · Observatory II', blurb: 'The night sky from the hero, with every project as a star; the constellation draws itself in. The agent is featured from the start. Hover or tap any star to feature it instead; click the featured star (or "Open") for the case study. Arrow keys step through them.',
    html: () => `<section class="o2" id="o2"><canvas class="o2bg" id="o2bg"></canvas><div class="o2head"><div class="wrap"><h2 class="sh">Projects</h2></div></div>
      <div class="o2world" id="o2w"><svg id="o2svg"></svg>${P.map((p, i) => `<button class="o2s ${p.lead ? 'lead' : ''}" data-id="${p.id}" style="--dl:${(i * 0.57) % 4}s"><i></i><span>${esc(p.title)}</span></button>`).join('')}</div>
      <div class="o2card" id="o2c"></div></section>`,
    after: () => {
      const sec = $('#o2'), svg = $('#o2svg'), cv = $('#o2bg'), C = $('#o2c');
      const stars = [...sec.querySelectorAll('.o2s')], reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const PD = { agent: [64, 50], datafixer: [50, 30], kws: [83, 25], boilerpark: [89, 62], har: [75, 81], trader: [47, 72], crm: [57, 64] };
      const PM = { agent: [52, 34], datafixer: [24, 22], kws: [78, 17], boilerpark: [82, 44], har: [62, 53], trader: [18, 48], crm: [36, 41] };
      let cur = null, w = 0, h = 0, POS2 = PD;
      const pt = (id) => [POS2[id][0] / 100 * w, POS2[id][1] / 100 * h];
      const lay = () => { w = sec.clientWidth; h = sec.clientHeight; POS2 = w < 760 ? PM : PD; stars.forEach((s) => { const [x, y] = pt(s.dataset.id); s.style.left = x + 'px'; s.style.top = y + 'px'; });
        svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.innerHTML = LINKS.map(([a, b]) => { const [x1, y1] = pt(a), [x2, y2] = pt(b), L = Math.hypot(x2 - x1, y2 - y1); return `<line data-a="${a}" data-b="${b}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" style="stroke-dasharray:${L};stroke-dashoffset:${sec._drawn ? 0 : L}"/>`; }).join('');
        if (cur) hot(cur); };
      // starfield drawn once into three layers; CSS fades the layers out of phase (composited, no per-frame repaint)
      const layers = [cv, cv.cloneNode(), cv.cloneNode()]; layers.slice(1).forEach((c) => cv.after(c)); layers.forEach((c, i) => c.classList.add('o2l' + i));
      let vis = false;
      const seed = () => { const d = Math.min(1.5, devicePixelRatio || 1); const cx = layers.map((c) => { c.width = w * d; c.height = h * d; const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); return x; });
        let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; const n = Math.round(w * h / 1400);
        for (let k = 0; k < n; k++) { const dt = { x: rnd() * w, y: rnd() * h, r: rnd() ** 3 * 1.4 + .25, p: rnd(), z: rnd(), g: rnd() < .06 }; const x = cx[k % 3], a = (.45 + .35 * dt.z) * (dt.r > .9 ? 1 : .7);
          x.fillStyle = dt.g ? `rgba(216,180,106,${a})` : `rgba(244,239,230,${a * .8})`; x.beginPath(); x.arc(dt.x, dt.y, dt.r, 0, 6.283); x.fill(); } };
      const draw = () => {};
      new IntersectionObserver((es) => { vis = es[0].isIntersecting; sec.classList.toggle('live', vis); if (vis) {
        if (!sec._drawn) { sec._drawn = true; svg.querySelectorAll('line').forEach((l, i) => { l.style.transitionDelay = i * 0.12 + 's'; l.style.strokeDashoffset = 0; }); } } }, { threshold: .25 }).observe(sec);
      const hot = (id) => { const nb = new Set(LINKS.filter((l) => l.includes(id)).flat()); stars.forEach((st) => { st.classList.toggle('sel', st.dataset.id === id); st.classList.toggle('nb', nb.has(st.dataset.id) && st.dataset.id !== id); });
        svg.querySelectorAll('line').forEach((l) => l.classList.toggle('hot', l.dataset.a === id || l.dataset.b === id)); };
      const show = (id) => { if (id === cur) return; cur = id; const p = byId[id]; hot(id); C.classList.remove('on');
        clearTimeout(C._t); C._t = setTimeout(() => { C.innerHTML = `<div class="rn">${p.n}</div><div class="k">${esc(p.kind)} · ${esc(p.date)}</div><h3>${esc(p.title)}</h3><p>${esc(p.line)}</p><div class="st"><b>${esc(p.stat[0])}</b><span>${esc(p.stat[1])}</span></div><button class="go" type="button">Open the case study →</button>`;
          C.querySelector('.go').addEventListener('click', () => openCS(id)); C.classList.add('on'); }, C._shown ? 110 : 0); C._shown = true; };
      const hover = matchMedia('(hover:hover)').matches;
      // hover intent: switch only once the pointer rests on a star (~140 ms), so moving across the sky to the card's button doesn't swap the card
      stars.forEach((st) => { if (hover) { st.addEventListener('pointerenter', () => { clearTimeout(st._h); st._h = setTimeout(() => show(st.dataset.id), 140); }); st.addEventListener('pointerleave', () => clearTimeout(st._h)); }
        st.addEventListener('focus', () => show(st.dataset.id));
        st.addEventListener('click', () => { clearTimeout(st._h); if (cur === st.dataset.id) openCS(cur); else show(st.dataset.id); }); });
      addEventListener('keydown', (e) => { if ($('#cs').classList.contains('on') || !vis) return; const i = P.findIndex((p) => p.id === cur); if (e.key === 'ArrowRight') show(P[(i + 1) % P.length].id); if (e.key === 'ArrowLeft') show(P[(i + P.length - 1) % P.length].id); });
      addEventListener('resize', () => { lay(); seed(); }); lay(); seed(); draw(0); show(P[0].id);
    } },
  obs: { name: 'Earlier: Observatory', blurb: 'Hall + Constellation. One project is featured in full on the left; every project is a star on the right, joined by shared skills. Hover or tap a star to feature it; click again (or "Read") for the case study.',
    html: () => `<section class="block wrap">${head('II · Works', "Things I've <em>built</em>.", '')}<div class="obs" id="obs"><div class="obs-feat" id="obsF"></div>${skyHTML('<div class="hint">Lines join projects that share skills.</div>')}</div><div class="obs-list">${P.map((p) => `<button type="button" data-id="${p.id}"><span class="rn">${p.n}</span>${esc(p.title)}</button>`).join('')}</div></section>`,
    after: () => { const root = $('#P'), F = $('#obsF'); let cur = null;
      const show = (id) => { if (id === cur) return; cur = id; const p = byId[id]; F.classList.add('swap');
        setTimeout(() => { F.innerHTML = `<div class="num">${p.n}</div><div class="k">${esc(p.kind)} · ${esc(p.date)}</div><h3>${esc(p.title)}</h3><p>${esc(p.one)}</p>${statsHTML(p)}<button class="go" type="button" data-open="${p.id}">Read the case study →</button>`; F.querySelector('[data-open]').addEventListener('click', () => openCS(p.id)); F.classList.remove('swap'); }, 180);
        root.querySelectorAll('.star').forEach((s) => s.classList.toggle('sel', s.dataset.id === id)); root.querySelectorAll('.obs-list button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === id)); hotLinks(root, id); };
      root.querySelectorAll('.star').forEach((s) => { s.addEventListener('pointerenter', () => show(s.dataset.id)); s.addEventListener('focus', () => show(s.dataset.id)); s.addEventListener('click', () => { if (cur === s.dataset.id && s._armed) openCS(s.dataset.id); else { show(s.dataset.id); } s._armed = true; }); s.addEventListener('pointerleave', () => { s._armed = matchMedia('(hover:hover)').matches; }); });
      root.querySelectorAll('.obs-list button').forEach((b) => b.addEventListener('click', () => show(b.dataset.id)));
      show(P[0].id); } },
  chart: { name: 'B · Star chart', blurb: 'Constellation + Index. A clear list you can scan and click on the left; the star map on the right lights up whichever project you point at and the ones it connects to.',
    html: () => `<section class="block wrap">${head('II · Works', 'A <em>star chart</em> of builds.', '')}<div class="chart" id="chart"><div class="index">${P.map((p) => `<button class="row" data-open="${p.id}" data-id="${p.id}"><span class="i">${p.n}</span><span class="t">${esc(p.title)}<small>${esc(p.kind)}</small></span><span class="d">${esc(p.date)}</span></button>`).join('')}</div><div class="skywrap">${skyHTML('<div class="hint">Lines join projects that share skills.</div>')}</div></div></section>`,
    after: () => { const ch = $('#chart'); const hot = (id) => { ch.classList.toggle('hov', !!id); ch.querySelectorAll('[data-id]').forEach((el) => el.classList.toggle('hot', !!id && el.dataset.id === id)); hotLinks(ch, id); };
      ch.querySelectorAll('[data-id]').forEach((el) => { el.addEventListener('pointerenter', () => hot(el.dataset.id)); el.addEventListener('pointerleave', () => hot(null)); el.addEventListener('focus', () => hot(el.dataset.id)); el.addEventListener('blur', () => hot(null)); });
      ch.querySelectorAll('.star').forEach((s) => s.addEventListener('click', () => openCS(s.dataset.id))); } },
  carved: { name: 'C · Carved terminal', blurb: 'The terminal, made old: a command line set in dark marble with a gold inscription and Roman line numbers. It lists the works; click one, or type open, cat or help.',
    html: () => PL.shell.html().replace('class="term"', 'class="term carved"').replace(/<span style="margin-left:8px">utkarsh@works: ~<\/span>/, '<span>VTKARSH · OPERA · MMXXVI</span>').replace('ls <em>~/works</em>', 'The <em>works</em>, in code.'),
    after: () => { const out = $('#tout'); const num = () => [...out.children].forEach((d, i) => { d.dataset.rn = ROM(i + 1); }); new MutationObserver(num).observe(out, { childList: true }); PL.shell.after(); num(); } },
  hall: { name: 'Earlier: Hall', blurb: 'The lead project gets a big framed feature; the rest are marble plaques. Click anything to open its case study.',
    html: () => { const [L, ...R] = P; return `<section class="block wrap">${head('II · Works', "Things I've <em>built</em>.", 'Mostly AI that does real work for real people, plus the systems underneath it.')}
      <div class="hall-lead" data-open="${L.id}"><div><div class="num">I</div><h3>${esc(L.title)}</h3><p>${esc(L.one)}</p>${statsHTML(L)}<span class="more">Read the case study →</span></div><div class="frame">${viz(L.viz)}</div></div>
      <div class="plaques">${R.map((p) => `<button class="plaque" data-open="${p.id}"><div class="stone" style="background-position:${(p.n.length * 23) % 100}% ${(p.n.length * 41) % 100}%"><span class="rn">${p.n}</span></div><div class="pb"><div class="k">${esc(p.kind)} · ${esc(p.date)}</div><h4>${esc(p.title)}</h4><p>${esc(p.one)}</p></div></button>`).join('')}</div></section>`; } },
  index: { name: 'Earlier: Index', blurb: 'A quiet list in big type. Hovering a row shows a live preview that follows the cursor; clicking opens the case study.',
    html: () => `<section class="block wrap">${head('II · Works', 'Index of <em>works</em>.', '')}<div class="index">${P.map((p) => `<button class="row" data-open="${p.id}" data-viz-kind="${p.viz}"><span class="i">${p.n}</span><span class="t">${esc(p.title)}</span><span class="k">${esc(p.kind)}</span><span class="d">${esc(p.date)}</span></button>`).join('')}</div></section>`,
    after: () => { const f = $('#float'); let kind = null; document.querySelectorAll('.row').forEach((r) => { r.addEventListener('pointerenter', () => { if (kind !== r.dataset.vizKind) { kind = r.dataset.vizKind; const c = document.createElement('canvas'); c.className = 'viz'; f.replaceChildren(c); mountViz(c, kind); } f.classList.add('on'); }); r.addEventListener('pointerleave', () => f.classList.remove('on')); });
      addEventListener('pointermove', (e) => { f.style.left = e.clientX + 180 + 'px'; f.style.top = e.clientY + 'px'; }); } },
  sky: { name: 'Earlier: Constellation', blurb: 'Projects as stars in the dot field from the hero, linked by shared skills. The lead project burns gold. Click a star.',
    html: () => { const pos = { agent: [50, 46], datafixer: [24, 30], kws: [76, 26], boilerpark: [78, 70], har: [60, 80], trader: [26, 74], crm: [38, 58] };
      const size = { agent: 22 }; const links = [['agent', 'datafixer'], ['agent', 'crm'], ['agent', 'kws'], ['kws', 'har'], ['har', 'boilerpark'], ['datafixer', 'trader'], ['trader', 'crm'], ['boilerpark', 'agent']];
      return `<section class="block wrap">${head('II · Works', 'A <em>constellation</em> of builds.', '')}<div class="sky" id="sky"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${links.map(([a, b]) => `<line x1="${pos[a][0]}" y1="${pos[a][1]}" x2="${pos[b][0]}" y2="${pos[b][1]}" stroke="rgba(216,180,106,.28)" stroke-width=".15" vector-effect="non-scaling-stroke" stroke-dasharray="2 2"/>`).join('')}</svg>
      ${P.map((p) => `<button class="star ${p.lead ? 'lead' : ''}" data-open="${p.id}" style="left:${pos[p.id][0]}%;top:${pos[p.id][1]}%"><i style="width:${size[p.id] || 10}px;height:${size[p.id] || 10}px"></i><span>${esc(p.title)}</span><small>${esc(p.kind)}</small></button>`).join('')}<div class="hint">Lines join projects that share skills.</div></div></section>`; } },
  codex: { name: 'Earlier: Codex', blurb: 'Each project is a page from an illuminated manuscript: a painted capital, the story in the text, the numbers written in the margin. Click a page to open it.',
    html: () => `<section class="block wrap">${head('II · Works', 'The <em>codex</em>.', '')}<div class="codex">${P.map((p, i) => `<button class="folio" data-open="${p.id}"><div class="marg">${p.stats.map(([b, s2]) => `<div><b>${esc(b)}</b>${esc(s2)}</div>`).join('')}</div><div class="txt"><div class="sc">${esc(p.kind)} · ${esc(p.date)}</div><h3>${esc(p.title)}</h3><p>${/[A-Za-z]/.test(p.one[0]) ? `<span class="drop">${esc(p.one[0])}</span>${esc(p.one.slice(1))}` : esc(p.one)}${p.sections[0] ? ' ' + esc(p.sections[0][1]) : ''}</p><span class="open">Read the full page</span></div></button>`).join('')}</div></section>` },
  shell: { name: 'Earlier: Terminal', blurb: 'The "tech" side: a working command line. It lists the works; click one, or type open, cat or help.',
    html: () => `<section class="block wrap">${head('II · Works', 'ls <em>~/works</em>', '')}<div class="term"><div class="bar"><i></i><i></i><i></i><span style="margin-left:8px">utkarsh@works: ~</span></div><div class="out" id="tout"></div><form id="tform"><span class="pr">$</span><input id="tin" autocomplete="off" spellcheck="false" aria-label="Command" placeholder="try: open agent"></form></div></section>`,
    after: () => { const out = $('#tout'), inp = $('#tin');
      const ln = (h) => { const d = document.createElement('div'); d.className = 'ln'; d.innerHTML = h; out.appendChild(d); out.scrollTop = out.scrollHeight; return d; };
      const ls = () => { ln(`<span class="dim">total ${P.length}</span>`); P.forEach((p) => { const d = ln(''); d.innerHTML = `<button class="ent" data-open="${p.id}"><span class="n">${p.id}/</span><span>${esc(p.title)}</span><span class="dim">${esc(p.kind)}</span><span class="dim d">${esc(p.date)}</span></button>`; d.querySelector('button').addEventListener('click', () => { ln(`<span class="pr">$</span> open ${p.id}`); openCS(p.id); }); }); };
      const run = (c) => { const [cmd, arg] = c.trim().split(/\s+/); ln(`<span class="pr">$</span> ${esc(c)}`);
        if (!cmd) return; if (cmd === 'ls') return ls(); if (cmd === 'clear') { out.innerHTML = ''; return; }
        if (cmd === 'help') return ln('<span class="dim">ls · open &lt;name&gt; · cat &lt;name&gt; · whoami · clear</span>');
        if (cmd === 'whoami') return ln('Utkarsh Majithia. CS at Purdue, May 2027. I build AI that does real work for real people.');
        const p = byId[arg] || P.find((x) => x.title.toLowerCase().includes((arg || '').toLowerCase()) && arg);
        if ((cmd === 'open' || cmd === 'cat') && p) { if (cmd === 'cat') { ln(esc(p.one)); p.stats.forEach(([b, s2]) => ln(`  <span class="g">${esc(b)}</span>  <span class="dim">${esc(s2)}</span>`)); return; } return openCS(p.id); }
        ln(`<span class="r">${esc(cmd)}: ${arg ? 'no such work: ' + esc(arg) : 'command not found'}</span> <span class="dim">(try help)</span>`); };
      $('#tform').addEventListener('submit', (e) => { e.preventDefault(); run(inp.value); inp.value = ''; });
      ln('<span class="dim">Last login: from the Sistine Chapel</span>'); ln('<span class="pr">$</span> ls ~/works'); ls(); } },
};
const ICO = { snowball: '<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="2"><rect x="26" y="26" width="48" height="48" rx="3"/><rect x="38" y="38" width="24" height="24"/>' + [32, 42, 52, 62, 68].map((v) => `<path d="M${v} 26V16M${v} 74v10M26 ${v}H16M74 ${v}h10"/>`).join('') + '</svg>',
        virtusa: '<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="2">' + [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => `<rect x="${14 + c * 19}" y="${14 + r * 19}" width="15" height="15"/>`).join('')).join('') + '<path d="M56 77l5 5 10-11" stroke-width="3"/></svg>',
        stack: '<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 36L50 14l38 22H12zM16 84h68M20 78h60"/>' + [24, 40, 56, 72].map((x) => `<path d="M${x} 40v38M${x + 4} 40v38"/>`).join('') + '</svg>',
        kpmg: '<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="2"><path d="M50 12l30 12v24c0 20-14 32-30 40-16-8-30-20-30-40V24z"/><rect x="38" y="46" width="24" height="18" rx="2"/><path d="M42 46v-6a8 8 0 0116 0v6"/></svg>',
        jio: '<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="2"><rect x="10" y="30" width="30" height="40" rx="3"/><rect x="60" y="30" width="30" height="40" rx="3"/><path d="M42 50h14M50 43l7 7-7 7"/><path d="M16 40h18M16 48h12M66 40h18M66 48h12"/></svg>' };
const EL = {
  codex: { name: 'A · Codex', blurb: 'Experience as manuscript pages. The place and the dates lead, with a small gold drawing in the margin; the first letter of each story is a small painted initial, tight to its word; the tools used are written in red under the name, the way scribes rubricated key words.',
    html: () => { const yr = (w) => { const [a, b] = w.split(' – '); const y = (w.match(/\d{4}/g) || []); return [/\d{4}/.test(a) ? a : a + ' ' + y[y.length - 1], b || '']; };
      return `<section class="block wrap"><div class="head"><h2 class="sh">Experience</h2></div><div class="codex short exc ex2">${EXPERIENCE.map((e) => { const big = e.w >= 2, t = e.line, [a, b] = yr(e.when);
        return `<div class="folio ${big ? 'lead' : ''}" ${e.link ? `data-open="${e.link}"` : 'style="cursor:default"'}>${big ? `<div class="marg"><b>${esc(a)}</b><span class="to">to ${esc(b)}</span>${e.where ? `<div class="pl">${esc(e.where)}</div>` : ''}<div class="mico">${ICO[e.id] || ''}</div></div>` : ''}<div class="txt">${big ? '' : `<div class="mico sm">${ICO[e.id] || ''}</div>`}<h3>${esc(e.org)}</h3><div class="sc">${esc(e.role)}${big ? '' : ' · ' + esc(e.when)}</div>${e.tags ? `<div class="rub">${e.tags.map(esc).join(' · ')}</div>` : ''}<p><span class="ini">${esc(t[0])}</span>${esc(t.slice(1))}</p>${e.link ? '<span class="open">See the project</span>' : ''}</div></div>`; }).join('')}</div></section>`; } },
  book: { name: 'B · Book', blurb: 'Experience as an actual book. It opens on a title page and turns to the first role on its own when you reach it. Each spread is one role: place, dates and a drawing on the left, the story on the right. Click a page, use the arrows, swipe, or jump by name. It never takes over the scroll.',
    html: () => `<section class="block wrap">${head('III · Experience', 'The <em>record</em>.', '')}<div class="bookw"><div class="book" id="book"><div class="bk-pg-l"><div class="page" id="bkL"></div></div><div class="bk-pg-r"><div class="page" id="bkR"></div></div><div class="leaf" id="leaf"><div class="face front page" id="lfF"></div><div class="face back page" id="lfB"></div></div><button class="hot l" type="button" aria-label="Previous page"></button><button class="hot r" type="button" aria-label="Next page"></button></div>
      <div class="bk-nav"><button type="button" id="bkP" aria-label="Previous">←</button><span class="ix" id="bkI"></span><button type="button" id="bkN" aria-label="Next">→</button></div><div class="bk-tabs" id="bkT">${EXPERIENCE.map((e, i) => `<button type="button" data-i="${i + 1}">${esc(e.org)}</button>`).join('')}</div></div></section>`,
    after: () => {
      const R = (n) => { const r = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]; let o = ''; for (const [v, c] of r) while (n >= v) { o += c; n -= v; } return o; };
      const N = EXPERIENCE.length; const sm = () => innerWidth <= 760;
      const left = (i) => { if (i === 0) return `<div class="pg end"></div>`; const e = EXPERIENCE[i - 1];
        return `<div class="pg"><h3 class="orgn"><span class="ini">${esc(e.org[0])}</span>${esc(e.org.slice(1))}</h3><div class="role">${esc(e.role)}</div><div class="when">${esc(e.when)}</div>${e.where ? `<div class="where">${esc(e.where)}</div>` : ''}<div class="ico">${ICO[e.id] || ''}</div><div class="num">${R(i * 2 - 1).toLowerCase()}</div></div>`; };
      const right = (i) => { if (i === 0) return `<div class="pg title"><div class="t1">MMXXIV · MMXXVI</div><div class="t2">The <em>Record</em></div><div class="t3">of Utkarsh Majithia, kept in five chapters</div></div>`; const e = EXPERIENCE[i - 1], t = e.line;
        return `<div class="pg">${sm() ? `<h3 class="orgn" style="font-size:40px"><span class="ini">${esc(e.org[0])}</span>${esc(e.org.slice(1))}</h3><div class="role">${esc(e.role)}</div><div class="when" style="font-size:22px">${esc(e.when)}</div>` : ''}<div class="chap">Chapter ${R(i)}</div><div class="orn"><i></i></div><p class="story"><span class="ini">${esc(t[0])}</span>${esc(t.slice(1))}</p>${e.tags ? `<div class="rub">${e.tags.map(esc).join(' · ')}</div>` : ''}${e.link ? `<button class="go" type="button" data-open="${e.link}">See the project →</button>` : '<div style="height:44px"></div>'}<div class="num">${R(i * 2).toLowerCase()}</div></div>`; };
      const L = $('#bkL'), Rr = $('#bkR'), leaf = $('#leaf'), F = $('#lfF'), B = $('#lfB'); let cur = 0, busy = false;
      const wire = (el) => el.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', (ev) => { ev.stopPropagation(); openCS(b.dataset.open); }));
      const ui = () => { $('#bkI').textContent = cur ? `${R(cur)} / ${R(N)}` : 'Title'; $('#bkP').disabled = cur === 0; $('#bkN').disabled = cur === N; document.querySelectorAll('#bkT button').forEach((b) => b.setAttribute('aria-current', +b.dataset.i === cur)); };
      const set = (i) => { cur = i; L.innerHTML = left(i); Rr.innerHTML = right(i); wire(Rr); ui(); };
      const turn = (to) => { if (busy || to === cur || to < 0 || to > N) return; busy = true; const fwd = to > cur, red = matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (red) { set(to); busy = false; return; }
        if (fwd) { F.innerHTML = right(cur); B.innerHTML = sm() ? right(to) : left(to); Rr.innerHTML = right(to); wire(Rr); leaf.style.transition = 'none'; leaf.style.transform = 'rotateY(0deg)'; }
        else { F.innerHTML = right(to); B.innerHTML = sm() ? right(cur) : left(cur); L.innerHTML = left(to); leaf.style.transition = 'none'; leaf.style.transform = 'rotateY(-180deg)'; }
        leaf.classList.add('on'); leaf.offsetWidth; leaf.style.transition = 'transform 1s cubic-bezier(.55,.08,.25,1)'; leaf.style.transform = fwd ? 'rotateY(-180deg)' : 'rotateY(0deg)';
        leaf.querySelectorAll('.face').forEach((f) => { f.animate([{ '--sh': 0 }, { '--sh': 1 }, { '--sh': 0 }], { duration: 1000 }); });
        setTimeout(() => { set(to); leaf.classList.remove('on'); busy = false; }, 1020); };
      $('#bkN').addEventListener('click', () => turn(cur + 1)); $('#bkP').addEventListener('click', () => turn(cur - 1));
      document.querySelector('.book .hot.r').addEventListener('click', () => turn(cur + 1)); document.querySelector('.book .hot.l').addEventListener('click', () => turn(cur - 1));
      document.querySelectorAll('#bkT button').forEach((b) => b.addEventListener('click', () => turn(+b.dataset.i)));
      let sx = null; const bk = $('#book'); bk.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true }); bk.addEventListener('touchend', (e) => { if (sx === null) return; const d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 40) turn(cur + (d < 0 ? 1 : -1)); sx = null; });
      addEventListener('keydown', (e) => { const r = bk.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight || $('#cs').classList.contains('on')) return; if (e.key === 'ArrowRight') turn(cur + 1); if (e.key === 'ArrowLeft') turn(cur - 1); });
      set(0); let auto = false; new IntersectionObserver((es) => { if (es[0].isIntersecting && !auto) { auto = true; setTimeout(() => turn(1), 900); } }, { threshold: .55 }).observe(bk);
    } },
  ledger: { name: 'C · Ledger', blurb: 'A clean table a recruiter can scan in five seconds. Each row opens to show what I did.',
    html: () => `<section class="block wrap">${head('III · Experience', '<em>Experience</em>.', '')}<div class="ledger">${EXPERIENCE.map((e, i) => `<div class="lrow ${i === 0 ? 'open' : ''}"><button aria-expanded="${i === 0}"><span class="o">${esc(e.org)}</span><span class="ro">${esc(e.role)}</span><span class="w">${esc(e.when)}</span><span class="pl">+</span></button><div class="bd"><div><ul>${e.pts.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div></div>`).join('')}</div></section>`,
    after: () => document.querySelectorAll('.lrow>button').forEach((b) => b.addEventListener('click', () => { const r = b.parentElement; r.classList.toggle('open'); b.setAttribute('aria-expanded', r.classList.contains('open')); })) },
  tabula: { name: 'D · Inscriptions', blurb: 'Each role carved into a Roman stone tablet, sized by how much it matters (not how long it lasted): the two AI roles get the big stones, club leadership a mid one, the early internships share a row of small ones. Letters chisel in as you reach them.',
    html: () => { const ch = (t) => [...t].map((c, i) => c === ' ' ? ' ' : `<span class="ch" style="--d:${i}">${esc(c)}</span>`).join('');
      return `<section class="block wrap">${head('III · Experience', 'Set in <em>stone</em>.', '')}<div class="tabs wt">${EXPERIENCE.map((e) => `<div class="tabula w${e.w}"><div class="org">${ch(e.org.toUpperCase().replace(/ /g, ' · '))}</div><div class="ro">${esc(e.role.toUpperCase())} · ${esc(e.when.toUpperCase())}</div>${(e.w >= 2 ? e.pts : e.pts.slice(0, 1)).map((x) => `<p>${esc(x)}</p>`).join('')}${e.link ? `<button class="go" data-open="${e.link}">SEE THE PROJECT →</button>` : ''}</div>`).join('')}</div></section>`; },
    after: () => { const io = new IntersectionObserver((es) => es.forEach((x) => x.isIntersecting && x.target.classList.add('in')), { threshold: .35 }); document.querySelectorAll('.tabula').forEach((t) => io.observe(t)); } },
  colonnade: { name: 'E · Colonnade', blurb: 'One marble column per role, its height set by how much the role matters, not how long it lasted. Click a column to read it; the selected one turns gold.',
    html: () => `<section class="block wrap">${head('III · Experience', 'The <em>colonnade</em>.', '')}<div class="colonnade" id="coln"><div class="cols">${[...EXPERIENCE].reverse().map((e) => `<button class="col" data-id="${e.id}" data-h="${150 + e.w * 90}"><div class="capi"></div><div class="shaft"></div><div class="basee"></div><div class="lb"><b>${esc(e.org)}</b><span>${esc(e.when)}</span></div></button>`).join('')}</div><div class="stylo"></div><div class="coldet" id="cdet"></div></div></section>`,
    after: () => { const cols = document.querySelectorAll('.col'), det = $('#cdet'), byE = Object.fromEntries(EXPERIENCE.map((e) => [e.id, e]));
      const sel = (id) => { cols.forEach((c) => c.classList.toggle('sel', c.dataset.id === id)); const e = byE[id]; det.innerHTML = `<h4>${esc(e.org)}</h4><div class="r">${esc(e.role)} · ${esc(e.when)}</div>${e.pts.map((x) => `<p>${esc(x)}</p>`).join('')}${e.link ? `<button class="go" data-open="${e.link}">See the project →</button>` : ''}`; det.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => openCS(b.dataset.open))); };
      cols.forEach((c) => c.addEventListener('click', () => sel(c.dataset.id)));
      const sc = innerWidth < 700 ? .62 : 1; new IntersectionObserver((es) => { if (es[0].isIntersecting) cols.forEach((c) => { c.querySelector('.shaft').style.height = Math.min(420, c.dataset.h) * sc + 'px'; }); }, { threshold: .2 }).observe($('#coln'));
      sel(EXPERIENCE[0].id); } },
  timeline: { name: 'Timeline', blurb: 'Gold fills the line as you scroll; each role has a 2024-2026 track and a More toggle.',
    html: () => { const R = { 2026: 'MMXXVI', 2025: 'MMXXV', 2024: 'MMXXIV' }, lo = 2024, hi = 2027;
      return `<section class="block wrap"><div class="head"><h2 class="sh">Experience</h2></div><div class="tlw"><div class="fill" aria-hidden="true"></div><div class="tl">${EXPERIENCE.map((e) => { const now = /now/i.test(e.when), a = ((e.s - lo) / (hi - lo)) * 100, b = ((Math.min(e.e, hi) - lo) / (hi - lo)) * 100;
        return `<div class="e${now ? ' now' : ''}"><div class="yr">${R[e.y]}</div><h3>${esc(e.org)}</h3><div class="r">${esc(e.role)} · ${esc(e.when)}</div><p class="ln">${esc(e.line)}</p>`
        + `<div class="tlk" aria-hidden="true"><div class="tlb"><i style="left:${a.toFixed(1)}%;width:${(b - a).toFixed(1)}%"></i>${now ? `<b style="left:${b.toFixed(1)}%"></b>` : ''}</div><div class="tly"><span>2024</span><span>2025</span><span>2026</span></div></div>`
        + `<div class="tlm"><button class="tg" type="button" aria-expanded="false">More ↓</button><div class="body"><div><div class="tech">${e.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>${e.where ? `<div class="where">${esc(e.where)}</div>` : ''}</div></div></div></div>`; }).join('')}</div></div></section>`; },
    after: () => { const els = [...document.querySelectorAll('.tl .e')], io = new IntersectionObserver((es) => es.forEach((x) => x.isIntersecting && x.target.classList.add('in')), { threshold: .2 }); els.forEach((e) => io.observe(e));
      document.querySelectorAll('.tl .tlm .tg').forEach((t) => t.addEventListener('click', () => { const m = t.parentElement, on = !m.classList.contains('on'); m.classList.toggle('on', on); t.setAttribute('aria-expanded', on); t.textContent = on ? 'Less ↑' : 'More ↓'; }));
      // gold fills the line down to 55% of the screen; each dot lights when the gold reaches it
      const tlw = document.querySelector('.tlw'), fill = tlw.querySelector('.fill'); let tick = 0;
      const upd = () => { tick = 0; const r = tlw.getBoundingClientRect(), h = Math.max(0, Math.min(r.height, innerHeight * 0.55 - r.top)); fill.style.height = h + 'px'; els.forEach((e) => e.classList.toggle('lit', e.getBoundingClientRect().top - r.top + 14 <= h)); };
      addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(upd); }, { passive: true }); addEventListener('resize', upd); upd(); } },
};
// ---------- case study
const PHOTO = ['plain', 'toned'].find((v) => v === new URLSearchParams(location.search).get('photos')); // preview only: ?photos=plain|toned (allow-listed)
const cs = $('#cs'), panel = $('.panel', cs); let last = null;
function openCS(id) {
  const p = byId[id]; if (!p) return; const i = P.indexOf(p), prev = P[(i + P.length - 1) % P.length], next = P[(i + 1) % P.length];
  panel.innerHTML = `<div class="top"><span class="eyebrow">${p.n} · Case study</span><button class="x" type="button">Close</button></div><div class="cshero">${PHOTO && p.photo ? `<img class="csphoto ${PHOTO}" src="${p.photo}" alt="">` : viz(p.viz)}</div><div class="in"><div class="eyebrow cs-tech" style="color:var(--ink3)">${(p.key || p.stack.slice(0, 4)).map(esc).join(' · ')}</div><h3 id="csT">${esc(p.title)}</h3><p class="one">${esc(p.one)}</p>${statsHTML(p)}<div class="tags" style="margin-bottom:22px">${p.stack.map((s) => `<span class="pill">${esc(s)}</span>`).join('')}</div>${p.sections.map(([h, t]) => `<div class="sec"><h5>${esc(h)}</h5><p>${esc(t)}</p></div>`).join('')}<div class="sec"><h5>Built with</h5><p class="bw">${p.stack.map(esc).join(' · ')}</p></div><div class="nav"><button data-go="${prev.id}">← ${esc(prev.title)}</button><button data-go="${next.id}">${esc(next.title)} →</button></div></div>`;
  panel.querySelectorAll('canvas[data-viz]').forEach((c) => mountViz(c, c.dataset.viz));
  panel.querySelector('.x').addEventListener('click', closeCS); panel.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => openCS(b.dataset.go)));
  last = last || document.activeElement; cs.classList.add('on'); cs.inert = false; document.documentElement.classList.add('cs-open'); cs.setAttribute('aria-hidden', 'false'); panel.scrollTop = 0; panel.querySelector('.x').focus();
  history.replaceState(null, '', '#' + id);
}
cs.inert = true;
function closeCS() { cs.classList.remove('on'); cs.inert = true; document.documentElement.classList.remove('cs-open'); cs.setAttribute('aria-hidden', 'true'); last?.focus?.(); last = null; history.replaceState(null, '', location.pathname + location.search); }
$('.scrim', cs).addEventListener('click', closeCS); addEventListener('keydown', (e) => { if (e.key === 'Escape' && cs.classList.contains('on')) closeCS(); });
// ---------- render the chosen layouts: projects (Observatory II), then experience (Codex)
// Experience = Timeline (picked 12/25). ?exp=<layout> still previews the others.
const EXPQ = new URLSearchParams(location.search).get('exp'); const EXP0 = EXPQ && Object.hasOwn(EL, EXPQ) ? EXPQ : 'timeline';
for (const [id, L] of [['#P', PL.obs2], ['#E', EL[EXP0]]]) { const root = $(id); root.innerHTML = L.html(); mountAll(root); L.after?.(); }
if (byId[location.hash.slice(1)]) openCS(location.hash.slice(1));

// ---------- top nav: appears once the hero is passed, marks the current section
{ const nav = $('#topnav'), links = [...nav.querySelectorAll('a')], secs = links.map((a) => document.getElementById(a.dataset.s));
  let tick = 0; const upd = () => { tick = 0; const P0 = secs[0].getBoundingClientRect().top; const past = P0 < innerHeight * 0.35;
    nav.classList.toggle('on', past); document.documentElement.classList.toggle('past', past);
    let cur = -1; secs.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * 0.4) cur = i; }); links.forEach((a, i) => a.classList.toggle('cur', i === cur)); };
  addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(upd); }, { passive: true }); addEventListener('resize', upd); upd(); }


// ---------- experience timeline: a dot and the year beside each page, red for what's still going
{ const cx = document.querySelector('.codex.ex2');
  if (cx) { const wrap = document.createElement('div'); wrap.className = 'xtl'; cx.parentNode.insertBefore(wrap, cx); const rail = document.createElement('div'); rail.className = 'xrail'; rail.setAttribute('aria-hidden', 'true'); wrap.append(rail, cx);
    const folios = [...cx.querySelectorAll('.folio')];
    const place = () => { const w0 = wrap.getBoundingClientRect().top; let lastTop = -999, lastY = null, html = '<i class="ln"></i>';
      folios.forEach((f, i) => { const e = EXPERIENCE[i]; if (!e) return; const top = f.getBoundingClientRect().top - w0; const same = Math.abs(top - lastTop) < 4; lastTop = top;
        const now = /now/i.test(e.when), y = e.y; html += `<div class="xm${now ? ' now' : ''}" style="top:${(top + (same ? 120 : 64)).toFixed(0)}px"><b>${y !== lastY ? y : ''}</b>${now && !same ? '<small>now</small>' : ''}<span></span></div>`; lastY = y; });
      rail.innerHTML = html; };
    place(); addEventListener('resize', place); document.fonts?.ready.then(place); setTimeout(place, 1200); } }
