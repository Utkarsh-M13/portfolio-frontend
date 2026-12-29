// GET /api/me?k=<token>: marks this browser as the site owner's, so js/visit.js reports from it are
// dropped (api/visit.js). A server-set cookie, so Safari's 7-day limit on script storage doesn't clear it.
// The token only keeps the person who opens it out of the counts; it unlocks nothing.
const TOKEN = 'dvzxrhpr25';

module.exports = function (req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  const q = new URL(req.url, 'https://x').searchParams;
  if (q.get('k') !== TOKEN) { res.status(404).end(); return; }
  const off = q.has('off');
  res.setHeader('Set-Cookie', `um_me=${off ? '' : '1'}; Path=/; Max-Age=${off ? 0 : 400 * 86400}; Secure; HttpOnly; SameSite=Lax`);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${off ? 'Counted again' : 'Not counted'}</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#101010;color:#f4efe6;font:17px/1.5 system-ui,sans-serif;text-align:center;padding:24px">
<div><p style="font-size:22px;margin:0 0 8px">${off ? 'This browser counts as a visitor again.' : 'Done. Visits from this browser no longer count.'}</p>
<p style="color:rgba(244,239,230,.6);margin:0 0 24px">${off ? '' : 'Open this link once in every browser you use, in-app ones included.'}</p>
<a href="/" style="color:#d8b46a">Go to the site</a></div></body>`);
};
