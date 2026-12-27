// Preview only (?looks): click through the Adam and robot dot looks live.
// Sits under the spark cursor (z 100), which replaces the system cursor.
const SETS = {
  adam: ['Now', 'More lit', 'More colour', 'Lit + colour', 'Half colour, no extra light'],
  god: ['Now', 'Shadows', 'More lit', 'Warm + gold', 'Softer shadows'],
};
export default function looks({ adam, god, redraw, toName }) {
  const fig = { adam, god }, q = new URLSearchParams(location.search), pick = {};
  const box = document.createElement('div'); box.className = 'looks';
  box.innerHTML = `<style>
    .looks,.looks *{all:unset;box-sizing:border-box}.looks style{display:none}
    .looks{position:fixed;left:12px;bottom:12px;z-index:90;display:grid;gap:6px;padding:8px 10px;border-radius:12px;
      background:rgba(13,12,11,.78);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(244,239,230,.14);
      font:11px/1 ui-monospace,Menlo,monospace;color:#f4efe6}
    .looks .lk{display:flex;align-items:center;gap:5px}.looks b{width:40px;opacity:.7}
    .looks button{cursor:pointer;width:24px;height:24px;display:grid;place-items:center;border:1px solid rgba(244,239,230,.28);border-radius:50%}
    .looks button[aria-pressed=true]{border-color:#d8b46a;color:#d8b46a}
    .looks .nm{opacity:.75;padding-left:4px;min-width:84px}
    .looks .go{width:auto;height:auto;padding:6px 10px;border-radius:999px;border-style:dashed;text-align:center}
    @media (max-width:700px){.looks{top:64px;bottom:auto;left:8px}}</style>`;
  const cache = {};
  const load = (src) => cache[src] || (cache[src] = new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; }));
  async function set(k, i) {
    const im = await load(`assets/looks/${k}_${'abcde'[i]}.png`), t = fig[k].mat.uniforms.uDot.value;
    t.image = im; t.needsUpdate = true; pick[k] = i; redraw();
    box.querySelectorAll(`[data-k=${k}] button[data-i]`).forEach((b) => b.setAttribute('aria-pressed', +b.dataset.i === i));
    box.querySelector(`[data-k=${k}] .nm`).textContent = SETS[k][i];
    const u = new URL(location.href); u.searchParams.set(k === 'god' ? 'robot' : 'adam', 'abcde'[i]); history.replaceState(null, '', u);
  }
  for (const k of ['adam', 'god']) {
    const row = document.createElement('div'); row.className = 'lk'; row.dataset.k = k;
    row.innerHTML = `<b>${k === 'god' ? 'Robot' : 'Adam'}</b>` + 'ABCDE'.split('').map((L, i) => `<button type="button" data-i="${i}" aria-label="${SETS[k][i]}">${L}</button>`).join('') + '<span class="nm"></span>';
    row.addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (b) set(k, +b.dataset.i); });
    box.append(row);
  }
  const go = document.createElement('button'); go.type = 'button'; go.className = 'go'; go.textContent = 'Jump to the name'; go.addEventListener('click', toName);
  box.append(go); document.body.append(box);
  set('adam', Math.max(0, 'abcde'.indexOf(q.get('adam') || 'a'))); set('god', Math.max(0, 'abcde'.indexOf(q.get('robot') || 'a')));
}
