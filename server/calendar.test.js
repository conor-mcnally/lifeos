// @vitest-environment node
import { createRequire } from 'node:module';

const { eventsBetween } = createRequire(import.meta.url)('./calendar.js');

const ics = [
  'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:test',
  'BEGIN:VEVENT', 'UID:standup', 'SUMMARY:Standup', 'DTSTART:20261006T093000', 'DTEND:20261006T094500',
  'RRULE:FREQ=WEEKLY;BYDAY=TU', 'EXDATE:20261215T093000', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:standup', 'RECURRENCE-ID:20261208T093000', 'SUMMARY:Standup (moved)',
  'DTSTART:20261208T110000', 'DTEND:20261208T111500', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:allday', 'SUMMARY:Birthday', 'DTSTART;VALUE=DATE:20261208', 'DTEND;VALUE=DATE:20261209', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:x', 'SUMMARY:Cancelled', 'STATUS:CANCELLED', 'DTSTART:20261208T150000', 'DTEND:20261208T160000', 'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n');
const cal = { id: 'c', name: 'Test', color: '#123456' };
const day = (d) => [new Date(2026, 11, d), new Date(2026, 11, d + 1)];
const titles = (d) => eventsBetween(ics, ...day(d), cal).map(e => e.title).sort();

test('repeats, moved and skipped repeats, all-day, cancelled', () => {
  expect(titles(1)).toEqual(['Standup']);
  expect(titles(8)).toEqual(['Birthday', 'Standup (moved)']);
  expect(titles(15)).toEqual([]);
  expect(eventsBetween('junk', ...day(8), cal)).toEqual([]);
});

test('links: webcal is rewritten, Google public addresses are refused', () => {
  const { normaliseLink } = createRequire(import.meta.url)('./calendar.js');
  expect(normaliseLink('webcal://example.com/a.ics')).toBe('https://example.com/a.ics');
  const google = 'https://calendar.google.com/calendar/ical/someone%40gmail.com';
  expect(normaliseLink(`${google}/private-abc123/basic.ics`)).toBe(`${google}/private-abc123/basic.ics`);
  expect(() => normaliseLink(`${google}/public/basic.ics`)).toThrow(/Secret address/);
});

test('links: redirects are followed over https only, and size is limited', async () => {
  const { download } = createRequire(import.meta.url)('./calendar.js');
  const site = (pages) => async (url) => {
    const page = pages[url];
    return page.to ? new Response(null, { status: 302, headers: { location: page.to } }) : new Response(page.body, { status: 200 });
  };
  expect(await download('https://a.com/x', site({ 'https://a.com/x': { to: '/y' }, 'https://a.com/y': { body: 'caf\u00e9' } }))).toBe('caf\u00e9');
  await expect(download('https://a.com/x', site({ 'https://a.com/x': { to: 'http://192.168.1.1/' } }))).rejects.toThrow(/isn't secure/);
  await expect(download('https://a.com/x', site({ 'https://a.com/x': { to: '/x' } }))).rejects.toThrow(/too many/);
  await expect(download('https://a.com/x', site({ 'https://a.com/x': { body: new Uint8Array(21 * 1024 * 1024) } }))).rejects.toThrow(/too big/);
});
