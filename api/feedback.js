// POST /api/feedback: saves a visitor's note in Supabase and emails it to me through Resend.
// Needs RESEND_API_KEY in Vercel env vars. "ok" only when the note was kept in at least one of the two.
const STORE = 'https://cbsuqspirdbuiuhdkpsp.supabase.co/functions/v1/feedback';
const TO = 'utkarsh.majithia13@gmail.com';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Best effort per instance; the database also caps the total rate.
const seen = new Map();
function tooMany(ip) {
  const now = Date.now(), list = (seen.get(ip) || []).filter((t) => now - t < 10 * 60e3);
  list.push(now); seen.set(ip, list);
  return list.length > 5;
}

module.exports = async function (req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ ok: false }); return; }
  const body = typeof req.body === 'object' && req.body ? req.body : {};
  // Hidden field: people leave it empty, bots fill it. Pretend it worked.
  if (body.website) { res.status(200).json({ ok: true }); return; }
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  if (!message || message.length > 2000) { res.status(400).json({ ok: false, error: 'message' }); return; }
  if (email && (email.length > 200 || !EMAIL_RE.test(email))) { res.status(400).json({ ok: false, error: 'email' }); return; }
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (tooMany(ip)) { res.status(429).json({ ok: false, error: 'busy' }); return; }

  const [stored, mailed] = await Promise.all([
    fetch(STORE, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message, email: email || null }) })
      .then((r) => r.ok, () => false),
    process.env.RESEND_API_KEY
      ? fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            from: 'Site feedback <onboarding@resend.dev>',
            to: [TO],
            ...(email ? { reply_to: email } : {}),
            subject: 'New feedback on utkarsh-dev.com',
            text: `${message}\n\n${email ? `From: ${email}` : 'No email left.'}`,
          }),
        }).then((r) => r.ok, () => false)
      : Promise.resolve(false),
  ]);
  if (stored || mailed) res.status(200).json({ ok: true });
  else res.status(502).json({ ok: false, error: 'unavailable' });
};
