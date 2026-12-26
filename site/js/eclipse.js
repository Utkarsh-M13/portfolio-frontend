// Day / Night switch. A small glass pill: the moon slides across the sun inside the knob (crescent -> corona ring ->
// diamond flash -> sun), and daylight spreads over the page from the knob. Design after "Eclipse" by Apoorv Darshan
// (https://github.com/apoorvdarshan/eclipse-toggle, MIT); this is a lightweight DOM/SVG rewrite, not its WebGL code.
// The switch is born from the hero: when the hero hands off to the projects, its spark flies up and forms the button.
const KEY = 'um-theme';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const bump = (x, c, w) => Math.exp(-((x - c) * (x - c)) / (2 * w * w));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

const btn = document.createElement('button');
btn.id = 'ecl'; btn.type = 'button'; btn.setAttribute('role', 'switch'); btn.setAttribute('aria-label', 'Day mode');
const RAYS = Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a);
  return `<line x1="${(c * 7.4).toFixed(2)}" y1="${(s * 7.4).toFixed(2)}" x2="${(c * 9.6).toFixed(2)}" y2="${(s * 9.6).toFixed(2)}"/>`; }).join('');
btn.innerHTML = `<span class="ecl-track" aria-hidden="true">
  <svg class="ecl-ico ecl-sun" viewBox="-12 -12 24 24"><circle r="3.6"/><g>${RAYS.replace(/7\.4/g, '6').replace(/9\.6/g, '8.4')}</g></svg>
  <svg class="ecl-ico ecl-moon" viewBox="-12 -12 24 24"><path d="M3.2 5.4A6.2 6.2 0 1 1 3.2 -5.4A5 5 0 1 0 3.2 5.4Z"/></svg>
</span>
<span class="ecl-knob" aria-hidden="true"><svg viewBox="-12 -12 24 24">
  <defs><radialGradient id="eclGlow"><stop offset="0" stop-color="#fff1d6" stop-opacity=".95"/><stop offset=".45" stop-color="#ffd9a0" stop-opacity=".45"/><stop offset="1" stop-color="#ffc878" stop-opacity="0"/></radialGradient><mask id="eclMask" maskUnits="userSpaceOnUse" x="-12" y="-12" width="24" height="24"><rect x="-12" y="-12" width="24" height="24" fill="#fff"/><circle id="eclCut" r="5.15" fill="#000"/></mask></defs>
  <circle class="ecl-halo" id="eclHalo" r="7.2"/>
  <g class="ecl-rays" id="eclRays">${RAYS}</g>
  <circle class="ecl-cor" id="eclCor" r="5.25"/>
  <circle id="eclDisc" r="5" mask="url(#eclMask)"/>
  <circle class="ecl-dia" id="eclDia" r="1.15"/>
</svg></span>`;
document.body.appendChild(btn);
const $ = (id) => btn.querySelector('#' + id);
const cut = $('eclCut'), disc = $('eclDisc'), cor = $('eclCor'), dia = $('eclDia'), rays = $('eclRays'), halo = $('eclHalo');

// p: 0 = night (knob right, crescent moon), 1 = day (knob left, sun)
let day = false; try { day = localStorage.getItem(KEY) === 'day'; } catch (e) { /* no storage */ }
let p = day ? 1 : 0, raf = 0;
root.classList.toggle('day', day);
const MOON = [243, 230, 196], INK = [43, 36, 27];
function draw() {
  btn.style.setProperty('--p', p.toFixed(4));
  btn.style.setProperty('--k', ease(p).toFixed(4));
  // the dark moon travels up-right -> centre -> down-left across the disc
  const t = p < 0.5 ? 1 - ss(0, 0.5, p) : -ss(0.5, 1, p) * 3.4;
  cut.setAttribute('cx', (3.1 * t).toFixed(3)); cut.setAttribute('cy', (-2.5 * t).toFixed(3));
  disc.setAttribute('fill', `rgb(${mix(MOON, INK, ss(0.52, 0.8, p)).join(',')})`);
  const total = bump(p, 0.5, 0.075);
  cor.style.opacity = (0.95 * total).toFixed(3);
  const flash = bump(p, 0.585, 0.035) + (p < 0.5 ? 0.6 * bump(p, 0.43, 0.03) : 0);
  dia.setAttribute('cx', (p > 0.5 ? -3.9 : 3.9).toFixed(2)); dia.setAttribute('cy', (p > 0.5 ? 3.2 : -3.2).toFixed(2));
  dia.style.opacity = clamp(flash).toFixed(3);
  halo.style.opacity = (0.55 * total + 0.4 * clamp(flash)).toFixed(3);
  const r = ss(0.72, 1, p);
  rays.style.opacity = r.toFixed(3); rays.style.transform = `scale(${(0.6 + 0.4 * r).toFixed(3)}) rotate(${(-40 * (1 - r)).toFixed(1)}deg)`;
  btn.setAttribute('aria-checked', String(p > 0.5));
}
draw();

// daylight spreads from the knob (dusk closes back into it): a circular view transition centred on the knob
function setTheme(next) {
  const apply = () => { root.classList.toggle('day', next); try { localStorage.setItem(KEY, next ? 'day' : 'night'); } catch (e) { /* ignore */ } };
  if (reduced || !document.startViewTransition) { apply(); return; }
  const k = btn.querySelector('.ecl-knob').getBoundingClientRect(), x = k.left + k.width / 2, y = k.top + k.height / 2;
  const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.classList.add(next ? 'vt-dawn' : 'vt-dusk');
  const vt = document.startViewTransition(apply);
  vt.ready.then(() => {
    // a soft-edged disc of light (mask: solid to 70% of its radius, fading to 100%) grows from / shrinks into the knob
    const D = (2 * R) / 0.7 + 8;
    const small = { maskSize: '0px 0px', maskPosition: `${x}px ${y}px` }, big = { maskSize: `${D}px ${D}px`, maskPosition: `${x - D / 2}px ${y - D / 2}px` };
    const o = { duration: 1250, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'both' };
    if (next) root.animate([small, big], { ...o, pseudoElement: '::view-transition-new(root)' });
    else root.animate([big, small], { ...o, pseudoElement: '::view-transition-old(root)' });
  }).catch(() => {});
  vt.finished.finally(() => root.classList.remove('vt-dawn', 'vt-dusk'));
}

function go(target) {
  if (target === day) return;
  day = target; cancelAnimationFrame(raf);
  const from = p, to = day ? 1 : 0, dur = reduced ? 1 : 1300, t0 = performance.now();
  let committed = false;
  const step = (now) => {
    const u = clamp((now - t0) / dur);
    p = from + (to - from) * u; draw();
    // the light breaks out at the diamond flash
    if (!committed && (day ? p >= 0.56 : p <= 0.52)) { committed = true; setTheme(day); }
    if (u < 1) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}
btn.addEventListener('click', () => go(!day));
btn.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { e.preventDefault(); go(true); } if (e.key === 'ArrowRight') { e.preventDefault(); go(false); } });

// ---- birth: the hero's spark flies up to the top bar and becomes the switch
let formed = false;
function form(flash) {
  if (formed) return; formed = true;
  root.classList.add('ecl-on'); if (flash) { btn.classList.add('ecl-born'); setTimeout(() => btn.classList.remove('ecl-born'), 1400); }
}
let flying = false;
function fly(x, y) {
  if (formed || flying) return; flying = true;
  if (reduced) { form(false); return; }
  const b = btn.getBoundingClientRect(), tx = b.left + b.width / 2, ty = b.top + b.height / 2;
  const s = document.createElement('i'); s.className = 'ecl-spark'; document.body.appendChild(s);
  const cx = x + (tx - x) * 0.25, cy = Math.min(y, ty) - Math.min(140, innerHeight * 0.18);   // a gentle arc up
  const pts = 28, kf = [];
  for (let i = 0; i <= pts; i++) { const u = i / pts, e = ease(u), a = 1 - e;
    const px = a * a * x + 2 * a * e * cx + e * e * tx, py = a * a * y + 2 * a * e * cy + e * e * ty;
    kf.push({ transform: `translate(${px.toFixed(1)}px,${py.toFixed(1)}px) scale(${(1.1 - 0.5 * u).toFixed(2)})`, opacity: u < 0.08 ? u / 0.08 : 1 }); }
  const an = s.animate(kf, { duration: 1100, easing: 'linear', fill: 'forwards' });
  an.finished.then(() => { form(true); s.animate([{ opacity: 1, transform: kf[pts].transform }, { opacity: 0, transform: kf[pts].transform.replace(/scale\([^)]*\)/, 'scale(2.4)') }], { duration: 420, easing: 'ease-out', fill: 'forwards' }).finished.then(() => s.remove()); });
}
addEventListener('spark:fly', (e) => fly(e.detail.x, e.detail.y));
// 'here' = the projects have started to rise over the hero: the switch takes the top-right corner from "Skip to work"
const P = document.getElementById('P'); let tk = 0;
const here = () => { tk = 0; const on = !!P && P.getBoundingClientRect().top < innerHeight * 0.95; if (on !== root.classList.contains('ecl-here')) root.classList.toggle('ecl-here', on); };
addEventListener('scroll', () => { if (!tk) tk = requestAnimationFrame(here); }, { passive: true }); addEventListener('resize', here); here();
// landed past the hero without the hand-off (a nav link, a reload mid-page, no WebGL): just appear
new MutationObserver(() => { if (root.classList.contains('past') && !formed && !flying) setTimeout(() => { if (!flying) form(false); }, 900); }).observe(root, { attributes: true, attributeFilter: ['class'] });
if (root.classList.contains('past')) setTimeout(() => { if (!flying) form(false); }, 900);
