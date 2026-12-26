// 404: a fallen statue drawn in dots on the night dot field. A gold dotted "road" runs from the statue's hand to the way home.
import * as THREE from 'three';

const STATUES = {
  hand: {
    src: 'assets/fallen_hand.png',
    tip: [0, 0],            // filled in from the asset's meta (fingertip, image fraction)
    eyebrow: '404 · Page not found',
    h1: 'All roads lead home.',
    p: 'This one didn\u2019t. The page you wanted has fallen, or was never built.',
    btn: 'Take the road home',
    credit: 'Hand of the Colossus of Constantine, c. 312 AD, Capitoline Museums, Rome. Photo: Daderot, CC0.',
    side: 'left', dustBand: [0.9, 1.0], tone: 0,
  },
  marcus: {
    src: 'assets/fallen_marcus.png',
    tip: [0, 0],
    eyebrow: '404 · Page not found',
    h1: 'Wrong road.',
    p: 'Turn around. Every road from here leads home.',
    btn: 'Ride home',
    credit: 'Equestrian statue of Marcus Aurelius, c. 175 AD, Capitoline Museums, Rome. Photo: Daderot, CC0.',
    side: 'right', dustBand: [0.93, 1.0], tone: 1,
  },
};

const qs = new URLSearchParams(location.search);
// a random statue on each visit; ?statue=hand|marcus pins one
const key = Object.hasOwn(STATUES, qs.get('statue') || '') ? qs.get('statue') : (Math.random() < 0.5 ? 'hand' : 'marcus');
// easter egg: "Something you haven't seen yet" on the About page lands here with ?from=next
const S = qs.get('from') === 'next' ? { ...STATUES[key], eyebrow: '404 · Not yet', h1: 'You wandered a bit far from home.', p: 'Some things aren\u2019t ready to be seen yet. Good thing all roads lead back home.', btn: 'Take the road home' } : STATUES[key];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s);

$('.f-eyebrow').textContent = S.eyebrow; $('.f-h1').textContent = S.h1; $('.f-p').textContent = S.p;
$('.f-btn span').textContent = S.btn; $('.f-credit').textContent = S.credit;
document.body.classList.add('st-' + key);
document.querySelectorAll('[data-statue]').forEach((a) => a.classList.toggle('on', a.dataset.statue === key));

const cv = $('#fallen'), road = $('#road');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, alpha: true, powerPreference: 'high-performance' }); }
catch (e) { document.body.classList.add('no-gl', 'in'); }

const img = new Image(); img.src = S.src;
const meta = fetch(S.src.replace('.png', '.json')).then((r) => r.json()).catch(() => ({}));

let pts, mat, W = 0, H = 0, dpr = 1, tip = [0, 0], t0 = 0, mouse = [-9999, -9999], hot = 0, hotT = 0;
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera();

const VS = `
attribute vec2 aStart; attribute float aSize, aLum, aRnd, aDust, aGild;
uniform float uT, uTime, uDpr; uniform vec2 uMouse, uRes;
varying float vLum, vA, vHot, vGild;
float ease(float x){ x = clamp(x,0.,1.); return 1. - pow(1. - x, 3.); }
void main(){
  float k = ease((uT - aRnd * 0.9) / 1.1);
  vec2 p = mix(aStart, position.xy, k);
  float a = 1.0;
  if (aDust > 0.5) {
    float c = fract(uTime * (0.05 + aRnd * 0.05) + aRnd * 13.0);
    p += vec2(sin(aRnd * 50.0 + uTime) * 6.0 * c, c * c * (90.0 + aRnd * 160.0));
    a = (1.0 - c) * smoothstep(0.0, 0.06, c) * step(1.6, uT) * 1.15;
  }
  vec2 d = p - uMouse; float r2 = dot(d, d);
  float near = exp(-r2 / 5200.0);
  p += normalize(d + 0.001) * near * 9.0 * k;
  vHot = near;
  float tw = 0.86 + 0.14 * sin(uTime * 1.7 + aRnd * 61.0);
  vGild = aGild * (0.8 + 0.2 * sin(uTime * 2.3 + aRnd * 90.0));
  vLum = aLum * tw; vA = a * (0.25 + 0.75 * k);
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
  gl_PointSize = aSize * uDpr * (1.0 + near * 0.7);
}`;
const FS = `
uniform float uTone;
varying float vLum, vA, vHot, vGild;
void main(){
  vec2 q = gl_PointCoord - 0.5; float r = length(q);
  float m = smoothstep(0.5, 0.18, r);
  vec3 marble = vec3(0.957, 0.937, 0.902), gold = vec3(0.847, 0.706, 0.416), warm = vec3(1.0, 0.86, 0.6);
  vec3 col = mix(gold * 0.9, marble, smoothstep(0.15, 0.85, vLum));
  vec3 bronze = mix(vec3(0.62, 0.47, 0.27), vec3(0.95, 0.88, 0.74), smoothstep(0.1, 0.95, vLum));
  col = mix(col, bronze, uTone);
  col = mix(col, vec3(1.0, 0.82, 0.45), vGild * 0.85);
  col = mix(col, warm, vHot * 0.8);
  float a = m * vA * (0.18 + 0.82 * max(vLum, vGild)) + vHot * m * 0.35;
  gl_FragColor = vec4(col, a);
}`;

function layout() {
  const mob = innerWidth <= 760;
  if (mob) return { x0: W * 0.05, x1: W * 0.95, y0: H * 0.1, y1: H * 0.52, ax: 0.5 };
  if (S.side === 'right') return { x0: W * 0.44, x1: W * 0.97, y0: H * 0.1, y1: H * 0.9, ax: 0.55 };
  return { x0: W * 0.06, x1: W * 0.54, y0: H * 0.15, y1: H * 0.91, ax: 0.5 };
}

async function build() {
  const m = await meta; S.tip = m.tip || [0.5, 0]; if (m.tip) S.tip = [m.tip[0], m.tip[1]];
  W = innerWidth; H = innerHeight; dpr = Math.min(2, devicePixelRatio || 1);
  const box = layout();
  const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
  const s = Math.min(bw / img.naturalWidth, bh / img.naturalHeight);
  const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
  const ox = box.x0 + (bw - dw) * box.ax, oy = box.y1 - dh;
  tip = [ox + S.tip[0] * dw, oy + S.tip[1] * dh];
  // sample on a grid
  const g = W <= 760 ? 3.6 : Math.max(3.8, Math.min(5.2, dh / 190));
  const cw = Math.ceil(dw / g), ch = Math.ceil(dh / g);
  const oc = document.createElement('canvas'); oc.width = cw; oc.height = ch;
  const ox2 = oc.getContext('2d', { willReadFrequently: true }); ox2.drawImage(img, 0, 0, cw, ch);
  const d = ox2.getImageData(0, 0, cw, ch).data;
  const P = [], ST = [], SZ = [], LU = [], RN = [], DU = [], GI = [];
  const dustY0 = S.dustBand[0] * ch;
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
    const o = (j * cw + i) * 4, al = d[o + 3] / 255; if (al < 0.35) continue;
    const gild = d[o + 1] / 255; let lum = d[o] / 255; if (S.tone) lum = Math.min(1, Math.max(Math.pow(lum, 0.66) * 1.12, gild));
    const edge = (ch - j) / ch; if (edge < 0.035 && Math.random() < (0.035 - edge) / 0.035 * 0.7) continue; // crumbling break
    const x = ox + (i + 0.5) * g + (Math.random() - 0.5) * g * 0.25, y = oy + (j + 0.5) * g + (Math.random() - 0.5) * g * 0.25;
    const rnd = Math.random();
    const push = (dust) => {
      P.push(x, y, 0); RN.push(rnd); LU.push(lum); DU.push(dust); GI.push(gild);
      SZ.push(g * (0.5 + 0.6 * Math.sqrt(lum)) * al * (dust ? 0.85 : 1));
      const a = Math.random() * 6.283, rr = Math.max(W, H) * (0.25 + Math.random() * 0.6);
      ST.push(reduced ? x : W / 2 + Math.cos(a) * rr, reduced ? y : H / 2 + Math.sin(a) * rr);
    };
    push(0);
    // the break: cells near the broken edge shed dust
    if (j > dustY0) { const below = j + 1 < ch ? d[o + cw * 4 + 3] / 255 : 0; if (below < 0.35 || Math.random() < 0.22) push(1); }
  }
  if (pts) { scene.remove(pts); pts.geometry.dispose(); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  geo.setAttribute('aStart', new THREE.BufferAttribute(new Float32Array(ST), 2));
  geo.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(SZ), 1));
  geo.setAttribute('aLum', new THREE.BufferAttribute(new Float32Array(LU), 1));
  geo.setAttribute('aRnd', new THREE.BufferAttribute(new Float32Array(RN), 1));
  geo.setAttribute('aDust', new THREE.BufferAttribute(new Float32Array(DU), 1));
  geo.setAttribute('aGild', new THREE.BufferAttribute(new Float32Array(GI), 1));
  mat = mat || new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthTest: false, blending: THREE.NormalBlending,
    uniforms: { uT: { value: reduced ? 9 : 0 }, uTime: { value: 0 }, uDpr: { value: dpr }, uMouse: { value: new THREE.Vector2(-9999, -9999) }, uRes: { value: new THREE.Vector2(1, 1) }, uTone: { value: S.tone } } });
  mat.uniforms.uDpr.value = dpr; mat.uniforms.uRes.value.set(W, H);
  pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
  road.width = W * dpr; road.height = H * dpr;
  window.__fallen = { dots: P.length / 3, tip };
}

// the road: dots flowing from the statue's hand to the button
function drawRoad(t) {
  const c = road.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  const b = $('.f-btn').getBoundingClientRect(); if (!b.width) return;
  const mob = W <= 760, st = tip;
  let end, c1, c2;
  if (mob) { end = [b.right + 12, b.top + b.height / 2]; c1 = S.side === 'right' ? [st[0] - W * 0.1, st[1] + H * 0.02] : [st[0] + W * 0.34, st[1] - H * 0.03]; c2 = [W + 26, end[1] - H * 0.18]; }
  else if (S.side === 'right') { end = [b.right + 14, b.top + b.height / 2]; c1 = [st[0] - W * 0.08, st[1] + H * 0.02]; c2 = [end[0] + W * 0.08, end[1]]; }
  else { end = [b.left - 14, b.top + b.height / 2]; c1 = [st[0] + W * 0.02, st[1] - H * 0.1]; c2 = [end[0] - W * 0.16, end[1]]; }
  const show = reduced ? 1 : Math.min(1, Math.max(0, (t - 1.9) / 1.1));
  if (show <= 0) return;
  const n = 90, flow = reduced ? 0 : t * 0.08;
  for (let i = 0; i < n; i++) {
    const u = (i / n + flow) % 1; if (u > show) continue;
    const v = 1 - u, k0 = v * v * v, k1 = 3 * v * v * u, k2 = 3 * v * u * u, k3 = u * u * u;
    const x = k0 * st[0] + k1 * c1[0] + k2 * c2[0] + k3 * end[0], y = k0 * st[1] + k1 * c1[1] + k2 * c2[1] + k3 * end[1];
    const a = Math.sin(Math.PI * Math.min(1, u * 1.15)) * (0.35 + 0.65 * hot) * 0.9 + 0.1;
    c.fillStyle = `rgba(232,196,120,${a})`; c.beginPath(); c.arc(x, y, 1.1 + 0.9 * hot, 0, 6.283); c.fill();
  }
}

let raf = 0;
function frame(now) {
  if (!t0) t0 = now; const t = (now - t0) / 1000;
  hot += ((hotT) - hot) * 0.12;
  mat.uniforms.uT.value = reduced ? 9 : t; mat.uniforms.uTime.value = reduced ? 0 : t;
  mat.uniforms.uMouse.value.set(mouse[0], mouse[1]);
  renderer.render(scene, cam); drawRoad(reduced ? 9 : t);
  document.body.classList.toggle('in', t > 1.3 || reduced);
  raf = (reduced && t > 0.5) ? 0 : requestAnimationFrame(frame);
}
window.__fallenStep = (t) => { t0 = performance.now() - t * 1000; };

if (renderer) img.decode().then(build).then(() => { raf = requestAnimationFrame(frame); }).catch((e) => { console.error(e); document.body.classList.add('no-gl', 'in'); });
addEventListener('resize', () => { if (renderer && img.complete) build(); });
addEventListener('pointermove', (e) => { mouse = [e.clientX, e.clientY]; }, { passive: true });
document.addEventListener('mouseleave', () => { mouse = [-9999, -9999]; });
const btn = $('.f-btn');
btn.addEventListener('pointerenter', () => { hotT = 1; }); btn.addEventListener('pointerleave', () => { hotT = 0; });
btn.addEventListener('focus', () => { hotT = 1; }); btn.addEventListener('blur', () => { hotT = 0; });
