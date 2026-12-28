import * as THREE from 'three';
import { EffectComposer, RenderPass, ShaderPass, UnrealBloomPass, OutputPass } from 'three';
import { figVert, figFrag, wallVert, wallFrag, sparkVert, sparkFrag, partVert, partFrag, finalShader } from './shaders.js';

// the page's inline guard gave up waiting for this script and showed the still: leave it be
if (!window.__heroGaveUp) {
  window.__heroUp = true;
  const $ = (s) => document.querySelector(s);
  const canvas = $('#gl');
  const hero = $('#hero');
  const stage = $('.stage');
  const intro = $('#intro');
  const cue = $('#cue');
  const railFill = $('#railFill');
  const loader = $('#loader');
  const loaderPct = $('#loaderPct');
  const loaderLine = $('#loaderLine');

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = Math.min(innerWidth, screen.width || innerWidth) <= 700;
  const tier = small ? 'm' : 'd';
  const Q = small
    ? { dpr: 1.5, segA: [150, 70], segG: [210, 100], steps: 5, taps: 4, parts: 170, msaa: 0, bloomRes: 0.35 }
    : { dpr: 1.6, segA: [280, 128], segG: [400, 186], steps: 9, taps: 6, parts: 440, msaa: 0, bloomRes: 0.5 };

  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  let li = 0;
  document.querySelectorAll('[data-split]').forEach((el) => {
    const txt = el.textContent;
    el.textContent = '';
    for (const ch of txt) {
      const s = document.createElement('span');
      s.className = 'ch';
      s.style.setProperty('--i', li++);
      s.textContent = ch;
      s.setAttribute('aria-hidden', 'true');
      el.appendChild(s);
    }
  });

  let lastLoad = performance.now(), lastPct = -1;
  const setLoad = (f) => {
    const pct = Math.round(clamp(f) * 100);
    if (pct !== lastPct) { lastPct = pct; lastLoad = performance.now(); }
    loaderPct.textContent = pct;
    loaderLine.style.transform = `scaleX(${clamp(f)})`;
  };

  // real frames of the opening, framed like the live view: the painting before the touch, the dot figures after it
  const showStill = (which) => {
    const pst = document.querySelector('.poster'); if (!pst) return;
    const src = `assets/poster_${which}_${innerWidth < innerHeight ? 'm' : 'd'}.webp`;
    if (!pst.src.endsWith(src)) pst.src = src;
  };
  let fellBack = false;
  const dl = new AbortController();   // a fallback stops the downloads, so a visitor on a slow link isn't billed for files nobody will see
  const fallback = (err, why) => {
    if (fellBack) return; fellBack = true;
    dl.abort();
    if (err) console.warn('[hero] falling back to poster:', err);
    document.documentElement.dataset.heroFail = why || 'error';
    showStill('open');
    document.documentElement.classList.add('no-webgl');
    loader.classList.add('done');
    intro.classList.add('in', 'hint'); document.documentElement.classList.add('mark-short');
    cue.classList.add('out');
  };

  async function loadAssets() {
    const meta = await (await fetch('assets/meta.json', { signal: dl.signal })).json();
    const names = ['wall', 'adam', 'adam_geo', 'god', 'god_geo'];
    // AVIF 4:4:4: lossy WebP showed 8 px blocks under the moving light
    const files = names.map((n) => n + `_${tier}.` + (n === 'wall' ? 'avif' : 'webp'));
    const PNGS = ['adam_dot_cloud.png', 'god_dot.png', 'god_neb.png'];
    const total = [...files, ...PNGS].reduce((s, f) => s + (meta.bytes?.[f] || 150000), 0);
    let got = 0;
    const blobs = await Promise.all(files.map(async (f) => {
      const res = await fetch('assets/' + f, { signal: dl.signal });
      if (!res.ok) throw new Error('missing ' + f);
      if (!res.body || !res.body.getReader) { const b = await res.blob(); got += b.size; setLoad(got / total); return b; }
      const reader = res.body.getReader();
      const chunks = [];
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value); got += value.length; setLoad(got / total);
      }
      return new Blob(chunks, { type: f.endsWith('.avif') ? 'image/avif' : 'image/webp' });
    }));
    const imgs = await Promise.all(blobs.map(async (b, i) => {
      const img = new Image();
      img.src = URL.createObjectURL(b);
      try { await img.decode(); } catch (e) {
        if (!files[i].endsWith('.avif')) throw e;
        img.src = 'assets/' + files[i].replace('.avif', '.webp'); await img.decode();
      }
      return img;
    }));
    const [wall, adam, adamGeo, god, godGeo] = imgs;
    const ld = (f) => new Promise((ok) => { const im = new Image(); im.onload = () => { got += meta.bytes?.[f] || 150000; setLoad(got / total); ok(im); }; im.onerror = () => ok(null); im.src = 'assets/' + f; });
    const [adamDot, godDot, godNeb] = await Promise.all(PNGS.map(ld));
    return { meta, wall, adam, adamGeo, god, godGeo, adamDot, godDot, godNeb };
  }

  async function start() {
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
    } catch (e) { fallback(e, 'no-webgl'); return; }
    if (!renderer.capabilities.isWebGL2) { fallback('WebGL2 unavailable', 'no-webgl'); return; }

    // a stalled download must not leave the loading screen up forever: no progress for 10 s, or 25 s in all, shows the still painting
    // only time with the tab on screen counts: phones pause a background tab's downloads
    let shown = 0, tick0 = performance.now();
    const onVis = () => { if (!document.hidden) lastLoad = tick0 = performance.now(); };
    document.addEventListener('visibilitychange', onVis);
    const watch = setInterval(() => {
      const n = performance.now();
      if (document.hidden) { lastLoad = tick0 = n; return; }
      shown += n - tick0; tick0 = n;
      if (n - lastLoad > 10000 || shown > 25000) { clearInterval(watch); fallback('loading stalled', 'slow-load'); }
    }, 1000);
    let A;
    try { A = await loadAssets(); } catch (e) { clearInterval(watch); if (!fellBack) fallback(e, 'load-error'); return; }
    clearInterval(watch); document.removeEventListener('visibilitychange', onVis);
    if (fellBack) { renderer.dispose(); return; }
    setLoad(1);
    // phones can take the 3D context away (app switch, low memory): show the still painting until it comes back
    let glLost = false;
    const lostStill = () => { showStill(st.ps < T_TOUCH + 0.1 ? 'open' : 'dots'); document.documentElement.classList.toggle('gl-late', st.exS > 0.5 || exitP() > 0); };
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); glLost = true; lostStill(); document.documentElement.classList.add('gl-lost'); dispatchEvent(new Event('hero:gl-lost')); });
    canvas.addEventListener('webglcontextrestored', () => { glLost = false; document.documentElement.classList.remove('gl-lost'); needsStatic = true; });

    let curDpr = Math.min(devicePixelRatio || 1, Q.dpr);
    renderer.setPixelRatio(curDpr);
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const tex = (img, { srgb = true, premult = false, wrap = THREE.ClampToEdgeWrapping } = {}) => {
      const t = new THREE.Texture(img);
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.premultiplyAlpha = premult;
      t.wrapS = t.wrapT = wrap;
      t.anisotropy = Math.min(8, maxAniso);
      t.needsUpdate = true;
      return t;
    };

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);

    // 1 unit = 1000 fresco px, origin at the fingertips
    const M = A.meta;
    const C = [(M.adam.tip[0] + M.god.tip[0]) / 2, (M.adam.tip[1] + M.god.tip[1]) / 2];
    const WALL_Z = -0.2;
    const DEPTH = 1.0;

    const shared = {
      uKeyDir: { value: new THREE.Vector3(-0.5, 0.55, 0.7).normalize() },
      uShadowDir: { value: new THREE.Vector3(-0.38, 0.48, 0.79).normalize() },
      uSpark: { value: new THREE.Vector3(0, 0, 0.012) },
      uSparkI: { value: 0 },
      uSweepR: { value: 0 },
      uSweepI: { value: 0 },
      uDark: { value: 0 },
      uCursor: { value: new THREE.Vector3(0, 0, -0.2) },
      uCursorI: { value: 0 },
      uHourTint: { value: new THREE.Vector3(1, 1, 1) },
      uHourGlow: { value: new THREE.Vector3(0, 0, 0) },
      uHourUV: { value: new THREE.Vector2(0.5, 1) },
      uCandle: { value: 0 },
      uHourFig: { value: new THREE.Vector3(1, 1, 1) },
    };
    // lit by the visitor's local hour (?hour=18.5 to preview)
    const HOURK = [ // [hour, light rgb, glow rgba, light x%, light y%, candle]
      [0, [52, 48, 62], [0, 0, 0, 0], 50, 100, 1], [5, [60, 57, 72], [0, 0, 0, 0], 50, 100, 0.85], [7, [196, 204, 222], [180, 200, 255, 0.14], 12, 40, 0],
      [10, [238, 237, 230], [255, 250, 235, 0.14], 30, 10, 0], [13, [255, 255, 255], [255, 252, 240, 0.12], 50, 0, 0], [16, [248, 236, 212], [255, 225, 170, 0.2], 72, 18, 0],
      [18.5, [240, 186, 124], [255, 165, 70, 0.4], 94, 56, 0], [20, [118, 104, 132], [255, 120, 60, 0.12], 96, 80, 0.35], [22, [58, 54, 70], [0, 0, 0, 0], 50, 100, 1], [24, [52, 48, 62], [0, 0, 0, 0], 50, 100, 1]];
    const HOURN = [[5, 'night, by candle'], [8, 'early morning'], [11, 'morning'], [15, 'midday'], [17.5, 'afternoon'], [19.5, 'golden hour'], [21.5, 'dusk'], [24.1, 'night, by candle']];
    const s2l = (v) => Math.pow(v / 255, 2.2);
    const setHour = (hr) => {
      hr = ((hr % 24) + 24) % 24; let i = 0; while (HOURK[i + 1][0] < hr) i++;
      const a = HOURK[i], b = HOURK[i + 1], f = (hr - a[0]) / (b[0] - a[0]), mx = (u, v) => u + (v - u) * f;
      const lc = a[1].map((v, k) => s2l(mx(v, b[1][k]))), gc = a[2].map((v, k) => mx(v, b[2][k]));
      shared.uHourTint.value.set(lc[0], lc[1], lc[2]);
      shared.uHourGlow.value.set(s2l(gc[0]) * gc[3], s2l(gc[1]) * gc[3], s2l(gc[2]) * gc[3]);
      shared.uHourUV.value.set(mx(a[3], b[3]) / 100, 1 - mx(a[4], b[4]) / 100);
      const cd = mx(a[5], b[5]); shared.uCandle.value = cd;
      shared.uHourFig.value.set(0.28 + 0.72 * lc[0] + 0.16 * cd, 0.28 + 0.72 * lc[1] + 0.07 * cd, 0.28 + 0.72 * lc[2] - 0.03 * cd);
      document.documentElement.classList.toggle('hour-dark', cd > 0.4 || lc[0] + lc[1] + lc[2] < 0.6);
      return HOURN.find((n) => hr < n[0])[1];
    };
    const hourQ = new URLSearchParams(location.search).get('hour');
    const clockHour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
    let hourFixed = hourQ !== null && hourQ !== '' && !isNaN(+hourQ) ? +hourQ : null;
    window.__hour = (h) => { hourFixed = h; return setHour(h); };
    setHour(hourFixed ?? clockHour());
    setInterval(() => { if (hourFixed === null) setHour(clockHour()); }, 60000);
    window.__hourName = () => HOURN.find((n) => ((hourFixed ?? clockHour()) % 24) < n[0])[1];

    function makeFigure(key, mapImg, geoImg, segs, seed, dotImg, nebImg) {
      const m = M[key];
      const [x0, y0, x1, y1] = m.crop;
      const w = (x1 - x0) / 1000, h = (y1 - y0) / 1000;
      const cx = ((x0 + x1) / 2 - m.tip[0]) / 1000;
      const cy = -((y0 + y1) / 2 - m.tip[1]) / 1000;
      const geo = new THREE.PlaneGeometry(w, h, segs[0], segs[1]);
      geo.translate(cx, cy, 0);
      const disp = (m.disp / 1000) * DEPTH;
      const z0 = -m.tipDepth * disp;
      const uniforms = {
        ...shared,
        uMap: { value: tex(mapImg, { premult: true }) },
        uGeo: { value: tex(geoImg, { srgb: false }) },
        uDisp: { value: disp },
        uZ0: { value: z0 },
        uRelight: { value: 0.55 },
        uReveal: { value: 0 },
        uSeed: { value: seed },
        uRot: { value: new THREE.Matrix3() },
        uPlane: { value: new THREE.Vector2(w, h) },
        uCenter: { value: new THREE.Vector2(cx, cy) },
        uDot: { value: (() => { const t = tex(dotImg || mapImg); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.anisotropy = 1; return t; })() },
        uCells: { value: new THREE.Vector2(dotImg ? dotImg.width : 1, dotImg ? dotImg.height : 1) },
        uNeb: { value: (() => { const t = tex(nebImg || dotImg || mapImg, { srgb: false }); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.anisotropy = 1; return t; })() },
        uNebOn: { value: nebImg ? 1 : 0 },
        uMorph: { value: 0 },
        uFade: { value: 1 },
        uTime: { value: 0 },
      };
      const mat = new THREE.ShaderMaterial({
        uniforms, vertexShader: figVert, fragmentShader: figFrag(Q.steps),
        transparent: true, depthWrite: true, depthTest: true,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        premultipliedAlpha: true,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      const group = new THREE.Group();
      group.add(mesh);
      return { group, mesh, mat, rect: new THREE.Vector4(cx, cy, w, h), shadowZ: z0 + disp * 0.45, inv: new THREE.Matrix4() };
    }

    const adam = makeFigure('adam', A.adam, A.adamGeo, Q.segA, 3.7, A.adamDot);
    const god = makeFigure('god', A.god, A.godGeo, Q.segG, 11.2, A.godDot, A.godNeb);
    adam.mesh.renderOrder = 2; god.mesh.renderOrder = 3;
    scene.add(adam.group, god.group);

    const [wx, wy, ww, wh] = M.wall.rect;
    const wallRect = new THREE.Vector4((wx - C[0]) / 1000, -(wy + wh - C[1]) / 1000, ww / 1000, wh / 1000);
    const wallMat = new THREE.ShaderMaterial({
      uniforms: {
        ...shared,
        uWall: { value: (() => { const t = tex(A.wall, { wrap: THREE.MirroredRepeatWrapping }); t.anisotropy = 1; return t; })() },
        uWallRect: { value: wallRect },
        uMapA: adam.mat.uniforms.uMap, uMapG: god.mat.uniforms.uMap,
        uInvA: { value: adam.inv }, uInvG: { value: god.inv },
        uRectA: { value: adam.rect }, uRectG: { value: god.rect },
        uZA: { value: adam.shadowZ }, uZG: { value: god.shadowZ },
        uRevA: { value: 0 }, uRevG: { value: 0 },
        uShadow: { value: 0.5 },
        uAmb: { value: 0.22 },
        uWipe: { value: 0 },
        uDotK: { value: +(new URLSearchParams(location.search).get('dots') || 0.4) },
        uTime: { value: 0 },
        uDpr: { value: curDpr },
        uReveal: { value: 0 },
        uRes: { value: new THREE.Vector2(1, 1) },
        uSparkPx: { value: new THREE.Vector2() },
        uGlowK: { value: 1 },
      },
      vertexShader: wallVert, fragmentShader: wallFrag(Q.taps),
      depthWrite: false,
    });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(18, 10), wallMat);
    wall.position.z = WALL_Z;
    wall.renderOrder = 0;
    scene.add(wall);

    const sparkMat = new THREE.ShaderMaterial({
      uniforms: { uI: { value: 0 }, uFlick: { value: 1 }, uTime: { value: 0 } },
      vertexShader: sparkVert, fragmentShader: sparkFrag,
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const spark = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), sparkMat);
    spark.position.copy(shared.uSpark.value);
    spark.renderOrder = 10;
    spark.frustumCulled = false;
    scene.add(spark);

    const N = reduced ? 0 : Q.parts;
    const nDust = Math.round(N * 0.38);
    const pPos = new Float32Array(N * 3), pDat = new Float32Array(N * 4), pVel = new Float32Array(N * 3);
    const pLife = new Float32Array(N), pMax = new Float32Array(N), pBase = new Float32Array(N);
    const rnd = (a, b) => a + Math.random() * (b - a);
    for (let i = 0; i < N; i++) {
      if (i < nDust) {
        pPos.set([rnd(-2.3, 2.6), rnd(-1.0, 1.25), rnd(-0.25, 0.9)], i * 3);
        pVel.set([rnd(-0.01, 0.01), rnd(-0.004, 0.01), 0], i * 3);
        pBase[i] = rnd(0.05, 0.2);
        pDat.set([rnd(0.006, 0.016), pBase[i], 0.55, 0], i * 4);
      } else {
        pDat.set([0, 0, 1, 0], i * 4);
      }
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage));
    pGeo.setAttribute('aData', new THREE.BufferAttribute(pDat, 4).setUsage(THREE.DynamicDrawUsage));
    const partMat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 800 } },
      vertexShader: partVert, fragmentShader: partFrag,
      transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
    });
    const parts = new THREE.Points(pGeo, partMat);
    parts.frustumCulled = false;
    parts.renderOrder = 6;
    if (N) scene.add(parts);

    function burst() {
      for (let i = nDust; i < N; i++) {
        const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
        const sp = 0.18 + Math.pow(Math.random(), 2.2) * 1.7;
        pPos.set([rnd(-0.01, 0.01), rnd(-0.01, 0.01), 0.012], i * 3);
        pVel.set([s * Math.cos(th) * sp * 1.25, s * Math.sin(th) * sp * 0.85, u * sp * 0.4], i * 3);
        pMax[i] = pLife[i] = rnd(0.9, 3.4);
        pDat[i * 4] = Math.random() < 0.08 ? rnd(0.016, 0.026) : rnd(0.004, 0.011);
      }
    }

    function stepParticles(dt, t, charge, dark) {
      for (let i = 0; i < N; i++) {
        const j = i * 3;
        if (i < nDust) {
          const x = pPos[j], y = pPos[j + 1];
          pVel[j] += (Math.sin(y * 2.1 + t * 0.3 + i) * 0.004 - pVel[j] * 0.5) * dt;
          pVel[j + 1] += (Math.cos(x * 1.7 + t * 0.25 + i * 0.3) * 0.003 + 0.002 - pVel[j + 1] * 0.5) * dt;
          const d2 = x * x + y * y;
          if (charge > 0 && d2 < 0.8) {
            const k = charge * 0.06 * dt / (0.05 + d2);
            pVel[j] -= x * k; pVel[j + 1] -= y * k;
          }
          pPos[j] += pVel[j] * dt; pPos[j + 1] += pVel[j + 1] * dt;
          if (pPos[j + 1] > 1.3) pPos[j + 1] = -1.05;
          if (pPos[j] > 2.7) pPos[j] = -2.3; else if (pPos[j] < -2.4) pPos[j] = 2.6;
          const tw = 0.65 + 0.35 * Math.sin(t * 1.3 + i * 1.7);
          pDat[i * 4 + 1] = pBase[i] * tw * (1 + dark * 0.6 + charge * 1.2 * Math.exp(-d2 * 4));
        } else if (pLife[i] > 0) {
          pLife[i] -= dt;
          const dragK = Math.exp(-dt * 1.7);
          pVel[j] *= dragK; pVel[j + 1] = pVel[j + 1] * dragK + dt * 0.07; pVel[j + 2] *= dragK;
          pPos[j] += pVel[j] * dt; pPos[j + 1] += pVel[j + 1] * dt; pPos[j + 2] += pVel[j + 2] * dt;
          const f = clamp(pLife[i] / pMax[i]);
          pDat[i * 4 + 1] = Math.pow(f, 1.3) * 1.6;
          pDat[i * 4 + 2] = clamp(f * 1.6 - 0.2);
        } else {
          pDat[i * 4 + 1] = 0;
        }
      }
      pGeo.attributes.position.needsUpdate = true;
      pGeo.attributes.aData.needsUpdate = true;
    }

    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: Q.msaa });
    const composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.32, 1.02);
    if (!new URLSearchParams(location.search).has('nb')) composer.addPass(bloom);
    composer.addPass(new OutputPass());
    const fin = new ShaderPass({
      ...finalShader,
      uniforms: {
        ...finalShader.uniforms,
        uRes: { value: new THREE.Vector2(1, 1) },
        uRip: { value: new THREE.Vector4(0.5, 0.5, 0, 0) },
      },
    });
    composer.addPass(fin);

    let W = 1, H = 1, HS = 1, XP = 0;
    // camera window: framed on the short screen height (HS), drawn down to the full one (H), shifted down by off px
    function setView(off) {
      off = Math.round(off * 2) / 2; if (off === st.view) return; st.view = off;
      if (H > HS + 1 || off > 0) camera.setViewOffset(W, HS, 0, off, W, H); else camera.clearViewOffset();
      camera.updateProjectionMatrix();
    }
    function resize(force) {
      // the stage is as tall as the screen with the browser bars hidden (H); framing and scroll timing use the height with them shown (HS), so nothing moves when they slide away
      const w0 = W, h0 = H, hs0 = HS, xp0 = XP;
      W = stage.clientWidth; H = stage.clientHeight; HS = Math.min(H, $('.liftpin').clientHeight || H);
      // phones fire resize whenever the browser bars slide; the stage (lvh) doesn't change then, so
      // redrawing would only clear the canvas and repaint the backlight from a stale camera
      // phones: Projects is taller than a screen, so the hero runs on by the difference to keep the stars behind all of it
      XP = Math.max(0, -parseFloat(getComputedStyle(document.getElementById('P')).marginTop) - HS);
      if (force !== true && W === w0 && H === h0 && HS === hs0 && XP === xp0) return;
      renderer.setSize(W, H, false);
      composer.setPixelRatio(curDpr);
      composer.setSize(W, H);
      bloom.resolution.set(W * curDpr * Q.bloomRes, H * curDpr * Q.bloomRes);
      bloom.setSize(W * curDpr * Q.bloomRes, H * curDpr * Q.bloomRes);
      camera.aspect = W / HS;
      { const v = Math.max(0, st.view); st.view = -1; setView(v); }   // keep the drift, or a redraw past the opening lands the backlight elsewhere
      fin.uniforms.uRes.value.set(W * curDpr, H * curDpr);
      wallMat.uniforms.uDpr.value = curDpr;
      wallMat.uniforms.uRes.value.set(W, H);
      partMat.uniforms.uScale.value = (HS * curDpr) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      needsStatic = true;   // resizing clears the canvas; draw again even if the loop is resting past the opening
      // a rotation reflows the tall opening; someone already past it must not land back inside it
      if (frozen) requestAnimationFrame(() => { if (exitP() < 1) { const r = hero.getBoundingClientRect(); scrollTo(0, scrollY + r.top + r.height - XP - HS); } });
    }

    // camera keyframes: centre (x, y) and visible width at the fingertips
    const CAM_WIDE = [{ x: 0.2, y: 0.15, w: 3.75 }, { x: 0.03, y: 0.07, w: 2.45 }, { x: 0.03, y: -0.16, w: 3.0 }];
    const CAM_TALL = [{ x: 0.06, y: 0.02, w: 2.75, r: 0.5 }, { x: -0.07, y: 0.0, w: 1.95, r: 0.42 }, { x: 0.0, y: -0.24, w: 2.5, r: 0.36 }];   // phones: wider so both faces fit
    const tanHalf = () => Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const fitDist = (w, hMin) => Math.max(w / 2 / (tanHalf() * camera.aspect), hMin / 2 / tanHalf());

    const st = { ps: reduced ? 1 : 0, touched: false, sparkT: -1e9, sustain: reduced ? 1 : 0, mx: 0, my: 0, sx: 0, sy: 0, t0: 0, exS: 0, fadeT: 0, view: -1, auto: 0, lastR: 0 };
    window.__heroSt = st;   // read by sound.js
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      st.hasPointer = true;
      st.mx = (e.clientX / innerWidth) * 2 - 1;
      st.my = (e.clientY / innerHeight) * 2 - 1;
    }, { passive: true });

    const scrollR = () => {
      const r = hero.getBoundingClientRect();
      const total = r.height - XP - 2 * HS;       // the last screen hands off to Projects
      return total > 0 ? clamp(-r.top / total) : 1;
    };
    // The visitor scrolls the hands together (first half). After the touch the scene plays on its own
    // in about AUTO_S seconds, so a fast scroller still sees it and the name lands; the rest of the
    // scroll is a pause on the name. Scrolling faster than the play just drives it from the scroll,
    // so it always finishes before the name leaves; scrolling back up rewinds it with the scroll.
    const R_TOUCH = 0.5, AUTO_S = 3.2;
    // Scrolling on only nudges the clock (HURRY); the scroll takes over just before the name would
    // leave (R_LATE..R_DONE), so a hard flick still lands it. Scrolling up rewinds it near the touch.
    const HURRY = 1.35, R_LATE = 0.84, R_DONE = 0.96, R_BACK = 0.7;
    const lin = (r, a, b) => T_TOUCH + (1 - T_TOUCH) * clamp((r - a) / (b - a));
    function targetPS() {
      // its own clock (the frame clock is capped), so a slow phone still plays it in AUTO_S
      const now = performance.now(), dt = Math.min(0.25, (now - (st.autoT || now)) / 1000); st.autoT = now;
      const r = scrollR(), d = r - st.lastR; st.lastR = r;
      if (r < R_TOUCH) { st.auto = T_TOUCH * r / R_TOUCH; return st.auto; }
      if (d < -1e-4) { st.auto = Math.min(st.auto, lin(r, R_TOUCH, R_BACK)); return st.auto; }
      // eases in after the touch and out at the name, so the touch swells instead of banging
      const x = clamp((Math.max(st.auto, T_TOUCH) - T_TOUCH) / (1 - T_TOUCH));
      st.auto = Math.min(1, Math.max(st.auto, T_TOUCH) + (d > 1e-4 || now - (st.push || 0) < 150 ? HURRY : 1) * dt * (1 - T_TOUCH) * (0.35 + 1.15 * Math.sin(Math.PI * Math.min(0.97, x + 0.03))) / (1.08 * AUTO_S));
      return Math.max(st.auto, lin(r, R_LATE, R_DONE));
    }
    // While the scene plays after the touch, the page can't run ahead of it: scrolling stops at
    // R_HOLD (the name still pinned) until it lands, so the name never shoots off the moment it
    // arrives. Pushing against the stop counts as scrolling on (HURRY). Links that jump past the
    // opening (Skip to work, the top bar) are let through.
    const R_HOLD = R_LATE, coarse = matchMedia('(pointer: coarse)').matches; let jumped = false, holdT = 0, holdOff = 0;
    const holding = () => !reduced && !jumped && st.ps < 0.995 && scrollR() >= R_TOUCH && (!holdT || performance.now() - holdT < 8000);
    const holdTop = () => { const hr = hero.getBoundingClientRect(); return scrollY + hr.top + (hr.height - XP - 2 * HS) * R_HOLD; };
    const atHold = () => scrollY >= holdTop() - 2;
    const release = () => { document.documentElement.classList.remove('hold'); setTrap(false); };
    addEventListener('click', (e) => { if (e.target.closest && e.target.closest('a[href^="#"]')) { jumped = true; release(); } }, true);
    addEventListener('scroll', () => {
      const r = scrollR();
      if (r < R_TOUCH) { jumped = false; holdT = 0; release(); return; }
      if (!holdT) holdT = performance.now();   // the hold gives up 8 s after the touch, whatever happens
      if (!holding()) { release(); return; }
      setTrap(true);
      if (scrollY > holdTop() + 1) {
        scrollTo({ top: holdTop(), behavior: 'instant' });
        // on touch screens this also ends a flick's momentum, which scrollTo alone may not
        // (just long enough to stop it; dragging back up stays free)
        if (coarse) { document.documentElement.classList.add('hold'); clearTimeout(holdOff); holdOff = setTimeout(() => document.documentElement.classList.remove('hold'), 250); }
      }
    }, { passive: true });
    // blocking listeners only while held, so the rest of the site keeps fast, passive scrolling
    let ty = 0, trap = false;
    const onStart = (e) => { ty = e.touches[0].clientY; };
    const onMove = (e) => { const y = e.touches[0].clientY, down = y < ty; ty = y;
      if (down && holding() && atHold()) { st.push = performance.now(); if (e.cancelable) e.preventDefault(); } };
    const onWheel = (e) => { if (e.deltaY > 0 && holding() && atHold()) { st.push = performance.now(); e.preventDefault(); } };
    const setTrap = (on) => { if (on === trap) return; trap = on; const f = on ? addEventListener : removeEventListener;
      f('touchstart', onStart, { passive: true }); f('touchmove', onMove, { passive: false }); f('wheel', onWheel, { passive: false }); };
    const exitP = () => { const r = hero.getBoundingClientRect(); const total = r.height - XP - 2 * HS; return clamp((-r.top - total) / HS); };
    const credit = $('.credit');
    let frozen = false;

    let visible = true;
    new IntersectionObserver((en) => { visible = en[0].isIntersecting; }).observe(hero);

    const v3 = new THREE.Vector3();
    const dbgTau = (() => { const v = new URLSearchParams(location.search).get('tau'); return v === null ? null : +v; })();
    const dbgRT = (() => { const v = new URLSearchParams(location.search).get('rt'); return v === null ? null : +v; })();
    const T_TOUCH = 0.46;
    st.tTouch = T_TOUCH;
    const dbgMorph = (() => { const v = new URLSearchParams(location.search).get('morph'); return v === null ? null : +v; })();
    let last = performance.now();
    let needsStatic = true;
    let firstFrame = true;
    // lower resolution only when a phone stays slow; load hitches don't count
    const perf = { t0: 0, last: 0, buf: [], slow: 0, low: false };

    function update(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const t = now / 1000;
      if (!reduced) {
        let step = (targetPS() - st.ps) * (1 - Math.exp(-dt * 7));
        st.ps += step;
        // arriving by a link: show the end state, not a half-played scene
        if (exitP() > 0.5) st.ps = st.auto = 1;
        if (trap && !holding()) release();
      }
      const ps = st.ps;

      const q = clamp(ps / T_TOUCH);
      const k = Math.pow(1 - q, 1.2);
      const ce = lerp(q, easeInOut(q), 0.45);
      const post = smooth(T_TOUCH + 0.03, 0.9, ps);
      const wipe = smooth(T_TOUCH + 0.05, 0.86, ps);

      if (!st.touched && q >= 0.999) {
        st.touched = true; dispatchEvent(new Event('hero:touch'));
        if (now - st.sparkT > 900 && !reduced) { st.sparkT = now; burst(); }
      } else if (st.touched && q < 0.985) st.touched = false;
      const tau = dbgTau !== null && st.touched ? dbgTau : (now - st.sparkT) / 1000;
      st.sustain += ((st.touched ? 1 : 0) - st.sustain) * (1 - Math.exp(-dt * (st.touched ? 2.2 : 4)));
      if (dbgTau !== null && st.touched) st.sustain = 1;
      const fresh = Math.exp(-tau * 1.7);
      const charge = reduced ? 0 : smooth(0.8, 1.0, q) * (1 - st.sustain);

      const rt0 = dbgRT !== null ? dbgRT : (now - st.t0) / 1000;
      const revWall = reduced ? 1 : smooth(0, 1.6, rt0);
      const revA = reduced ? 1 : smooth(0.3, 2.6, rt0);
      const revG = reduced ? 1 : smooth(0.45, 2.9, rt0);

      const fl = Math.sin(t * 0.55) * 0.007 * k;
      adam.group.position.set(-0.34 * k, -0.04 * k + fl, -0.08 * k);
      adam.group.rotation.set(0.05 * k, 0.36 * k, -0.06 * k);
      god.group.position.set(0.4 * k, 0.05 * k - fl, -0.12 * k);
      god.group.rotation.set(-0.04 * k, -0.3 * k, 0.05 * k);
      for (const f of [adam, god]) {
        f.group.updateMatrixWorld(true);
        f.inv.copy(f.group.matrixWorld).invert();
        f.mat.uniforms.uRot.value.setFromMatrix4(f.group.matrixWorld);
      }
      adam.mat.uniforms.uReveal.value = revA;
      const morph = dbgMorph !== null ? dbgMorph : (reduced ? (ps > T_TOUCH + 0.05 ? 1 : 0) : smooth(T_TOUCH + 0.08, 0.9, ps));
      for (const f of [adam, god]) { f.mat.uniforms.uMorph.value = morph; f.mat.uniforms.uTime.value = t; }
      god.mat.uniforms.uReveal.value = revG;

      st.sx += (st.mx - st.sx) * (1 - Math.exp(-dt * 2.5));
      st.sy += (st.my - st.sy) * (1 - Math.exp(-dt * 2.5));
      const K = camera.aspect < 0.9 ? CAM_TALL : CAM_WIDE;
      let cx = lerp(K[0].x, K[1].x, ce), cy = lerp(K[0].y, K[1].y, ce), cw = lerp(K[0].w, K[1].w, ce);
      cx = lerp(cx, K[2].x, post); cy = lerp(cy, K[2].y, post); cw = lerp(cw, K[2].w, post);
      const dist = fitDist(cw, cw * 0.4);
      const idle = reduced ? 0 : 1;
      const yaw = (st.sx * 0.05 + Math.sin(t * 0.21) * 0.012 * idle);
      const pitch = (-st.sy * 0.032 + Math.sin(t * 0.17 + 1) * 0.008 * idle);
      camera.position.set(cx + Math.sin(yaw) * dist, cy + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist);
      camera.lookAt(cx, cy, 0);
      if (K[0].r) camera.rotateZ(-lerp(lerp(K[0].r, K[1].r, ce), K[2].r, post));
      camera.updateMatrixWorld();

      if (st.hasPointer) {
        v3.set(st.sx, -st.sy, 0.5).unproject(camera).sub(camera.position).normalize();
        const tt = (WALL_Z - camera.position.z) / v3.z;
        shared.uCursor.value.copy(camera.position).addScaledVector(v3, tt);
      }
      shared.uCursorI.value += ((st.hasPointer ? 1 : 0) * (1 - wipe) - shared.uCursorI.value) * (1 - Math.exp(-dt * 2));
      shared.uKeyDir.value.set(-0.52 + st.sx * 0.32 + (q - 0.5) * 0.16, 0.55 - st.sy * 0.2, 0.72).normalize();
      shared.uShadowDir.value.set(-0.36 + st.sx * 0.22 + (q - 0.5) * 0.1, 0.46 - st.sy * 0.14, 0.8).normalize();

      const sparkI = 0.85 * fresh * st.sustain + 0.28 * st.sustain + charge * 0.12;
      shared.uSparkI.value = sparkI;
      shared.uSweepR.value = tau * 1.45;
      shared.uSweepI.value = tau < 7 ? Math.exp(-tau * 0.85) * st.sustain : 0;
      shared.uDark.value = wipe;
      const flick = 1 + 0.07 * Math.sin(t * 13.1) + 0.04 * Math.sin(t * 29.7);
      sparkMat.uniforms.uI.value = 1.6 * Math.exp(-tau * 3.2) * st.sustain + 0.55 * st.sustain + charge * 0.42 * (0.7 + 0.3 * Math.sin(t * 21));
      sparkMat.uniforms.uFlick.value = flick;
      sparkMat.uniforms.uTime.value = t;
      spark.quaternion.copy(camera.quaternion);
      spark.scale.setScalar(lerp(0.7, 0.85, st.sustain) * (1 + 0.5 * Math.exp(-tau * 4) * st.sustain));

      v3.copy(shared.uSpark.value).project(camera);
      const sxp = (v3.x * 0.5 + 0.5), syp = (v3.y * 0.5 + 0.5);
      // past the hand-off the backlight around the touch point stays where it was at rest, so a
      // redraw (the phone's bars sliding, a tab switch) can't move it
      if (!(st.exit >= 1 && st.exS >= 0.999 && st.pxSet)) { wallMat.uniforms.uSparkPx.value.set(sxp * W, syp * H); st.sparkX = sxp * W; st.sparkY = (1 - syp) * H; st.pxSet = true; }
      const rip = fin.uniforms.uRip.value;
      rip.set(sxp, syp, tau * 0.8, reduced ? 0 : 0.018 * Math.exp(-tau * 1.25) * st.sustain);
      fin.uniforms.uFlash.value = reduced ? 0 : 0.32 * Math.exp(-tau * 13) * st.sustain;
      fin.uniforms.uTime.value = t;
      fin.uniforms.uVig.value = lerp(0.55, 0.75, wipe);
      fin.uniforms.uGrain.value = lerp(0.045, 0.06, wipe);
      fin.uniforms.uFade.value = 1;
      bloom.strength = 0.2 + 0.5 * Math.exp(-tau * 2.5) * st.sustain + 0.1 * st.sustain + charge * 0.1;

      const wu = wallMat.uniforms;
      wu.uTime.value = reduced ? 3 : t;
      wu.uWipe.value = wipe;
      wu.uReveal.value = revWall;
      wu.uRevA.value = revA * revA; wu.uRevG.value = revG * revG;
      wu.uShadow.value = 0.5 * (1 - wipe);
      wu.uAmb.value = 0.22 * (1 - wipe);

      if (N) stepParticles(dt, t, charge, wipe);

      intro.classList.toggle('in', ps > 0.8 || reduced);
      document.documentElement.classList.toggle('mark-short', ps > 0.8 || reduced);   // the big name takes over from the corner one
      // the hand-off to Projects: nothing may start or stop moving all at once
      { const hr = hero.getBoundingClientRect(), rel = -hr.top - (hr.height - XP - 2 * HS), L = 0.45 * HS, d = rel + L;
        // eased travel: speed ramps from 0 to the page's own speed over L, ending exactly where the pin lets go
        const g = d <= 0 ? 0 : d < L ? d * d / (2 * L) : L / 2 + (d - L);
        const nameOff = g - Math.max(0, rel);   // after the release the page itself moves the name
        intro.style.transform = nameOff > 0.5 ? `translate3d(0,${(-nameOff).toFixed(1)}px,0)` : '';
        // the figures drift up a little slower than the page, so they leave with it. The drift stops
        // where the opening hands off (exit 1), so any redraw past it matches the resting frame
        const dv = Math.min(d, HS + L), gv = dv <= 0 ? 0 : dv < L ? dv * dv / (2 * L) : L / 2 + (dv - L);
        setView(0.3 * gv);
        st.fadeT = clamp(d / (0.35 * HS));   // the figures are gone before the rising name reaches them
      }
      { const ex = exitP();
        // the fade follows the scroll through a short time constant, so a fast flick still fades instead of popping
        const ft = st.fadeT;
        st.exS = Math.abs(ft - st.exS) > 0.6 ? ft : st.exS + (ft - st.exS) * (1 - Math.exp(-dt * 9));
        const f = 1 - smooth(0.0, 1.0, st.exS);
        adam.mat.uniforms.uFade.value = f; god.mat.uniforms.uFade.value = f;
        // the backlight round the touch goes with the figures, so nothing glows behind Projects to jump
        wallMat.uniforms.uGlowK.value = f;
        parts.visible = f > 0.02;
        sparkMat.uniforms.uI.value *= f; shared.uSparkI.value *= f; shared.uSweepI.value *= f;
        credit.style.opacity = ex > 0 ? String(Math.max(0, 1 - ex * 4)) : '';
        // feeds the Day/Night switch (off for now)
        if (ex > 0.08 && !st.flown && st.ps > 0.98) { st.flown = true; dispatchEvent(new CustomEvent('spark:fly', { detail: { x: st.sparkX, y: st.sparkY } })); }
        st.exit = ex; }
      intro.classList.toggle('hint', ps > 0.93 || reduced);
      cue.classList.toggle('out', ps > 0.02 || reduced);
      railFill.style.transform = `scaleY(${ps.toFixed(4)})`; railFill.parentElement.style.opacity = (1 - smooth(T_TOUCH - 0.04, T_TOUCH + 0.02, ps)).toFixed(3);
    }

    // Pulling past the top or bottom of the page shows the root background: match it to what's
    // there, the wall's top edge (it changes with the hour) above and the page's dark below.
    const gl = renderer.getContext(), topPx = new Uint8Array(4 * 16); let topCol = '';
    function sampleTop() {
      try { renderer.setRenderTarget(null); gl.readPixels(Math.max(0, (gl.drawingBufferWidth >> 1) - 8), gl.drawingBufferHeight - 2, 16, 1, gl.RGBA, gl.UNSIGNED_BYTE, topPx); } catch (e) { return; }
      let r = 0, g = 0, b = 0; for (let i = 0; i < 64; i += 4) { r += topPx[i]; g += topPx[i + 1]; b += topPx[i + 2]; }
      topCol = `rgb(${r >> 4},${g >> 4},${b >> 4})`; edge(); }
    // Safari paints the pull area from the body and theme colour, others from the root: set all three
    const themeMeta = document.querySelector('meta[name="theme-color"]'); let edgeCol = '';
    const edge = () => { const c = scrollY < innerHeight * 0.5 && topCol ? topCol : '#101010'; if (c === edgeCol) return; edgeCol = c;
      document.documentElement.style.backgroundColor = c; document.body.style.backgroundColor = c; if (themeMeta) themeMeta.content = c; };
    addEventListener('scroll', edge, { passive: true }); edge();
    let looping = true;
    const wake = () => { if (looping) return; looping = true; perf.last = 0; last = performance.now(); requestAnimationFrame(loop); };
    for (const ev of ['scroll', 'resize']) addEventListener(ev, wake, { passive: true });
    document.addEventListener('visibilitychange', wake);
    canvas.addEventListener('webglcontextrestored', wake);
    function loop(now) {
      if (frozen && !needsStatic && !document.hidden && exitP() >= 1) { looping = false; last = now; return; }
      requestAnimationFrame(loop);
      if (reduced && !needsStatic) return;
      if (!visible || document.hidden) { last = now; return; }
      update(now);
      if (glLost) lostStill();   // the still follows the scroll: painting, dots, then nothing once the figures would have faded
      composer.render();
      if (!glLost && scrollY < innerHeight && now - (st.topT || -1e9) > 1500) { st.topT = now; sampleTop(); }
      if (!perf.t0) perf.t0 = now;
      if (!perf.low && now - perf.t0 > 2000) {
        if (perf.last) perf.buf.push(now - perf.last);
        if (perf.buf.length >= 120) { const m = perf.buf.sort((x, y) => x - y)[60]; perf.buf = []; perf.slow = m > 40 ? perf.slow + 1 : 0;   // above iOS Low Power Mode's 30 fps cap, so that cap alone never blurs the opening
          if (perf.slow >= 2 && curDpr > 1.2 && matchMedia('(pointer: coarse)').matches) { /* phones only: desktops keep full sharpness */ perf.low = true; curDpr = Math.max(1.2, curDpr * 0.75); renderer.setPixelRatio(curDpr); resize(true); } }
      }
      perf.last = now;
      needsStatic = false;
      frozen = st.exit >= 1 && st.ps >= 0.999 && st.exS >= 0.999;
      if (firstFrame) {
        firstFrame = false;
        loader.classList.add('done');
        document.documentElement.dataset.saw3d = '1';
      }
    }

    addEventListener('resize', resize);
    // reduced motion draws still frames; redraw on scroll so the hero still fades out
    if (reduced) addEventListener('scroll', () => { needsStatic = true; }, { passive: true });
    resize();
    st.t0 = performance.now();
    requestAnimationFrame(loop);
    window.__hero = { st, camera, renderer, set: (p) => { st.ps = p; } };
  }

  start().catch(fallback);
}
