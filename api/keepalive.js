// GET /api/keepalive, run once a day by Vercel Cron: one tiny database read, because Supabase
// pauses free projects after about a week of little activity and the feedback box would stop saving.
// With CRON_SECRET set in Vercel, Vercel's cron sends it and nobody else can run this.
const { fnHeaders } = require('./_lib/guard');
const STORE = 'https://cbsuqspirdbuiuhdkpsp.supabase.co/functions/v1/visit';

module.exports = async function (req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (process.env.CRON_SECRET && req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) { res.status(401).json({ ok: false }); return; }
  const ok = await fetch(STORE, { method: 'POST', signal: AbortSignal.timeout(8000), headers: fnHeaders(), body: '{"ping":true}' })
    .then((r) => r.ok, () => false);
  res.status(ok ? 200 : 502).json({ ok });
};
