// ============================================================
//  Calendars for the Schedule panel (used by src/setupProxy.js)
//
//  Sources:
//   - Apple iCloud, over CalDAV, with an Apple ID + app-specific password
//   - Google Calendar (or any iCal link) via its secret iCal address
//
//  Plain Node, so it works on macOS and Windows. Connection details are saved
//  in ~/.lifeos/calendar.json (readable only by you, outside the project) and
//  are never sent to the browser.
// ============================================================
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { DAVClient } = require('tsdav');
const icalModule = require('ical.js');

const ICAL = icalModule.default || icalModule;

const { DATA_DIR, display } = require('./paths');

const CONFIG_DIR = DATA_DIR;
const CONFIG_FILE = path.join(CONFIG_DIR, 'calendar.json');
const ICLOUD_URL = 'https://caldav.icloud.com';
const CACHE_MS = 3 * 60 * 1000;

// Colours for calendars that don't bring their own (iCal links)
const PALETTE = ['#4f46e5', '#0d9488', '#db2777', '#ea580c', '#2563eb', '#65a30d', '#9333ea', '#ca8a04'];

// ── Config file ─────────────────────────────────────────────

function readConfig() {
  try {
    const c = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    return { apple: c.apple || null, links: Array.isArray(c.links) ? c.links : [] };
  } catch {
    return { apple: null, links: [] };
  }
}

function writeConfig(config) {
  fs.mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  const tmp = `${CONFIG_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(config, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, CONFIG_FILE);
  try { fs.chmodSync(CONFIG_FILE, 0o600); } catch { /* not supported on Windows */ }
  clearCaches();
}

const idFor = (text) => crypto.createHash('sha256').update(text).digest('hex').slice(0, 12);

// Where details are saved, written the way people on this system expect
const SAVED_IN = display(DATA_DIR);

// What the browser is allowed to see: names, colours and choices, no secrets
function status() {
  const { apple, links } = readConfig();
  return {
    savedIn: SAVED_IN,
    apple: apple && {
      email: apple.email,
      calendars: apple.calendars.map(({ id, name, color, selected }) => ({ id, name, color, selected })),
    },
    links: links.map(({ id, name, color, selected }) => ({ id, name, color, selected })),
  };
}

// ── Apple iCloud (CalDAV) ───────────────────────────────────

let appleClient = null; // { key, client, at }

async function appleLogin(email, password) {
  const client = new DAVClient({
    serverUrl: ICLOUD_URL,
    credentials: { username: email, password },
    authMethod: 'Basic',
    defaultAccountType: 'caldav',
  });
  try {
    await client.login();
  } catch (err) {
    const text = String(err && err.message);
    if (/401|unauthori[sz]ed|invalid credentials/i.test(text)) {
      throw new Error("Apple didn't accept that Apple ID and app-specific password.");
    }
    throw new Error(`Couldn't reach iCloud: ${text}`);
  }
  return client;
}

async function appleClientFor(apple) {
  const key = `${apple.email}:${apple.password}`;
  if (appleClient && appleClient.key === key && Date.now() - appleClient.at < 10 * 60 * 1000) return appleClient.client;
  const client = await appleLogin(apple.email, apple.password);
  appleClient = { key, client, at: Date.now() };
  return client;
}

const nameOf = (cal) => (typeof cal.displayName === 'string' && cal.displayName.trim()) || 'Untitled';
// iCloud colours look like "#1BADF8FF"; keep the "#RRGGBB" part
const colourOf = (cal, i) =>
  (typeof cal.calendarColor === 'string' && /^#[0-9a-f]{6}/i.test(cal.calendarColor) && cal.calendarColor.slice(0, 7)) ||
  PALETTE[i % PALETTE.length];

// Log in, list the calendars that hold events, and save. Re-connecting keeps
// earlier choices of which calendars to show.
async function connectApple(email, password) {
  email = String(email || '').trim();
  password = String(password || '').replace(/\s+/g, ''); // app-specific passwords are often pasted with spaces
  if (!email || !password) throw new Error('Enter your Apple ID email and app-specific password.');

  const client = await appleLogin(email, password);
  const found = await client.fetchCalendars();
  const config = readConfig();
  const before = new Map((config.apple?.calendars || []).map(c => [c.url, c.selected]));
  const calendars = found
    .filter(cal => !cal.components || cal.components.includes('VEVENT'))
    .map((cal, i) => ({
      id: idFor(cal.url),
      url: cal.url,
      name: nameOf(cal),
      color: colourOf(cal, i),
      selected: before.has(cal.url) ? before.get(cal.url) : true,
    }));
  writeConfig({ ...config, apple: { email, password, calendars } });
  appleClient = { key: `${email}:${password}`, client, at: Date.now() };
  return status();
}

async function appleEvents(apple, start, end) {
  const chosen = apple.calendars.filter(c => c.selected);
  if (!chosen.length) return [];
  const client = await appleClientFor(apple);
  const lists = await Promise.all(chosen.map(async cal => {
    const objects = await client.fetchCalendarObjects({
      calendar: { url: cal.url },
      timeRange: { start: start.toISOString(), end: end.toISOString() },
    });
    return objects.flatMap(o => (o.data ? eventsBetween(o.data, start, end, cal) : []));
  }));
  return lists.flat();
}

// ── iCal links (Google's secret address, Outlook, …) ────────

function normaliseLink(link) {
  let url = String(link || '').trim();
  if (url.startsWith('webcal://')) url = `https://${url.slice('webcal://'.length)}`;
  let parsed;
  try { parsed = new URL(url); } catch { throw new Error("That doesn't look like a calendar link."); }
  if (parsed.protocol !== 'https:') throw new Error('Calendar links need to start with https:// (or webcal://).');
  // Google's "Public address" only works if the whole calendar is made public;
  // the "Secret address" (…/private-…/basic.ics) works without that.
  if (parsed.hostname === 'calendar.google.com' && /\/public\/[^/]+\.ics$/.test(parsed.pathname)) {
    throw new Error('That\'s the Public address. Copy the "Secret address in iCal format" instead (just below it). There\'s no need to make your calendar public.');
  }
  return parsed.toString();
}

const icsCache = new Map(); // url → { at, text }
const MAX_ICS = 20 * 1024 * 1024;
const MAX_REDIRECTS = 5;

// Fetch a calendar link's text. Redirects are followed by hand so every step
// stays https (the address is a secret, and a calendar's site mustn't be able
// to send this computer to things on your own network over http).
async function download(url, fetchImpl = fetch) {
  const signal = AbortSignal.timeout(20 * 1000);
  let res;
  for (let hop = 0; ; hop++) {
    res = await fetchImpl(url, { headers: { Accept: 'text/calendar' }, redirect: 'manual', signal });
    const next = [301, 302, 303, 307, 308].includes(res.status) && res.headers.get('location');
    if (!next) break;
    await res.body?.cancel();
    if (hop === MAX_REDIRECTS) throw new Error('The calendar link redirects too many times.');
    url = new URL(next, url).toString();
    if (!url.startsWith('https://')) throw new Error('The calendar link leads to an address that isn\'t secure (https).');
  }
  if (!res.ok) throw new Error(`The calendar link returned an error (${res.status}).`);
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body ?? []) {
    size += chunk.length;
    if (size > MAX_ICS) throw new Error('That calendar is too big to load.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function fetchIcs(url, { fresh = false } = {}) {
  const hit = icsCache.get(url);
  if (!fresh && hit && Date.now() - hit.at < CACHE_MS) return hit.text;
  const text = await download(url);
  if (!text.includes('BEGIN:VCALENDAR')) throw new Error("That link didn't return a calendar.");
  icsCache.set(url, { at: Date.now(), text });
  return text;
}

async function addLink(link) {
  const url = normaliseLink(link);
  const config = readConfig();
  if (config.links.some(l => l.url === url)) throw new Error("That calendar's already added.");
  const text = await fetchIcs(url, { fresh: true });
  const name = (new ICAL.Component(ICAL.parse(text)).getFirstPropertyValue('x-wr-calname') || '').trim()
    || new URL(url).hostname.replace(/^www\./, '');
  const used = new Set([...(config.apple?.calendars || []), ...config.links].map(c => c.color));
  const color = PALETTE.find(c => !used.has(c)) || PALETTE[config.links.length % PALETTE.length];
  config.links.push({ id: idFor(url), url, name, color, selected: true });
  writeConfig(config);
  return status();
}

// ── Choosing / removing ─────────────────────────────────────

function setSelected(id, selected) {
  const config = readConfig();
  for (const cal of [...(config.apple?.calendars || []), ...config.links]) {
    if (cal.id === id) cal.selected = Boolean(selected);
  }
  writeConfig(config);
  return status();
}

function removeLink(id) {
  const config = readConfig();
  config.links = config.links.filter(l => l.id !== id);
  writeConfig(config);
  return status();
}

function disconnectApple() {
  const config = readConfig();
  config.apple = null;
  appleClient = null;
  writeConfig(config);
  return status();
}

// ── Parsing and repeating events ────────────────────────────

// Every event (and repeat of an event) in `icsText` that overlaps start–end
function eventsBetween(icsText, start, end, cal) {
  let root;
  try {
    root = new ICAL.Component(ICAL.parse(icsText));
  } catch {
    return [];
  }
  for (const tz of root.getAllSubcomponents('vtimezone')) {
    try { ICAL.TimezoneService.register(tz); } catch { /* already known */ }
  }

  // Group moved/changed single repeats with the event they belong to
  const masters = new Map();
  const loose = [];
  for (const vevent of root.getAllSubcomponents('vevent')) {
    const event = new ICAL.Event(vevent);
    if (event.isRecurrenceException()) loose.push(event);
    else masters.set(event.uid, event);
  }
  for (const exception of loose) {
    const master = masters.get(exception.uid);
    if (master) master.relateException(exception);
    else masters.set(`${exception.uid}#${exception.recurrenceId}`, exception);
  }

  const out = [];
  const add = (item, startTime, endTime) => {
    const s = startTime.toJSDate();
    const e = endTime ? endTime.toJSDate() : s;
    const status = item.component.getFirstPropertyValue('status');
    if (String(status).toUpperCase() === 'CANCELLED') return;
    if (s < end && (e > start || (+e === +s && s >= start))) {
      out.push({
        id: `${cal.id}:${item.uid}:${s.toISOString()}`,
        title: item.summary || '(No title)',
        start: s.toISOString(),
        end: e.toISOString(),
        allDay: startTime.isDate,
        location: item.location || null,
        calendar: cal.name,
        color: cal.color,
      });
    }
  };

  for (const event of masters.values()) {
    if (!event.startDate) continue;
    if (!event.isRecurring()) {
      add(event, event.startDate, event.endDate);
      continue;
    }
    const it = event.iterator();
    for (let next = it.next(), n = 0; next && n < 20000; next = it.next(), n++) {
      const details = event.getOccurrenceDetails(next);
      if (details.startDate.toJSDate() >= end) break;
      add(details.item, details.startDate, details.endDate);
    }
  }
  return out;
}

// ── Events for a range of days ──────────────────────────────

const rangeCache = new Map(); // "YYYY-MM-DD+N" → { at, result }
function clearCaches() { rangeCache.clear(); icsCache.clear(); }

// From local midnight on `day` ("YYYY-MM-DD", this computer's time) for `days` days
async function eventsFor(day, { days = 1, fresh = false } = {}) {
  const key = `${day}+${days}`;
  const hit = rangeCache.get(key);
  if (!fresh && hit && Date.now() - hit.at < CACHE_MS) return hit.result;

  const [y, m, d] = day.split('-').map(Number);
  const start = new Date(y, m - 1, d);
  const end = new Date(y, m - 1, d + days);
  const { apple, links } = readConfig();

  const errors = [];
  const jobs = [];
  if (apple) {
    jobs.push(appleEvents(apple, start, end).catch(err => { errors.push(`iCloud: ${err.message}`); return []; }));
  }
  for (const link of links.filter(l => l.selected)) {
    jobs.push(fetchIcs(link.url)
      .then(text => eventsBetween(text, start, end, link))
      .catch(err => { errors.push(`${link.name}: ${err.message}`); return []; }));
  }

  const events = (await Promise.all(jobs)).flat()
    .sort((a, b) => (b.allDay - a.allDay) || a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
  const result = { day, days, events, errors, fetchedAt: new Date().toISOString() };
  if (!errors.length) rangeCache.set(key, { at: Date.now(), result });
  return result;
}

module.exports = {
  status, connectApple, disconnectApple, addLink, removeLink, setSelected, eventsFor,
  eventsBetween, normaliseLink, download, // exported for tests
  CONFIG_FILE,
};
