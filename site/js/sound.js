// Site sound: everything is synthesised here (no audio files), on unless the visitor turns it off.
// Browsers only allow audio after a tap, click or key press (a scroll doesn't count), so it starts at the first one.
const KEY = 'um-sound';
// iPhones mute web audio when the ring/silent switch is on silent; "playback" makes it behave like music (iOS 17+)
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older iOS */ }
const root = document.documentElement;
const btn = document.createElement('button');
btn.className = 'snd';
btn.type = 'button';
btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path class="w1" d="M15.5 9.2a4 4 0 0 1 0 5.6"/><path class="w2" d="M18 6.8a7.4 7.4 0 0 1 0 10.4"/><path class="x" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';
document.body.appendChild(btn);
const hint = document.createElement('span');
hint.className = 'sndhint'; hint.setAttribute('aria-hidden', 'true');
hint.innerHTML = '<span class="c">Click anywhere for sound</span><span class="t">Tap anywhere for sound</span>';
document.body.appendChild(hint);

let want = true;
try { want = localStorage.getItem(KEY) !== '0'; } catch (e) { /* private mode */ }
let ctx = null, A = null, ticking = false;
// the opening's voices only exist on the home page; elsewhere they'd run silent for nothing
const HERO = !!document.getElementById('hero');
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const kick = () => { if (!ticking && ctx) { ticking = true; requestAnimationFrame(tick); } };

function show() {
  btn.setAttribute('aria-pressed', String(want));
  btn.setAttribute('aria-label', want ? 'Sound on' : 'Sound off');
  btn.title = want ? 'Sound on' : 'Sound off';
  root.classList.toggle('snd-on', want);
  waiting();
}
// the hint shows while sound is wanted but the browser hasn't allowed it yet
function waiting() { root.classList.toggle('snd-wait', want && !(ctx && ctx.state === 'running')); }
show();

btn.addEventListener('click', () => {
  want = !want;
  try { localStorage.setItem(KEY, want ? '1' : '0'); } catch (e) { /* private mode */ }
  show();
  if (want) start(); else if (A) { A.master.gain.setTargetAtTime(0, ctx.currentTime, 0.12); setTimeout(() => { if (!want) ctx.suspend(); }, 700); }
});
// "on" starts at the first gesture anywhere, except on the button itself, where the click means "off"
const first = (e) => {
  if (!want || (e.target.closest && e.target.closest('.snd'))) return;
  // iOS: the touchend that ends a swipe isn't permission to play, and a context made then can stay silent
  if (IOS && navigator.userActivation && !navigator.userActivation.isActive) return;
  start();
};
// only the events every browser (iOS included) treats as permission to play
for (const ev of ['touchend', 'click', 'keydown']) addEventListener(ev, first, { passive: true });
// try right away too: browsers that already trust the site (a visitor who clicked here before) let it play at once.
// Not on iPhones and iPads: they never allow it, and a context made before the first tap can stay silent there
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (want && !IOS && !document.hidden) start();
// Leaving the tab fades the sound out before pausing it: stopping a wave mid-swing is what clicks.
// The fade is scheduled on the audio clock, so it still runs if the page is paused right after.
let away = 0;
const leave = () => { if (!ctx || !A || ctx.state !== 'running') return; const g = A.master.gain, t = ctx.currentTime;
  g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + 0.18);
  clearTimeout(away); away = setTimeout(() => { if (document.hidden) ctx.suspend(); }, 260); };
const back = () => { clearTimeout(away); if (!ctx || !want) return; ctx.resume().then(() => { kick(); if (A) { const g = A.master.gain; g.cancelScheduledValues(ctx.currentTime); g.setTargetAtTime(1.3, ctx.currentTime, 0.4); } }, () => {}); };
document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); else back(); });
addEventListener('pagehide', leave);
addEventListener('pageshow', (e) => { if (e.persisted && !document.hidden) back(); });

function start() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    ctx.addEventListener('statechange', () => { waiting(); if (ctx.state === 'running') kick(); });
    A = build();
    kick();
  }
  if (ctx.state !== 'running') {
    ctx.resume().then(() => { waiting(); kick(); }, () => {});
    // a silent blip inside the tap is what finally unlocks output on iOS
    const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start(0);
  }
  A.master.gain.setTargetAtTime(1.3, ctx.currentTime, 0.4);
}

// ---------- graph ----------
function noiseBuf(sec) {
  const b = ctx.createBuffer(1, Math.round(ctx.sampleRate * sec), ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
function impulse(sec, decay) {
  const n = Math.round(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0;
    for (let i = 0; i < n; i++) { lp += (Math.random() * 2 - 1 - lp) * 0.35; d[i] = lp * Math.pow(1 - i / n, decay); } }
  return b;
}
function build() {
  const master = ctx.createGain(); master.gain.value = 0;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
  // trims the deepest rumble, which small and loud speakers distort on, and a hard limiter so nothing clips
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 65; hp.Q.value = 0.6;
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.12;
  master.connect(hp).connect(comp).connect(lim).connect(ctx.destination);
  const verb = ctx.createConvolver(); verb.buffer = impulse(3.6, 3.2);
  const wet = ctx.createGain(); wet.gain.value = 0.55; verb.connect(wet).connect(master);
  const send = (node, dry = 1, rev = 0.5) => { const g = ctx.createGain(); g.gain.value = dry; node.connect(g).connect(master); const r = ctx.createGain(); r.gain.value = rev; node.connect(r).connect(verb); };
  const noise = noiseBuf(2);

  // the opening has its own bus, faded out as Projects slides up
  const heroBus = ctx.createGain(); heroBus.gain.value = 1; send(heroBus, 1, 0.6);

  // 1. air: an open D chord that brightens and swells as the hands close in
  const padLP = ctx.createBiquadFilter(); padLP.type = 'lowpass'; padLP.frequency.value = 500; padLP.Q.value = 0.4;
  const pad = ctx.createGain(); pad.gain.value = 0;
  const padBr = ctx.createGain(); padBr.gain.value = 1; padLP.connect(pad).connect(padBr).connect(heroBus);
  for (const [f, a] of [[73.42, 0.5], [146.83, 0.7], [220, 0.55], [329.63, 0.35], [440, 0.18]]) {
    for (const cents of [-5, 5]) {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = cents;
      const g = ctx.createGain(); g.gain.value = a * 0.5; o.connect(g).connect(padLP); if (HERO) o.start();
    }
  }
  // the pad breathes: a slow swing of its level (multiplied, so a silent pad stays silent)
  const breath = ctx.createOscillator(); breath.frequency.value = 0.09; const bd = ctx.createGain(); bd.gain.value = 0.2;
  breath.connect(bd).connect(padBr.gain); if (HERO) breath.start();
  const air = ctx.createBufferSource(); air.buffer = noise; air.loop = true;
  const airBP = ctx.createBiquadFilter(); airBP.type = 'bandpass'; airBP.frequency.value = 1400; airBP.Q.value = 0.6;
  const airG = ctx.createGain(); airG.gain.value = 0; air.connect(airBP).connect(airG).connect(heroBus); if (HERO) air.start();

  // 2. the machine: a low hum that grows under the robot
  const humLP = ctx.createBiquadFilter(); humLP.type = 'lowpass'; humLP.frequency.value = 170; humLP.Q.value = 5;
  const hum = ctx.createGain(); hum.gain.value = 0; humLP.connect(hum).connect(heroBus);
  for (const [f, t] of [[55, 'sawtooth'], [55.35, 'sawtooth'], [110, 'sine']]) { const o = ctx.createOscillator(); o.type = t; o.frequency.value = f; const g = ctx.createGain(); g.gain.value = t === 'sine' ? 0.5 : 0.35; o.connect(g).connect(humLP); if (HERO) o.start(); }
  const wob = ctx.createOscillator(); wob.frequency.value = 0.13; const wd = ctx.createGain(); wd.gain.value = 45; wob.connect(wd).connect(humLP.frequency); if (HERO) wob.start();

  // everything outside the opening shares one quiet bus
  const fx = ctx.createGain(); fx.gain.value = 1; send(fx, 1, 0.7);

  // 3. a soft wordless choir under the whole site: buzzing voices shaped by vowel formants, mostly reverb
  const choir = ctx.createGain(); choir.gain.value = 0; send(choir, 0.5, 1.1);
  const vowel = [];
  for (const [f, q, a] of [[400, 6, 1], [800, 9, 0.45], [2700, 14, 0.12]]) {
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
    const g = ctx.createGain(); g.gain.value = a; bp.connect(g).connect(choir); vowel.push(bp);
  }
  const voiceIn = ctx.createBiquadFilter(); voiceIn.type = 'lowpass'; voiceIn.frequency.value = 3200;
  for (const bp of vowel) voiceIn.connect(bp);
  const breathN = ctx.createBufferSource(); breathN.buffer = noise; breathN.loop = true;
  const bn = ctx.createGain(); bn.gain.value = 0.05; breathN.connect(bn).connect(voiceIn); if (HERO) breathN.start();
  const voices = [];
  for (let v = 0; v < 4; v++) {
    const vg = ctx.createGain(); vg.gain.value = 0.6;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) { pan.pan.value = [-0.55, 0.35, -0.2, 0.6][v]; vg.connect(pan).connect(voiceIn); } else vg.connect(voiceIn);
    const vib = ctx.createOscillator(); vib.frequency.value = 4.6 + v * 0.37; const vd = ctx.createGain(); vd.gain.value = 7; vib.connect(vd); if (HERO) vib.start();
    const oscs = [];
    for (const c of [-8, 0, 7]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = c; vd.connect(o.detune);
      const g = ctx.createGain(); g.gain.value = 0.33; o.connect(g).connect(vg); if (HERO) o.start(); oscs.push(o);
    }
    voices.push({ vg, oscs });
  }
  return { master, heroBus, pad, padLP, airG, hum, fx, noise, verb, choir, vowel, voices };
}

// ---------- one-shots ----------
function bell(t0, f0, amp) {
  const parts = [[0.5, 0.35, 5.5], [1, 1, 4.5], [2.0, 0.45, 2.8], [2.76, 0.28, 2.0], [4.07, 0.16, 1.3], [5.43, 0.09, 0.9]];
  for (const [r, a, d] of parts) {
    const o = ctx.createOscillator(); o.frequency.value = f0 * r;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(a * amp, t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g).connect(A.heroBus); o.start(t0); o.stop(t0 + d + 0.05);
  }
  // a breath of glitter on top
  for (let i = 0; i < 14; i++) grain(t0 + Math.random() * 0.5, 5000 + Math.random() * 5000, 0.025 * Math.random(), A.heroBus);
}
// the touch: the choir swells into one held "oh", a bright open D chord above the background voices
function ohh(t0, amp) {
  const out = ctx.createGain(); out.gain.setValueAtTime(0, t0);
  out.gain.linearRampToValueAtTime(amp, t0 + 0.9); out.gain.setTargetAtTime(amp * 0.7, t0 + 1.6, 0.8); out.gain.setTargetAtTime(0, t0 + 3.2, 1.1);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3400; lp.connect(out); out.connect(A.heroBus);
  const bank = ctx.createGain(); bank.connect(lp);
  for (const [f, q, a] of [[460, 6, 1], [820, 9, 0.5], [2800, 14, 0.12]]) { const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; const g = ctx.createGain(); g.gain.value = a; bank.connect(bp).connect(g).connect(out); }
  bank.disconnect(lp);
  const end = t0 + 9;
  [293.66, 440, 587.33, 739.99, 880].forEach((f, i) => {
    const vib = ctx.createOscillator(); vib.frequency.value = 4.8 + i * 0.3; const vd = ctx.createGain(); vd.gain.value = 9; vib.connect(vd); vib.start(t0); vib.stop(end);
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null; const vg = ctx.createGain(); vg.gain.value = [1, 0.8, 0.7, 0.5, 0.35][i];
    if (pan) { pan.pan.value = [-0.4, 0.5, -0.15, 0.3, -0.6][i]; vg.connect(pan).connect(bank); } else vg.connect(bank);
    for (const c of [-9, 0, 8]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = c; vd.connect(o.detune); o.connect(vg); o.start(t0 + i * 0.06); o.stop(end); }
  });
}
// a soft felt-piano pluck for small toggles: rising when something opens, falling when it closes
function pluck(open) {
  if (!A || ctx.state !== 'running') return;
  const t0 = ctx.currentTime, fs = open ? [880, 1174.66] : [1174.66, 880];
  fs.forEach((f, i) => {
    const t = t0 + i * 0.07, o = ctx.createOscillator(), o2 = ctx.createOscillator(); o.frequency.value = f; o2.type = 'triangle'; o2.frequency.value = f * 2;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(3200, t); lp.frequency.exponentialRampToValueAtTime(900, t + 0.25);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.022, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    const g2 = ctx.createGain(); g2.gain.value = 0.25; o2.connect(g2).connect(lp); o.connect(lp); lp.connect(g).connect(A.fx);
    o.start(t); o2.start(t); o.stop(t + 0.35); o2.stop(t + 0.35);
  });
}
// the coming-soon page: the choir hums a curious "mm-hm?", low then a little higher, with a breath of shimmer
function hmm() {
  const t0 = ctx.currentTime + 0.15, out = ctx.createGain(); out.gain.value = 0.07;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; lp.Q.value = 0.5;
  const nasal = ctx.createBiquadFilter(); nasal.type = 'peaking'; nasal.frequency.value = 270; nasal.Q.value = 2; nasal.gain.value = 9;
  lp.connect(nasal).connect(out).connect(A.fx);
  [[220, 0, 0.42], [293.66, 0.5, 0.9]].forEach(([f, at, len]) => {
    const t = t0 + at, env = ctx.createGain(); env.connect(lp);
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(1, t + 0.08); env.gain.setTargetAtTime(0, t + len - 0.15, 0.12);
    for (const [r, c, a] of [[1, -7, 0.5], [1, 6, 0.5], [0.5, 0, 0.35]]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = c; const g = ctx.createGain(); g.gain.value = a;
      o.frequency.setValueAtTime(f * r * (at ? 0.94 : 1), t); o.frequency.exponentialRampToValueAtTime(f * r, t + 0.18);   // the second note slides up, like a question
      o.connect(g).connect(env); o.start(t); o.stop(t + len + 0.6);
    }
  });
  for (let i = 0; i < 10; i++) grain(t0 + 0.5 + Math.random() * 0.7, 6000 + Math.random() * 4000, 0.012 * Math.random(), A.fx);
}
function grain(t0, freq, amp, out) {
  const s = ctx.createBufferSource(); s.buffer = A.noise;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 6;
  const g = ctx.createGain(); const len = 0.004 + Math.random() * 0.018;
  g.gain.setValueAtTime(amp, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
  const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (p) { p.pan.value = Math.random() * 1.6 - 0.8; s.connect(bp).connect(g).connect(p).connect(out); } else s.connect(bp).connect(g).connect(out);
  s.start(t0, Math.random() * 1.8, len + 0.01);
}
function note(f, amp) {
  if (!A || ctx.state !== 'running') return;
  const t0 = ctx.currentTime;
  for (const [r, a, ty] of [[1, 1, 'sine'], [2, 0.18, 'triangle']]) {
    const o = ctx.createOscillator(); o.type = ty; o.frequency.value = f * r;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(amp * a, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.4);
    o.connect(g).connect(A.fx); o.start(t0); o.stop(t0 + 1.5);
  }
}
function whoosh(up) {
  if (!A || ctx.state !== 'running') return;
  const t0 = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = A.noise;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(up ? 300 : 2400, t0); bp.frequency.exponentialRampToValueAtTime(up ? 2400 : 300, t0 + 0.45);
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.09, t0 + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);
  s.connect(bp).connect(g).connect(A.fx); s.start(t0, Math.random(), 0.6);
}

// ---------- the choir ----------
// slow chords from D major pentatonic, so they sit under the star notes; one every ~14 s, voices glide between them
const CHORDS = [[146.83, 220, 329.63, 440], [123.47, 185, 293.66, 440], [98, 146.83, 246.94, 369.99], [110, 164.81, 246.94, 329.63]];
const NOCHOIR = /[?&]choir=0/.test(location.search);
let chord = -1, nextChord = 0, nextSwell = 0;
function sing(t, q, ex) {
  if (NOCHOIR) return;
  if (t >= nextChord) {
    chord = (chord + 1) % CHORDS.length; nextChord = t + 13 + Math.random() * 3;
    A.voices.forEach((v, i) => v.oscs.forEach((o) => o.frequency.setTargetAtTime(CHORDS[chord][i], t + i * 0.35, chord === 0 && nextSwell === 0 ? 0.001 : 1.1)));
  }
  // each singer breathes on their own
  if (t >= nextSwell) { nextSwell = t + 0.8; for (const v of A.voices) if (Math.random() < 0.25) v.vg.gain.setTargetAtTime(0.35 + Math.random() * 0.65, t, 2.5); }
  // the vowel opens from "oo" towards "ah" as the hands close in, and settles once the opening is over
  const open = q * (1 - 0.6 * smooth(0, 1, ex));
  A.vowel[0].frequency.setTargetAtTime(330 + 330 * open, t, 0.4);
  A.vowel[1].frequency.setTargetAtTime(720 + 380 * open, t, 0.4);
  A.choir.gain.setTargetAtTime(0.17 * (0.55 + 0.45 * q * (1 - 0.5 * smooth(0, 1, ex))), t, 0.5);
}

// ---------- following the opening ----------
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
let lastPs = 0, lastT = 0, touched = false, lastOh = -1e9, nextGrain = 0;
function tick(now) {
  // runs only while sound plays; a suspended context stops it and 'running' starts it again
  if (!A || ctx.state !== 'running') { ticking = false; return; }
  requestAnimationFrame(tick);
  if (root.classList.contains('snd-wait')) waiting();
  const h = window.__heroSt, t = ctx.currentTime;
  if (!h) return;
  const T = h.tTouch || 0.46, ps = h.ps, ex = h.exit || 0;
  const dt = Math.max(1e-3, (now - lastT) / 1000), speed = Math.abs(ps - lastPs) / dt; lastT = now; lastPs = ps;

  const q = Math.min(1, ps / T), post = smooth(T + 0.03, 0.9, ps);
  A.heroBus.gain.setTargetAtTime(1 - smooth(0, 0.6, ex), t, 0.15);
  A.pad.gain.setTargetAtTime((0.035 + 0.075 * q * q) * (1 - 0.8 * post), t, 0.2);
  A.padLP.frequency.setTargetAtTime(450 + 2200 * q * q * (1 - 0.6 * post), t, 0.2);
  A.airG.gain.setTargetAtTime(0.012 + 0.03 * q * (1 - post), t, 0.3);
  A.hum.gain.setTargetAtTime(0.11 * smooth(0.7, 1, ps), t, 0.3);
  sing(t, q, ex);

  // the choir sings "oh" and the bell rings, once each time the fingers meet
  // (a scroll wobbling at the touch must not restack it: re-arm only well back, and at most every 1.5 s)
  if (!touched && q >= 0.999) { touched = true; if (t - lastOh > 1.5 && !REDUCED) { lastOh = t; ohh(t + 0.01, 0.1); bell(t + 0.01, 587.33, 0.12); } }
  else if (touched && q < 0.9) touched = false;

  // the painting crackles as it burns into dots, faster when the scroll is faster
  const burning = ps > T + 0.04 && ps < 0.9;
  if (burning) {
    const rate = Math.min(70, 4 + speed * 260);
    while (nextGrain < t + 0.05) { nextGrain = Math.max(nextGrain, t) + (-Math.log(Math.random()) / rate); grain(nextGrain, 1500 + Math.random() * 5500, 0.03 + Math.random() * 0.06, A.heroBus); }
  } else nextGrain = t;
}

// ---------- the rest of the site ----------
const SCALE = [587.33, 659.25, 739.99, 880, 987.77, 1174.66, 1318.51, 1479.98, 1760];   // D major pentatonic, one per star
const idx = (el) => [...el.parentElement.querySelectorAll('.o2s')].indexOf(el);
let lastHover = 0;
document.addEventListener('pointerover', (e) => {
  const s = e.target.closest && e.target.closest('.o2s');
  if (!s || e.pointerType !== 'mouse' || s.contains(e.relatedTarget)) return;
  const n = performance.now(); if (n - lastHover < 70) return; lastHover = n;
  note(SCALE[idx(s) % SCALE.length], 0.035);
});
document.addEventListener('click', (e) => {
  const s = e.target.closest && e.target.closest('.o2s');
  if (s) { const f = SCALE[idx(s) % SCALE.length]; note(f, 0.06); note(f / 2, 0.035); }
});
// "More" on a job and the feedback row; their own handlers run first, so the new state is already set
document.addEventListener('click', (e) => {
  const t = e.target.closest && e.target.closest('.tlm .tg, #fb > .it');
  if (!t) return;
  if (t.matches('.tg')) pluck(t.getAttribute('aria-expanded') === 'true');
  else if (!t.parentElement.classList.contains('done')) pluck(t.parentElement.classList.contains('on'));
});
// the coming-soon page hums once, as soon as the browser lets the sound start (on iPhones, at the first tap)
if (new URLSearchParams(location.search).get('from') === 'next') {
  const until = performance.now() + 20000;
  const tryHum = () => { if (!want || performance.now() > until) return; if (ctx && ctx.state === 'running' && A) hmm(); else setTimeout(tryHum, 200); };
  tryHum();
}
// the road map: a soft note as the gold line reaches each city, rising along the way; home gets a second, higher note
addEventListener('map:arrive', (e) => {
  const { k, last } = e.detail || {}, f = [587.33, 739.99, 880, 987.77][Math.min(3, k | 0)] || 880;
  note(f, 0.03);
  if (last) setTimeout(() => note(f * 1.5, 0.022), 160);
});
const cs = document.querySelector('.cs');
if (cs) { let open = cs.classList.contains('on'); new MutationObserver(() => { const o = cs.classList.contains('on'); if (o !== open) { open = o; whoosh(o); } }).observe(cs, { attributes: true, attributeFilter: ['class'] }); }
const fb = document.getElementById('fb');
if (fb) new MutationObserver(() => { if (fb.classList.contains('done') && !fb.dataset.rang) { fb.dataset.rang = '1'; note(880, 0.05); setTimeout(() => note(1174.66, 0.05), 140); } }).observe(fb, { attributes: true, attributeFilter: ['class'] });
