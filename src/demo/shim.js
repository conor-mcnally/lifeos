// The live demo (the product page's "Try it"): the dashboard running in the
// browser with no local server. This stands in for it: the dashboard's own
// requests (/state, /garmin…, /strava…, /spotify…) are answered from a
// made-up dashboard (data.js); anything else, like the weather, goes out as
// normal. Changes are kept in this browser tab only.
import { makeDemo } from './data';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const NOT_HERE = 'This is a demo with made-up data. Download LifeOS to connect your own.';

export function installDemo() {
  const demo = makeDemo(new Date());
  // A fresh dashboard every visit (and nothing left over from a real one)
  try {
    localStorage.setItem('lifeos', JSON.stringify(demo.record));
  } catch { /* storage blocked: the demo still runs, it just won't remember */ }

  const routes = {
    'GET /state': () => json({ error: 'Nothing saved yet' }, 404),
    'POST /state': () => json({ ok: true, savedAt: new Date().toISOString() }),

    'GET /garmin.json': () => json(demo.garmin.today),
    'GET /garmin/status': () => json({ installed: true, connected: true, account: 'Alex', platform: 'mac' }),
    'GET /garmin/history': () => json(demo.garmin.history),
    'POST /garmin/sync': () => json({ ok: true }),

    'GET /calendar/status': () => json({ apple: null, links: [] }),

    'GET /strava/status': () => json({ hasApp: true, clientId: 'demo', connected: true, athlete: { id: 1, name: 'Alex' }, syncedAt: demo.strava.syncedAt }),
    'GET /strava/activities': () => json(demo.strava),
    'POST /strava/sync': () => json({ ok: true, count: demo.strava.activities.length }),

    'GET /spotify/status': () => json({ hasApp: true, clientId: 'demo', connected: true, user: { id: 'alex', name: 'Alex' }, syncedAt: demo.spotify.syncedAt }),
    'GET /spotify/data': () => json({ syncedAt: demo.spotify.syncedAt, plays: demo.spotify.plays, top: demo.spotify.top }),
    'GET /spotify/now': () => json(demo.spotify.nowPlaying()),
    'POST /spotify/sync': () => json({ ok: true, added: 0, plays: demo.spotify.plays.length }),

    'GET /mail/status': () => json({ providers: { gmail: { name: 'Gmail', hasApp: true, clientId: 'demo' }, outlook: { name: 'Outlook', hasApp: true, clientId: 'demo' } }, accounts: demo.mail.accounts.map(({ messages, unread, ...a }) => a) }),
    'GET /mail/data': () => json(demo.mail),
    'POST /mail/sync': () => json({ ok: true, accounts: Object.fromEntries(demo.mail.accounts.map(a => [a.id, { ok: true, unread: a.unread }])) }),

    'GET /app/info': () => json({ error: 'Not the desktop app' }, 404),
  };

  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    // Only the dashboard's own paths ("/state"), never other sites
    if (!url.startsWith('/') || url.startsWith('//')) return realFetch(input, init);
    const method = (init.method || 'GET').toUpperCase();
    const path = url.split('?')[0];
    const route = routes[`${method} ${path}`];
    if (route) return route();
    // Connecting accounts, backups, streaks…: not in a demo
    return json({ error: NOT_HERE }, method === 'GET' ? 404 : 400);
  };
}
