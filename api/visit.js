// POST /api/visit: how far one page visit got, sent by js/visit.js when the tab is hidden or closed.
// Forwards to the Supabase "visit" function; no IPs or cookies are stored.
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
  let body = req.body;
  // sendBeacon may arrive as text
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = null; } }
  if (!body || typeof body !== 'object' || body.ping) { res.status(400).json({ ok: false }); return; }
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (tooMany(ip)) { res.status(429).json({ ok: false }); return; }
  const ok = await fetch(STORE, { method: 'POST', signal: AbortSignal.timeout(5000), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .then((r) => r.ok, () => false);
  res.status(ok ? 200 : 502).json({ ok });
};
