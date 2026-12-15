// ============================================================
//  Who may talk to the local server, and what its pages may do.
//
//  The server only listens on this computer, but that alone doesn't keep
//  websites out: your own browser can reach it on their behalf. So:
//
//    Host             must be this computer. A website can point its own
//                     domain at 127.0.0.1 ("DNS rebinding") and would then
//                     count as the same site; the Host header gives it away.
//    Origin and       must be the dashboard's own page, not another site or
//    Sec-Fetch-Site   another local app. The exception is the page a service
//                     sends you back to after you approve it (/…/callback).
//    X-Requested-With on anything that changes something. Other sites can't
//                     send it without asking first, and they're never allowed.
// ============================================================
const crypto = require('crypto');

const LOCAL_ADDRESS = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/i;

// Why a request is refused: { status, error }, or null if it's fine
function refusal(req, { fromOtherSites = false } = {}) {
  const here = { status: 403, error: 'This is only available on this computer' };
  const host = String(req.headers.host ?? '');
  if (!LOCAL_ADDRESS.has(req.socket.remoteAddress) || !LOCAL_HOST.test(host)) return here;
  if (!fromOtherSites) {
    const { origin, 'sec-fetch-site': site } = req.headers;
    if (origin !== undefined && origin.toLowerCase() !== `http://${host.toLowerCase()}`) return here;
    // "none" is you typing the address; old browsers don't send it at all
    if (site !== undefined && site !== 'same-origin' && site !== 'none') return here;
  }
  if (!['GET', 'HEAD'].includes(req.method) && req.headers['x-requested-with'] !== 'lifeos') return { status: 400, error: 'Bad request' };
  return null;
}

// For use at the top of a route: false (and answered) if it's refused
function guard(req, res, options) {
  const no = refusal(req, options);
  if (no) res.status(no.status).json({ error: no.error });
  return !no;
}

// Every page and answer: can't be shown inside another site's page (where a
// click could be tricked out of you), and is only ever what it says it is
function safeHeaders(req, res, next) {
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
}

// The built dashboard's content policy: only its own scripts run, and it only
// talks to the local server and the weather service. `html` is dist/index.html;
// its small inline script (the theme) is allowed by its fingerprint.
// Pictures can be any https address: Spotify's covers come from several.
function contentPolicy(html) {
  const inline = [...html.replace(/\r\n?/g, '\n').matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map(([, code]) => `'sha256-${crypto.createHash('sha256').update(code).digest('base64')}'`);
  return [
    "default-src 'none'",
    ["script-src 'self'", ...inline].join(' '),
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https://api.open-meteo.com https://geocoding-api.open-meteo.com",
    "form-action 'self'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
}

// Web addresses only: anything else handed to the system could open a file or
// start a program
function isWebUrl(url) {
  try { return ['https:', 'http:'].includes(new URL(url).protocol); } catch { return false; }
}

module.exports = { refusal, guard, safeHeaders, contentPolicy, isWebUrl };
