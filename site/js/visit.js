// How far each visit gets, so stuck loading screens and early exits show up: sent when the tab is hidden or closed.
// A fresh random id per page load, no cookies, nothing stored on the device. Browsers run by test tools are skipped.
(() => {
  const qs = new URLSearchParams(location.search), test = qs.has('visittest');
  if (navigator.webdriver && !test) return;
  const root = document.documentElement, t0 = performance.now();
  const kind = /404/.test(location.pathname) || document.getElementById('fallen') ? (qs.get('from') === 'next' ? 'coming-soon' : '404') : /resume/.test(location.pathname) ? 'resume' : 'home';
  const rnd = new Uint32Array(3); crypto.getRandomValues(rnd);
  const v = {
    vid: [...rnd].map((n) => n.toString(36)).join('').slice(0, 20).padEnd(12, '0'),
    page: test ? 'test' : kind,
    phone: matchMedia('(pointer: coarse)').matches, stage: 0, stage_name: 'opened', case_study: false, load_ms: null, gave_up: null, saw_3d: null, gl_lost_stage: null, secs: 0, errors: [],
  };
  const STAGES = ['opened', 'loaded', 'scrolled', 'touched', 'projects', 'experience', 'about', 'contact'];
  const reach = (n) => { if (n > v.stage) { v.stage = n; v.stage_name = STAGES[n]; } };
  // addresses can carry query strings; keep only the file name
  const err = (s) => { s = String(s).replace(/https?:\/\/[^\s)'"]+/g, (u) => u.split(/[?#]/)[0].split('/').pop() || 'url').slice(0, 200); if (v.errors.length < 5 && !v.errors.includes(s)) v.errors.push(s); };
  addEventListener('error', (e) => err(`${e.message || 'error'} @${String(e.filename || '').split('/').pop()}:${e.lineno || 0}`));
  addEventListener('unhandledrejection', (e) => err(`promise: ${(e.reason && e.reason.message) || e.reason}`));

  let sent = '';
  const send = () => {
    v.secs = Math.round((performance.now() - t0) / 1000);
    // gave_up = the opening never started in 3D (and why); saw_3d = its first frame was drawn;
    // gl_lost_stage = how far the visit had got when the 3D dropped later, if it ever did
    v.gave_up = root.dataset.heroFail || (root.classList.contains('no-webgl') ? 'no-webgl' : null);
    if (kind === 'home') v.saw_3d = root.dataset.saw3d === '1';
    const body = JSON.stringify(v); if (body === sent) return; sent = body;
    try { navigator.sendBeacon('/api/visit', new Blob([body], { type: 'application/json' })); } catch (e) { /* nothing to do */ }
  };
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') send(); });
  addEventListener('pagehide', send);
  if (test) { window.__visitSend = send; window.__visit = v; }

  if (kind !== 'home') { reach(1); return; }
  // the opening counts as loaded when its loading screen goes (or the still painting takes over)
  const loader = document.getElementById('loader');
  const loaded = () => { if (v.load_ms == null) { v.load_ms = Math.round(performance.now() - t0); reach(1); } };
  if (loader) new MutationObserver(() => { if (loader.classList.contains('done')) loaded(); }).observe(loader, { attributes: true, attributeFilter: ['class'] });
  addEventListener('hero:gl-lost', () => { if (v.gl_lost_stage == null) v.gl_lost_stage = v.stage; });
  addEventListener('hero:touch', () => reach(3));
  addEventListener('scroll', () => {
    if (scrollY > 40) reach(2);
    const h = window.__heroSt || (window.__hero && window.__hero.st);
    if (h && h.ps >= (h.tTouch || 0.46)) reach(3);
  }, { passive: true });
  [['P', 4], ['E', 5], ['about', 6], ['final', 7]].forEach(([id, n]) => { const el = document.getElementById(id); if (el) new IntersectionObserver((es, io) => { if (es[0].isIntersecting) { reach(n); io.disconnect(); } }, { threshold: 0.25 }).observe(el); });
  const cs = document.querySelector('.cs');
  if (cs) new MutationObserver(() => { if (cs.classList.contains('on')) v.case_study = true; }).observe(cs, { attributes: true, attributeFilter: ['class'] });
})();
