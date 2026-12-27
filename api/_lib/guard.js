// Shared checks for the site's own write endpoints (feedback, visit).
const OWN = /^https:\/\/((www\.)?utkarsh-dev\.com|[a-z0-9-]+-utkarsh-majithias-projects-f0046f00\.vercel\.app)$/;

// Only the site's own pages may post. Browsers always send these headers, so another
// site can't make its visitors post here; JSON-only also forces a CORS preflight that fails.
function fromSite(req) {
  if (!String(req.headers['content-type'] || '').toLowerCase().startsWith('application/json')) return false;
  const fetchSite = req.headers['sec-fetch-site'];
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') return false;
  const origin = req.headers.origin;
  if (origin && !OWN.test(origin)) return false;
  return true;
}

// The Supabase functions reject calls without this key once SITE_KEY is set there.
function fnHeaders() {
  return { 'Content-Type': 'application/json', ...(process.env.SITE_FN_KEY ? { 'x-site-key': process.env.SITE_FN_KEY } : {}) };
}

function ipOf(req) {
  return String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
}

module.exports = { fromSite, fnHeaders, ipOf };
