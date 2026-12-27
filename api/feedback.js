// POST /api/feedback: saves a visitor's note in Supabase, then emails it to me through Resend.
// Needs RESEND_API_KEY (and SITE_FN_KEY once the functions require it) in Vercel env vars.
const { fromSite, fnHeaders, ipOf } = require('./_lib/guard');
const STORE = 'https://cbsuqspirdbuiuhdkpsp.supabase.co/functions/v1/feedback';
const TO = 'utkarsh.majithia13@gmail.com';
// one @, no commas/semicolons/brackets, no empty labels: Resend rejects those as reply_to
const EMAIL_RE = /^[^\s@,;<>()"]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i;

// Best effort per instance; the database also caps the total rate.
const seen = new Map();
function tooMany(ip) {
  const now = Date.now(), list = (seen.get(ip) || []).filter((t) => now - t < 10 * 60e3);
  list.push(now); seen.set(ip, list);
  return list.length > 5;
}

function mail(message, email, withReplyTo) {
  return fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(6000),
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: 'Site feedback <onboarding@resend.dev>',
      to: [TO],
      ...(email && withReplyTo ? { reply_to: email } : {}),
      subject: 'New feedback on utkarsh-dev.com',
      text: `${message}\n\n${email ? `From: ${email}` : 'No email left.'}`,
    }),
  }).then((r) => r.status, () => 0);
}

module.exports = async function (req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ ok: false }); return; }
  if (!fromSite(req)) { res.status(403).json({ ok: false }); return; }
  const body = typeof req.body === 'object' && req.body ? req.body : {};
  // Hidden field: people leave it empty, bots fill it. Pretend it worked.
  if (body.website) { res.status(200).json({ ok: true }); return; }
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  if (!message || message.length > 2000) { res.status(400).json({ ok: false, error: 'message' }); return; }
  if (email && (email.length > 200 || !EMAIL_RE.test(email))) { res.status(400).json({ ok: false, error: 'email' }); return; }
  if (tooMany(ipOf(req))) { res.status(429).json({ ok: false, error: 'busy' }); return; }

  // Save first (6 s limit, a paused database can hang). If the database's flood cap said no,
  // don't email either, so a flood can't fill my inbox or use up the email quota.
  const st = await fetch(STORE, { method: 'POST', signal: AbortSignal.timeout(6000), headers: fnHeaders(), body: JSON.stringify({ message, email: email || null }) })
    .then((r) => r.status, () => 0);
  if (st === 429) { res.status(429).json({ ok: false, error: 'busy' }); return; }
  let mailed = false;
  if (process.env.RESEND_API_KEY) {
    let m = await mail(message, email, true);
    if (m === 422 && email) m = await mail(message, email, false); // address in the text instead
    mailed = m >= 200 && m < 300;
  }
  if (st === 200 || mailed) res.status(200).json({ ok: true });
  else res.status(502).json({ ok: false, error: 'unavailable' });
};
