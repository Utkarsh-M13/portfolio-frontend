// POST /api/visit: how far one page visit got, sent by js/visit.js when the tab is hidden or closed.
// Forwards to the Supabase "visit" function; no IPs or cookies are stored. The owner's marked browsers are skipped.
const { fromSite, fnHeaders, ipOf } = require('./_lib/guard');
const STORE = 'https://cbsuqspirdbuiuhdkpsp.supabase.co/functions/v1/visit';

// best effort per instance; the database also caps the total rate
const seen = new Map();
function tooMany(ip) {
  const now = Date.now(), list = (seen.get(ip) || []).filter((t) => now - t < 10 * 60e3);
  list.push(now); seen.set(ip, list);
  return list.length > 60;
}

module.exports = async function (req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ ok: false }); return; }
  if (!fromSite(req)) { res.status(403).json({ ok: false }); return; }
  // the owner's own browsers (marked by /api/me) aren't counted
  if (/(?:^|;\s*)um_me=1(?:;|$)/.test(String(req.headers.cookie || ''))) { res.status(204).end(); return; }
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body) || body.ping) { res.status(400).json({ ok: false }); return; }
  // a visit report is a few hundred bytes; anything big is not from the site
  if (JSON.stringify(body).length > 4000) { res.status(413).json({ ok: false }); return; }
  if (tooMany(ipOf(req))) { res.status(429).json({ ok: false }); return; }
  const ok = await fetch(STORE, { method: 'POST', signal: AbortSignal.timeout(5000), headers: fnHeaders(), body: JSON.stringify(body) })
    .then((r) => r.ok, () => false);
  res.status(ok ? 200 : 502).json({ ok });
};
