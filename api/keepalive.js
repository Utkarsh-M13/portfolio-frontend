// GET /api/keepalive, run once a day by Vercel Cron: one tiny database read, because Supabase
// pauses free projects after about a week of little activity and the feedback box would stop saving.
const STORE = 'https://cbsuqspirdbuiuhdkpsp.supabase.co/functions/v1/visit';

module.exports = async function (req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const ok = await fetch(STORE, { method: 'POST', signal: AbortSignal.timeout(8000), headers: { 'Content-Type': 'application/json' }, body: '{"ping":true}' })
    .then((r) => r.ok, () => false);
  res.status(ok ? 200 : 502).json({ ok });
};
