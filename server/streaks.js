// Streaks from other apps, for the Habits panel. Both use public profile
// data: no login, only the username you enter is sent.
//
//   Duolingo   its own streak count, with the day it started and the last
//              day you practised (www.duolingo.com/2017-06-30/users)
//   Chess.com  it has no public streak, so this counts the days in a row
//              you finished a game, from your public game archives
//              (api.chess.com/pub/player/…/games)
//
// Days are this computer's local dates, like everything else in the app.
// Answers are kept for 10 minutes so the dashboard doesn't hammer either site.

const CACHE_MS = 10 * 60 * 1000;
const TIMEOUT_MS = 15 * 1000;
const MAX_MONTHS = 36; // how far back a chess streak is followed
const UA = 'LifeOS personal dashboard';

const pad = n => String(n).padStart(2, '0');
const dateKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return dateKey(new Date(y, m - 1, d + n));
}

// Usernames: letters, numbers, _ and - (both sites' rules fit inside this)
function cleanUsername(name) {
  const s = String(name ?? '').trim();
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(s)) throw new Error('Enter a valid username');
  return s;
}

async function getJson(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`The site answered with an error (${res.status})`);
  return res.json();
}

// ── Duolingo ───────────────────────────────────────────────

// { username, streak, start, end }: `end` is the last day practised. A
// broken streak comes back as streak 0.
async function duolingo(username) {
  const data = await getJson(`https://www.duolingo.com/2017-06-30/users?username=${encodeURIComponent(username)}`);
  const user = data?.users?.[0];
  if (!user) throw new Error(`No Duolingo user called ${username}`);
  const current = user.streakData?.currentStreak;
  return {
    username: user.username || username,
    streak: current?.length ?? user.streak ?? 0,
    start: current?.startDate ?? null,
    end: current?.endDate ?? null,
  };
}

// ── Chess.com ──────────────────────────────────────────────

// Local dates of finished games, newest first, no repeats
function gameDays(games) {
  const days = new Set();
  for (const g of games ?? []) if (g.end_time) days.add(dateKey(new Date(g.end_time * 1000)));
  return [...days].sort().reverse();
}

// The run of days in a row ending today or yesterday, newest first
function currentRun(days, today) {
  const set = new Set(days);
  let day = set.has(today) ? today : addDays(today, -1);
  const run = [];
  while (set.has(day)) { run.push(day); day = addDays(day, -1); }
  return run;
}

// { username, days }: the days in the current run, plus any other days
// played in the last two weeks (for the day dots)
async function chess(username, now = new Date()) {
  const archive = await getJson(`https://api.chess.com/pub/player/${encodeURIComponent(username.toLowerCase())}/games/archives`);
  if (!archive) throw new Error(`No Chess.com user called ${username}`);
  const months = (archive.archives ?? []).slice().reverse(); // newest first
  const today = dateKey(now);

  let days = [];
  let run = [];
  for (const url of months.slice(0, MAX_MONTHS)) {
    if (!String(url).startsWith('https://api.chess.com/')) break; // only ever Chess.com itself
    const month = await getJson(url);
    days = [...days, ...gameDays(month?.games)];
    run = currentRun(days, today);
    // Keep going back only while the run reaches the start of this month
    const first = /\/(\d{4})\/(\d{2})$/.exec(url);
    if (!run.length || !first || run[run.length - 1] !== `${first[1]}-${first[2]}-01`) break;
  }
  const twoWeeksAgo = addDays(today, -14);
  return {
    username,
    days: [...new Set([...run, ...days.filter(d => d >= twoWeeksAgo)])].sort(),
  };
}

// ── Cache ──────────────────────────────────────────────────

const SERVICES = { duolingo, chess };
const cache = new Map(); // "service:username" → { at, value } or { pending }

async function streakFor(service, name, { fresh = false } = {}) {
  const fn = SERVICES[service];
  if (!fn) throw new Error('Unknown service');
  const username = cleanUsername(name);
  const key = `${service}:${username.toLowerCase()}`;
  const hit = cache.get(key);
  if (hit?.pending) return hit.pending;
  if (!fresh && hit?.value && Date.now() - hit.at < CACHE_MS) return hit.value;
  const pending = fn(username)
    .then(value => { cache.set(key, { at: Date.now(), value }); return value; })
    .catch(err => {
      cache.delete(key);
      throw err.name === 'TimeoutError' || err.name === 'TypeError'
        ? new Error(`Couldn't reach ${service === 'chess' ? 'Chess.com' : 'Duolingo'}. Check your connection.`)
        : err;
    });
  cache.set(key, { ...hit, pending });
  return pending;
}

module.exports = { streakFor, gameDays, currentRun, cleanUsername };
