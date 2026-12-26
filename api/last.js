// GET /api/last: last Spotify track for the Music tile. Needs CLIENT_ID, CLIENT_SECRET, REFRESH_TOKEN in Vercel env vars.
// Generic errors, cached 5 min, so an outage doesn't cost two Spotify calls per page view.
function fail(res, status = 502) {
  res.setHeader('Cache-Control', 's-maxage=300');
  res.status(status).json({ error: 'unavailable' });
}

module.exports = async function (req, res) {
  const { CLIENT_ID, CLIENT_SECRET, REFRESH_TOKEN } = process.env;
  if (!CLIENT_ID || !CLIENT_SECRET || !REFRESH_TOKEN) {
    fail(res, 503);
    return;
  }

  try {
    const basic = Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64');
    const tokenRes = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: REFRESH_TOKEN }),
    });
    const token = await tokenRes.json();
    if (!tokenRes.ok) { fail(res); return; }

    const r = await fetch('https://api.spotify.com/v1/me/player/recently-played?limit=1', {
      headers: { Authorization: `Bearer ${token.access_token}` },
    });
    const data = await r.json();
    if (!r.ok) { fail(res); return; }

    const item = data?.items?.[0];
    const t = item?.track;
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=3600');
    res.json(
      t
        ? {
            name: t.name,
            artists: t.artists.map((a) => a.name).join(', '),
            url: t.external_urls.spotify,
          }
        : null
    );
  } catch (err) {
    fail(res);
  }
};
