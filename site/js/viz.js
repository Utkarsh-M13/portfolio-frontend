
const GOLD = [216, 180, 106], INK = [244, 239, 230], RED = [255, 74, 51], GREEN = [216, 180, 106];
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
function grid(ctx, w, h, cell, f) {
  for (let y = cell / 2; y < h; y += cell) for (let x = cell / 2; x < w; x += cell) {
    const [v, c] = f(x / w, y / h); if (v <= 0.02) { ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(x - .5, y - .5, 1, 1); continue; }
    ctx.fillStyle = rgba(c || INK, Math.min(1, .35 + v)); ctx.beginPath(); ctx.arc(x, y, Math.max(.5, v * cell * .46), 0, 6.283); ctx.fill();
  }
}
const KINDS = {
  hands(ctx, w, h, t) { // portfolio website: two dotted fingertips close in, then a spark
    const c = (t % 6) / 6, close = Math.min(1, c / .55), gap = .2 - .17 * (1 - (1 - close) ** 3), spark = c > .55 ? Math.sin(Math.min(1, (c - .55) / .45) * Math.PI) : 0;
    const seg = (x, y, ax, ay, bx, by, r) => { const dx = bx - ax, dy = (by - ay) * h / w, px = x - ax, py = (y - ay) * h / w, k = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy))); return r - Math.hypot(px - k * dx, py - k * dy); };
    grid(ctx, w, h, Math.max(7, w / 70), (x, y) => {
      const L = seg(x, y, -.1, .62, .5 - gap, .5, .035), R = seg(x, y, 1.1, .38, .5 + gap, .5, .035), s = spark * Math.max(0, 1 - Math.hypot(x - .5, (y - .5) * h / w) / .07);
      if (s > .05) return [s, GOLD]; if (L > 0) return [.5 + Math.min(.5, L * 20), INK]; if (R > 0) return [.5 + Math.min(.5, R * 20), GOLD]; return [0]; });
  },
  horse(ctx, w, h, t) { // hippotherapy horse: motion fitted from the team's video; tilt and lift scaled 2x so they read at this size
    const P = 1.268, k = 2, kx = 1, H4 = (c, u) => c.reduce((s, v, i) => s + v * (i % 2 ? Math.sin : Math.cos)(6.2832 * (1 + (i >> 1)) * u), 0);
    const pose = (tt) => { const u = (tt % P) / P; return [H4([1.293, .911, .084, .068, -.057, .145, -.02, .013], u) * k * Math.PI / 180, H4([3.632, 2.446, .125, -.159, -.161, .42, .048, .027], u) * kx / 187, H4([-.867, -.547, -.077, .087, .041, -.119, -.028, -.008], u) * k / 187]; };
    const ROSE = [228, 170, 180], WOOD = [181, 140, 98], STEEL = [150, 160, 175], [rot, dx, dy] = pose(t), S = Math.min(w * .46, h * 1.05), cx = w * .34, yb = h * .56, yg = h * .9, bt = Math.max(3, S * .018);
    const top = [[0, .6], [.12, .585], [.2, .569], [.3, .53], [.4, .5], [.5, .495], [.7, .5], [.8, .516], [.88, .55], [.95, .567], [1, .53]], prof = (x) => { let i = 1; while (i < top.length - 1 && top[i][0] < x) i++; const [x0, y0] = top[i - 1], [x1, y1] = top[i]; return .2 + (y0 + (y1 - y0) * (x - x0) / (x1 - x0) - .49) * 1.5; };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = rgba(INK, .22); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx - S * .45, yg); ctx.lineTo(cx + S * .45, yg); ctx.stroke();
    const ox = cx + dx * S, oy = yb + dy * S, c = Math.cos(rot), s = Math.sin(rot), at = (x, y) => [ox + x * c - y * s, oy + x * s + y * c];
    for (const ax of [-.22, .22]) { // each actuator pivots at the floor and pins to the board, so its rod length is what the code drives
      const [px, py] = at(ax * S, bt), bx = cx + ax * S, L = Math.hypot(px - bx, py - yg), ux = (px - bx) / L, uy = (py - yg) / L, hl = (yg - yb) * .5;
      ctx.strokeStyle = rgba(STEEL, .32); ctx.lineWidth = Math.max(10, S * .05); ctx.beginPath(); ctx.moveTo(bx, yg); ctx.lineTo(bx + ux * hl, yg + uy * hl); ctx.stroke();
      ctx.strokeStyle = rgba(GOLD, .85); ctx.lineWidth = Math.max(3, S * .014); ctx.beginPath(); ctx.moveTo(bx + ux * hl, yg + uy * hl); ctx.lineTo(px, py); ctx.stroke();
    }
    ctx.save(); ctx.translate(ox, oy); ctx.rotate(rot);
    ctx.fillStyle = rgba(WOOD, .9); ctx.fillRect(-S * .53, 0, S * 1.06, bt);
    const gap = S * .008;
    for (let i = 0; i < 8; i++) { // eight foam slabs, top traced from the video's saddle line
      const x0 = i / 8, x1 = (i + 1) / 8; ctx.beginPath(); ctx.moveTo((x0 - .5) * S + gap, -1);
      for (let j = 0; j <= 6; j++) { const x = x0 + (x1 - x0) * j / 6; ctx.lineTo((x - .5) * S + (j === 0 ? gap : j === 6 ? -gap : 0), -prof(x) * S); }
      ctx.lineTo((x1 - .5) * S - gap, -1); ctx.closePath(); ctx.fillStyle = rgba(ROSE, .24); ctx.fill(); ctx.strokeStyle = rgba(ROSE, .9); ctx.lineWidth = 1.3; ctx.stroke();
    }
    ctx.restore();
    const tx0 = w * .66, tx1 = w * .95, ty = h * .4, n = 36, span = 2.4; // the data points coming in from the right are what the back plays next
    for (let i = n; i >= 0; i--) { const f = i / n, v = pose(t + f * span)[0] / (k * Math.PI / 180), x = tx0 + (tx1 - tx0) * f, y = ty - v * h * .045;
      ctx.fillStyle = i ? rgba(GOLD, .75 * (1 - f * .7)) : rgba(RED, .95); ctx.beginPath(); ctx.arc(x, y, i ? 1.6 : 3.4, 0, 6.283); ctx.fill(); }
    ctx.font = `${Math.max(10, Math.min(13, w / 50))}px "Geist Mono", ui-monospace, monospace`; ctx.fillStyle = rgba(INK, .5); ctx.textAlign = 'right'; ctx.fillText('movement data', tx1, h * .16); ctx.textAlign = 'left';
  },
  term(ctx, w, h, t) { // illustrative, not a real interview
    const L = [['agent', "What's the event, and when is it?"], ['you', 'Spring showcase, a Tuesday in late April, 6 to 9 PM'],
      ['agent', 'Will there be food? Who is serving it?'], ['you', 'Pizza from an outside vendor'],
      ['check', 'Room rules: no food allowed here. Flagged.'], ['agent', 'Draft ready. 2 things to fix before you submit.']];
    const fs = Math.max(10, Math.min(15, w / 34)), lh = fs * 1.9, x0 = w * .07; let y = h * .16;
    ctx.font = `${fs}px "Geist Mono", ui-monospace, monospace`; ctx.textBaseline = 'middle';
    const cyc = (t * 32) % (L.reduce((n, l) => n + l[1].length + 18, 0) + 60); let used = 0;
    for (const [who, txt] of L) {
      const n = Math.max(0, Math.min(txt.length, cyc - used)); used += txt.length + 18; if (cyc < used - txt.length - 18) break;
      const c = who === 'you' ? GREEN : who === 'check' ? RED : GOLD;
      ctx.fillStyle = rgba(c, .95); ctx.fillText(who.padEnd(6) + '›', x0, y);
      ctx.fillStyle = rgba(INK, who === 'agent' ? .9 : .7); const tx = x0 + fs * 4.6, maxw = w - tx - w * .04;
      // wrap at word breaks when the line is wider than the canvas (phones)
      const lines = []; { let cur = ''; for (const wd of txt.split(' ')) { const nx = cur ? cur + ' ' + wd : wd; if (cur && ctx.measureText(nx).width > maxw) { lines.push(cur + ' '); cur = wd; } else cur = nx; } lines.push(cur); }
      let left = n, done = false;
      for (let li = 0; li < lines.length; li++) { const part = lines[li].slice(0, Math.max(0, left)); left -= lines[li].length; ctx.fillText(part, tx, y);
        if (!done && left < 0 && part.length > 0 && Math.sin(t * 9) > 0) { const cw = ctx.measureText(part).width; ctx.fillRect(tx + cw + 2, y - fs * .5, fs * .55, fs); }
        if (left < 0) done = true; if (li < lines.length - 1 && left > 0) y += lh * .8; }
      y += lh; if (y > h - lh * .5) break;
    }
    ctx.fillStyle = rgba(RED, .9); ctx.beginPath(); ctx.arc(w * .93, h * .08, 4 + 1.5 * Math.sin(t * 3), 0, 6.283); ctx.fill();
  },
  grid(ctx, w, h, t) { // DataFixer
    const cols = [['id', .1], ['customer', .2], ['email', .26], ['date', .16], ['amount', .14], ['region', .14]];
    const base = [['10481', 'Ada Okafor', 'ada.o@mail.com', '2026-03-04', '1,240.00', 'West'], ['10482', 'Ben Ortiz', 'ben@ortiz.io', '2026-03-04', '86.50', 'East'],
      ['10483', 'Chen Wei', 'chen.w@mail.com', '2026-03-05', '412.00', 'West'], ['10483', 'Chen Wei', 'chen.w@mail.com', '2026-03-05', '412.00', 'West'],
      ['10484', 'Dana Reyes', 'dana.r@mail.com', '2026-03-06', '2,015.75', 'South'], ['10485', 'Eli Brooks', 'eli@brooks.co', '2026-03-06', '99.00', 'North'],
      ['10486', 'Fatima Noor', 'f.noor@mail.com', '2026-03-07', '640.20', 'East'], ['10487', 'Gus Hale', 'gus.hale@mail.com', '2026-03-08', '1,130.00', 'West'],
      ['10488', 'Hana Ito', 'hana@ito.jp', '2026-03-08', '58.40', 'North'], ['10488', 'Hana Ito', 'hana@ito.jp', '2026-03-08', '58.40', 'North'],
      ['10489', 'Ivan Petrov', 'ivan.p@mail.com', '2026-03-09', '775.00', 'South'], ['10490', 'Jo Kim', 'jo.kim@mail.com', '2026-03-10', '310.90', 'East'],
      ['10491', 'Kai Silva', 'kai@silva.br', '2026-03-10', '1,902.00', 'West'], ['10492', 'Lena Vogel', 'lena.v@mail.com', '2026-03-11', '45.00', 'North']];
    const bad = { '1,2': 'ben@@ortiz.io', '4,3': '2026-13-06', '6,4': '-640.20', '8,5': 'nrth', '10,1': 'IVAN PETROV ', '12,3': '03/10/26' };
    const dup = { 3: 1, 9: 1 };
    const T = 11, ct = t % T, scan = Math.min(1.08, ct / (T - 2.2)), fade = ct > T - 1 ? (T - ct) : Math.min(1, ct * 2);
    const fs = Math.max(9, Math.min(13, w / 62)), rh0 = Math.min(h / (base.length + 2), fs * 2.05), x0 = w * .04, cw = w * .92, y0 = h * .06;
    ctx.globalAlpha = fade; ctx.font = `${fs}px "Geist Mono", ui-monospace, monospace`; ctx.textBaseline = 'middle';
    // phones: drop the email column so the rest don't collide (its fix still shows on desktop)
    const use = w < 560 ? [0, 1, 3, 4, 5] : [0, 1, 2, 3, 4, 5], FR = w < 560 ? { 0: .12, 1: .25, 3: .24, 4: .2, 5: .19 } : null, fOf = (c) => (FR ? FR[c] : cols[c][1]);
    let cx = x0; ctx.fillStyle = rgba(GOLD, .9); for (const c of use) { ctx.fillText(cols[c][0].toUpperCase(), cx + 8, y0 + rh0 / 2); cx += cw * fOf(c); }
    ctx.strokeStyle = rgba(INK, .14); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, y0 + rh0); ctx.lineTo(x0 + cw, y0 + rh0); ctx.stroke();
    let y = y0 + rh0; const scanY = y0 + rh0 + scan * rh0 * base.length;
    for (let r = 0; r < base.length; r++) {
      const pr = (scan * base.length - r);
      let k = 1; if (dup[r]) k = 1 - Math.min(1, Math.max(0, (pr - 1.6) / 1.2));
      const rh = rh0 * k; if (rh < .5) continue;
      ctx.save(); ctx.beginPath(); ctx.rect(x0, y, cw, rh); ctx.clip(); ctx.globalAlpha = fade * Math.min(1, k * 1.4);
      const yc = y + rh0 / 2 - (rh0 - rh) / 2; cx = x0;
      if (r % 2) { ctx.fillStyle = 'rgba(255,255,255,.025)'; ctx.fillRect(x0, y, cw, rh); }
      for (const c of use) {
        const key = r + ',' + c, f = fOf(c); let txt = base[r][c], col = rgba(INK, .62);
        if (bad[key]) {
          if (pr < .5) { txt = bad[key]; col = rgba(INK, .62); }
          else if (pr < 1.7) { txt = bad[key]; col = rgba(RED, .95); }
          else { col = rgba(GOLD, .95); }
          if (pr >= .5 && pr < 1.7) { ctx.strokeStyle = rgba(RED, .8); ctx.strokeRect(cx + 2, y + 2, cw * f - 4, rh0 - 4); }
        }
        ctx.fillStyle = col; ctx.fillText(txt, cx + 8, yc);
        if (bad[key] && pr >= .9 && pr < 1.7) { const tw = ctx.measureText(txt).width; ctx.strokeStyle = rgba(RED, .95); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(cx + 6, yc); ctx.lineTo(cx + 8 + tw * Math.min(1, (pr - .9) / .3) + 2, yc); ctx.stroke(); }
        cx += cw * f;
      }
      if (dup[r] && pr > .6) { const L = Math.min(1, (pr - .6) / .5); ctx.strokeStyle = rgba(RED, .9); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x0 + 4, yc); ctx.lineTo(x0 + 4 + (cw - 8) * L, yc); ctx.stroke();
        ctx.fillStyle = rgba(RED, .9); ctx.fillText('duplicate', x0 + cw - fs * 6, y + rh0 * .2 > y ? yc - rh0 * .32 : yc); }
      ctx.restore(); ctx.globalAlpha = fade;
      ctx.strokeStyle = rgba(INK, .06); ctx.beginPath(); ctx.moveTo(x0, y + rh); ctx.lineTo(x0 + cw, y + rh); ctx.stroke(); y += rh;
    }
    if (scan < 1.05) { const g = ctx.createLinearGradient(0, scanY - 18, 0, scanY); g.addColorStop(0, 'rgba(216,180,106,0)'); g.addColorStop(1, 'rgba(216,180,106,.16)'); ctx.fillStyle = g; ctx.fillRect(x0, scanY - 18, cw, 18); ctx.fillStyle = rgba(GOLD, .8); ctx.fillRect(x0, scanY, cw, 1); }
    ctx.globalAlpha = 1;
  },
  wave(ctx, w, h, t) { // voice recognition: one of the 30 words lights up in the listening window
    const mid = h * .5, win = w * .62, sp = w * .11;
    const words = [0, 1.7, 3.1, 4.9, 6.3]; const L = 7.4; const wake = 3;
    const env = (x) => { let a = .06; const tt = t % L; words.forEach((p, i) => { const cx = win + (tt - p) * sp * -1 + 0; const xc = win - (p - tt) * sp; const d = (x - xc) / (w * (i === wake ? .07 : .045)); a += Math.exp(-d * d) * (i === wake ? 1 : .55); }); return a; };
    const tt = t % L, wx = win - (words[wake] - tt) * sp, hit = Math.abs(wx - win) < w * .06;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath(); ctx.lineWidth = k ? 1 : 1.8;
      for (let x = 0; x <= w; x += 2) {
        const a = env(x), y = mid + Math.sin(x * (.045 + k * .013) + t * (4 + k) + k * 1.7) * a * h * (.3 - k * .055) * Math.sin(x * .009 + k + t * .7);
        x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      const near = hit ? 1 : 0; ctx.strokeStyle = rgba(k === 0 && near ? GOLD : INK, k === 0 ? .9 : .28); ctx.stroke();
    }
    ctx.save(); ctx.beginPath(); ctx.rect(wx - w * .09, 0, w * .18, h); ctx.clip(); ctx.beginPath(); ctx.lineWidth = 2;
    for (let x = wx - w * .09; x <= wx + w * .09; x += 2) { const a = env(x), y = mid + Math.sin(x * .045 + t * 4 + 0) * a * h * .3 * Math.sin(x * .009 + t * .7); x > wx - w * .09 ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.strokeStyle = rgba(GOLD, .95); ctx.stroke(); ctx.restore();
    ctx.strokeStyle = rgba(GOLD, hit ? .7 : .25); ctx.setLineDash([3, 5]); ctx.strokeRect(win - w * .08, h * .12, w * .16, h * .76); ctx.setLineDash([]);
    const fs = Math.max(10, Math.min(13, w / 60)); ctx.font = `${fs}px "Geist Mono", ui-monospace, monospace`; ctx.textBaseline = 'middle';
    ctx.fillStyle = rgba(INK, .45); ctx.fillText('listening · 1 s window', w * .04, h * .1);
    if (hit) { ctx.fillStyle = rgba(GOLD, .95); ctx.fillText('word recognized  ✓  120 ms', win - w * .08, h * .93); ctx.fillStyle = rgba(RED, .9); ctx.beginPath(); ctx.arc(w * .955, h * .1, 4, 0, 6.283); ctx.fill(); }
  },
  bars(ctx, w, h, t) { // BoilerPark
    const G = [['Garage A', .82], ['Garage B', .46], ['Garage C', .97]], fs = Math.max(10, Math.min(13, w / 62));
    ctx.font = `${fs}px "Geist Mono", ui-monospace, monospace`; ctx.textBaseline = 'middle';
    const gw = w * .29, gh = h * .7, gy = h * .2, hash = (a) => { const x = Math.sin(a * 127.1) * 43758.5453; return x - Math.floor(x); };
    G.forEach(([name, base], gi) => {
      const gx = w * .035 + gi * (gw + w * .035), cols = 8, rows = 4, sw = (gw - 16) / cols, lane = gh * .16, sh = (gh - lane - 16) / rows;
      ctx.strokeStyle = rgba(INK, .25); ctx.lineWidth = 1; ctx.strokeRect(gx, gy, gw, gh);
      let used = 0, n = 0;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = gx + 8 + c * sw, y = gy + 8 + r * sh + (r >= 2 ? lane : 0), id = gi * 100 + r * 10 + c; n++;
        ctx.strokeStyle = rgba(INK, .12); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + sh - 2); ctx.stroke();
        const occ = hash(id) < base + .12 * Math.sin(t * .5 + id * .37) * (gi === 2 ? .3 : 1);
        if (occ) { used++; const k = Math.min(1, ((t * .5 + id * .37) % 6.283) * 2); ctx.fillStyle = rgba(INK, .7); const cwid = sw * .62, ch = sh * .74; const rx = x + (sw - cwid) / 2, ry = y + (sh - ch) / 2; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(rx, ry, cwid, ch, 3) : ctx.rect(rx, ry, cwid, ch); ctx.fill(); }
      }
      ctx.setLineDash([6, 6]); ctx.strokeStyle = rgba(GOLD, .3); ctx.beginPath(); ctx.moveTo(gx + 8, gy + 8 + 2 * sh + lane / 2); ctx.lineTo(gx + gw - 8, gy + 8 + 2 * sh + lane / 2); ctx.stroke(); ctx.setLineDash([]);
      const pct = Math.round(100 * used / n), full = pct >= 90;
      ctx.fillStyle = rgba(INK, .75); ctx.fillText(name, gx, gy - h * .07);
      ctx.fillStyle = rgba(full ? RED : GOLD, .95); ctx.textAlign = 'right'; ctx.fillText(full ? 'FULL' : `${n - used} open`, gx + gw, gy - h * .07); ctx.textAlign = 'left';
    });
    ctx.fillStyle = rgba(RED, .9); ctx.beginPath(); ctx.arc(w * .04, h * .945, 3.5 + Math.sin(t * 3), 0, 6.283); ctx.fill();
    ctx.fillStyle = rgba(INK, .5); ctx.fillText(`live · updated ${1 + Math.floor((t * 1.3) % 9)} s ago`, w * .04 + 12, h * .945);
  },
  sensor(ctx, w, h, t) { const ch = [INK, GOLD, [150, 160, 175]]; ch.forEach((c, k) => { ctx.strokeStyle = rgba(c, .85); ctx.lineWidth = 1.6; ctx.beginPath(); for (let x = 0; x <= w; x += 3) { const y = h * (.25 + k * .25) + Math.sin(x * .05 + t * 2 + k) * 12 * Math.sin(x * .011 + k) + Math.sin(x * .21 + t * 5) * 3; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }); },
  line(ctx, w, h, t) { // Sentiment Trader
    const hash = (a) => { const x = Math.sin(a * 91.7 + 3.1) * 43758.5453; return x - Math.floor(x); };
    if (!KINDS._px) { const P = [], S = []; let p = 100; for (let i = 0; i < 600; i++) { const s = Math.sin(i * .21) * .6 + (hash(i) - .5) * .8; S.push(Math.max(-1, Math.min(1, s))); const o = p; p += s * .9 + (hash(i + 7) - .5) * 1.6; const hi = Math.max(o, p) + hash(i + 3) * 1.2, lo = Math.min(o, p) - hash(i + 5) * 1.2; P.push([o, p, hi, lo]); } KINDS._px = P; KINDS._s = S; }
    const P = KINDS._px, S = KINDS._s, step = Math.max(9, w / 70), off = t * 1.6, i0 = Math.floor(off), fr = off - i0, n = Math.ceil(w / step) + 2;
    const top = h * .08, ch = h * .56, sy = h * .74, sh = h * .14;
    let mn = 1e9, mx = -1e9; for (let j = 0; j < n; j++) { const c = P[(i0 + j) % 600]; mn = Math.min(mn, c[3]); mx = Math.max(mx, c[2]); }
    const Y = (v) => top + ch * (1 - (v - mn) / (mx - mn + 1e-6));
    const fs = Math.max(9, Math.min(12, w / 70)); ctx.font = `${fs}px "Geist Mono", ui-monospace, monospace`; ctx.textBaseline = 'middle';
    ctx.strokeStyle = rgba(INK, .06); for (let k = 0; k <= 4; k++) { const y = top + ch * k / 4; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    const heads = ['Chipmakers rally on earnings', 'Fed signals a pause', 'Retail sales miss forecasts', 'Oil slides on supply news', 'Tech leads a broad rebound', 'Bond yields jump'];
    for (let j = 0; j < n; j++) {
      const i = (i0 + j) % 600, [o, c, hi, lo] = P[i], x = (j - fr) * step + step / 2, up = c >= o, col = up ? INK : RED;
      ctx.strokeStyle = rgba(col, .7); ctx.beginPath(); ctx.moveTo(x, Y(hi)); ctx.lineTo(x, Y(lo)); ctx.stroke();
      ctx.fillStyle = rgba(col, up ? .78 : .85); const y1 = Y(Math.max(o, c)), y2 = Y(Math.min(o, c)); ctx.fillRect(x - step * .3, y1, step * .6, Math.max(1.5, y2 - y1));
      const s = S[i]; ctx.fillStyle = rgba(s >= 0 ? GOLD : RED, .25 + .6 * Math.abs(s)); const bh = sh * Math.abs(s); ctx.fillRect(x - step * .3, s >= 0 ? sy - bh : sy, step * .6, bh);
      if (Math.abs(s) > .72 && i % 3 === 0) { ctx.fillStyle = rgba(s > 0 ? GOLD : RED, .95); ctx.beginPath(); const yy = s > 0 ? Y(lo) + 8 : Y(hi) - 8; ctx.moveTo(x, yy + (s > 0 ? -4 : 4)); ctx.lineTo(x - 4, yy + (s > 0 ? 4 : -4)); ctx.lineTo(x + 4, yy + (s > 0 ? 4 : -4)); ctx.fill(); }
    }
    ctx.strokeStyle = rgba(INK, .18); ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(w, sy); ctx.stroke();
    { const q = Math.floor(t / 3) % heads.length, sc = [.71, .34, -.58, -.42, .66, -.37][q]; ctx.fillStyle = rgba(INK, .55); ctx.fillText(heads[q], w * .02, sy + sh + fs * 1.4); const tw = ctx.measureText(heads[q] + '   ').width; ctx.fillStyle = rgba(sc >= 0 ? GOLD : RED, .95); ctx.fillText((sc >= 0 ? '+' : '') + sc.toFixed(2), w * .02 + tw, sy + sh + fs * 1.4); }
    ctx.fillStyle = rgba(GOLD, .9); ctx.fillText('SPY', w * .02, top - fs * .2); ctx.fillStyle = rgba(INK, .45); ctx.fillText('headline mood · FinBERT', w * .02, sy - sh - fs * .3);
  },
  cards(ctx, w, h, t) { // CRM
    const st = ['New lead', 'Showing', 'Offer', 'Closed'], fs = Math.max(10, Math.min(13, w / 62));
    const fixed = [[['The Parks', 'Condo · 4th Ave'], ['L. Grant', '4 bd · Lake Dr']], [['J. Moore', 'Lot · Ridge Rd']], [['S. Khan', '2 bd · Elm Ct']], [['R. Diaz', 'Duplex · Pine']]];
    ctx.font = `${fs}px "Geist Mono", ui-monospace, monospace`; ctx.textBaseline = 'middle';
    // phones: names only (surnames), no address line, and the event line runs along the bottom
    const nar = w < 560, pad = w * .03, colw = (w - pad * 5) / 4, cardh = nar ? Math.min(h * .13, fs * 2.8) : Math.min(h * .17, fs * 4.4), gap = 10, top = h * .2, ip = nar ? 8 : 12;
    const fit = (str, max) => { if (ctx.measureText(str).width <= max) return str; while (str.length > 1 && ctx.measureText(str + '…').width > max) str = str.slice(0, -1); return str + '…'; };
    const card = (x, y, n, d, gold, a = 1) => { ctx.globalAlpha = a; ctx.fillStyle = gold ? 'rgba(216,180,106,.08)' : 'rgba(255,255,255,.035)'; ctx.strokeStyle = rgba(gold ? GOLD : INK, gold ? .7 : .18); ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, colw, cardh, 6) : ctx.rect(x, y, colw, cardh); ctx.fill(); ctx.stroke();
      ctx.fillStyle = rgba(INK, .85); if (nar) ctx.fillText(fit(n.split(' ').pop(), colw - ip * 2), x + ip, y + cardh / 2); else { ctx.fillText(n, x + 12, y + cardh * .36); ctx.fillStyle = rgba(INK, .45); ctx.fillText(d, x + 12, y + cardh * .68); } ctx.globalAlpha = 1; };
    st.forEach((s, c) => { const x = pad + c * (colw + pad); ctx.fillStyle = rgba(c === 3 ? GOLD : INK, c === 3 ? .9 : .55); ctx.fillText(nar ? fit(s.toUpperCase(), colw) : s.toUpperCase(), x, h * .1); ctx.strokeStyle = rgba(INK, .1); ctx.beginPath(); ctx.moveTo(x, h * .14); ctx.lineTo(x + colw, h * .14); ctx.stroke(); });
    fixed.forEach((list, c) => list.forEach(([n, d], r) => card(pad + c * (colw + pad), top + r * (cardh + gap), n, d, false)));
    const per = 2.4, L = per * 4 + 1.2, tt = t % L, stage = Math.min(3, Math.floor(tt / per)), ph = Math.min(1, (tt - stage * per) / .7), e = 1 - Math.pow(1 - ph, 3);
    const xOf = (c) => pad + c * (colw + pad), yOf = (c) => top + fixed[c].length * (cardh + gap);
    const from = Math.max(0, stage - 1), x = stage === 0 ? xOf(0) : xOf(from) + (xOf(stage) - xOf(from)) * e, y = stage === 0 ? yOf(0) : yOf(from) + (yOf(stage) - yOf(from)) * e;
    const a = stage === 0 ? Math.min(1, tt / .5) : tt > L - .6 ? (L - tt) / .6 : 1;
    card(x, y, 'M. Alvarez', '3 bd · Oak St', stage === 3 && ph > .6, a);
    const ev = ['12 MLS listings matched', 'Message sent to client', 'Offer form filled', 'Deal closed'][stage];
    ctx.globalAlpha = a * Math.min(1, ph * 1.6); ctx.fillStyle = rgba(stage === 3 ? GOLD : INK, .7); if (nar) ctx.fillText(fit('› ' + ev, w - pad * 2), pad, h * .9); else ctx.fillText('› ' + ev, xOf(stage), y + cardh + 18); ctx.globalAlpha = 1;
  },
};
export function mountViz(canvas, kind) {
  const ctx = canvas.getContext('2d'); let raf = 0, vis = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function frame(now) {
    const dpr = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    (KINDS[kind] || KINDS.grid)(ctx, w, h, reduced ? 2 : now / 1000);
    if (vis && !reduced) raf = requestAnimationFrame(frame);
  }
  new IntersectionObserver((es) => { vis = es[0].isIntersecting; cancelAnimationFrame(raf); if (vis) raf = requestAnimationFrame(frame); }).observe(canvas);
  requestAnimationFrame(frame);
}
