// Subscriptions: each one by name, with how often it's charged. Kept in
// treasury.subscriptions (carried over every month) and added to the month's
// spending as a monthly cost:
//   { id, label, amount (positive, per charge), every: 'week' | '2weeks' | 'month' | '3months' | 'year' }
import { addDays, dateKey } from './time';

export const EVERY = [
  { id: 'week',    label: 'Weekly',         short: '/wk',  perMonth: 52 / 12 },
  { id: '2weeks',  label: 'Every 2 weeks',  short: '/2wk', perMonth: 26 / 12 },
  { id: 'month',   label: 'Monthly',        short: '/mo',  perMonth: 1 },
  { id: '3months', label: 'Every 3 months', short: '/3mo', perMonth: 1 / 3 },
  { id: 'year',    label: 'Yearly',         short: '/yr',  perMonth: 1 / 12 },
];
const BY_ID = Object.fromEntries(EVERY.map(e => [e.id, e]));
export const every = (sub) => BY_ID[sub.every] ?? BY_ID.month;

const pence = (n) => Math.round(n * 100) / 100;

// What a subscription costs a month (a weekly £5 is about £21.67)
export const monthly = (sub) => pence((Number(sub.amount) || 0) * every(sub).perMonth);

// All of them, a month (positive)
export const subscriptionsTotal = (subs) => pence((subs ?? []).reduce((s, x) => s + monthly(x), 0));

// The month's spending: expenses (negative) plus subscriptions
export const monthSpend = (treasury) =>
  pence(treasury.expenses.reduce((s, e) => s + e.amount, 0) - subscriptionsTotal(treasury.subscriptions));

// What happens to an expense when a new month starts:
//   once    one-off: just this month, then it's gone (it stays in that month's archive)
//   varies  every month but the amount changes: back to £0 (groceries)
//   fixed   the same every month: carried over as it is (rent)
// Saved as `once: true` or `fixed: true`; neither means varies.
export const KINDS = [
  { id: 'once',   label: 'One-off',        about: 'Just this month, then it goes (e.g. presents)' },
  { id: 'varies', label: 'Varies monthly', about: 'Every month, back to £0 when a month starts (e.g. groceries)' },
  { id: 'fixed',  label: 'Fixed monthly',  about: 'The same every month, carried over (e.g. rent)' },
];
export const kindOf = (expense) => (expense.once ? 'once' : expense.fixed ? 'fixed' : 'varies');
export function withKind(expense, kind) {
  const { once, ...rest } = expense;
  return { ...rest, fixed: kind === 'fixed', ...(kind === 'once' ? { once: true } : {}) };
}

// A new month: varying expenses go back to £0; fixed ones and subscriptions
// carry over. Either way, what went into last month's total is forgotten.
export const resetForNewMonth = ({ adds, ...expense }) => (expense.fixed ? expense : { ...expense, amount: 0 });

// Add to an expense's total, e.g. a quick shop on top of Groceries. Each
// addition is remembered ({ date, amount }) so you can see what went in.
export function addTo(expense, amount, date) {
  const base = expense.adds ? expense.adds : (expense.amount ? [{ date: null, amount: Math.abs(expense.amount) }] : []);
  return { ...expense, amount: Math.round((expense.amount - amount) * 100) / 100, adds: [...base, { date, amount }] };
}

// The expenses a new month starts with: one-offs gone, the rest reset or carried over
export const nextMonthExpenses = (expenses) => expenses.filter(e => !e.once).map(resetForNewMonth);

// Older data: subscriptions were one expense called "Subscriptions" (whose
// amount you totalled yourself). It becomes the subscriptions list, its total
// kept as "Not listed yet" until each one's added, so the month's numbers
// don't jump.
export function withSubscriptions(treasury, newId) {
  if (Array.isArray(treasury.subscriptions)) return treasury;
  const isSubs = (e) => /^\s*subscriptions?\s*$/i.test(e.label ?? '');
  const old = treasury.expenses.filter(isSubs);
  const subscriptions = old.flatMap(e => (Array.isArray(e.items)
    ? e.items.map(i => ({ id: i.id ?? newId(), label: i.label, amount: i.amount, every: i.yearly ? 'year' : 'month' }))
    : e.amount !== 0 ? [{ id: newId(), label: 'Not listed yet', amount: Math.abs(e.amount), every: 'month' }] : []));
  return {
    ...treasury,
    // (any other expense that listed items keeps just its total)
    expenses: treasury.expenses.filter(e => !isSubs(e)).map(({ items, ...e }) => e),
    subscriptions,
  };
}

// ── Payday ──────────────────────────────────────────────────
// When you're paid, saved as treasury.payday:
//   { rule: 'date', day: 25 }               the 25th (the Friday before, if it's a weekend)
//   { rule: 'lastWorking' }                 the last weekday of the month
//   { rule: 'lastWeekday', weekday: 4 }     the last Thursday (0 Sunday … 6 Saturday)
//   { rule: 'weekly', weekday: 3 }          every Wednesday
//   { rule: 'every', weeks: 2, from: '2026-12-04' }   every 2 weeks from a day you were paid
// With amounts: true (pay that changes each time), every payday gets its own
// row in Money to fill in. Amounts for days still to come are kept in
// treasury.expected, { '2026-12-23': 412.5 }, and become pay on the day.
// With amount: 400 (the same each time), that's added by itself on the day;
// treasury.expected then holds any payday that's different. paidTo is the
// last day dealt with, so one you remove doesn't come back.
export const PAYDAY_RULES = [
  { id: 'date',        label: 'Same date each month' },
  { id: 'lastWorking', label: 'Last working day of the month' },
  { id: 'lastWeekday', label: 'Last … of the month' },
  { id: 'weekly',      label: 'Every week' },
  { id: 'every',       label: 'Every few weeks' },
];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const atNoon = (y, m, d) => new Date(y, m, d, 12);
const toFriday = (d) => {
  const dow = d.getDay();
  if (dow === 6) d.setDate(d.getDate() - 1);
  if (dow === 0) d.setDate(d.getDate() - 2);
  return d;
};

// Payday in a given month (y, m), by the rule
function paydayIn(payday, y, m) {
  const last = new Date(y, m + 1, 0).getDate();
  if (payday.rule === 'date') return toFriday(atNoon(y, m, Math.min(Math.max(1, Number(payday.day) || 1), last)));
  if (payday.rule === 'lastWorking') return toFriday(atNoon(y, m, last));
  if (payday.rule === 'lastWeekday') {
    const d = atNoon(y, m, last);
    d.setDate(last - ((d.getDay() - (Number(payday.weekday) || 0) + 7) % 7));
    return d;
  }
  return null;
}

// The next payday on or after today (a Date at noon), or null if not set up
export function nextPayday(payday, today = new Date()) {
  if (!payday?.rule) return null;
  const start = atNoon(today.getFullYear(), today.getMonth(), today.getDate());
  if (payday.rule === 'weekly') {
    return atNoon(start.getFullYear(), start.getMonth(), start.getDate() + (((Number(payday.weekday) || 0) - start.getDay() + 7) % 7));
  }
  if (payday.rule === 'every') {
    const weeks = Math.max(1, Number(payday.weeks) || 1);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(payday.from ?? '')) return null;
    const [y, m, d] = payday.from.split('-').map(Number);
    const step = weeks * 7;
    const days = Math.round((start - atNoon(y, m - 1, d)) / 864e5);
    const ahead = days <= 0 ? 0 : Math.ceil(days / step) * step;
    return atNoon(y, m - 1, d + ahead);
  }
  for (let i = 0; i < 3; i++) {
    const d = paydayIn(payday, start.getFullYear(), start.getMonth() + i);
    if (d && d >= start) return d;
  }
  return null;
}

// Every payday from one day to another (both included): ["2026-12-02", …]
export function paydaysBetween(payday, first, last) {
  const days = [];
  for (let key = first; key <= last;) {
    const next = nextPayday(payday, new Date(`${key}T12:00:00`));
    if (!next || dateKey(next) > last) break;
    days.push(dateKey(next));
    key = addDays(dateKey(next), 1);
  }
  return days;
}

// Has this payday's pay been logged? (It can land a few days either side.)
export const isPaid = (pay, day) =>
  pay.some(p => p.source === 'Pay' && p.date >= addDays(day, -3) && p.date <= addDays(day, 3));

// Does each payday get a row in Money (and become pay on the day)?
export const tracksPay = (payday) => Boolean(payday?.amounts) || Number.isFinite(payday?.amount);

// What's expected on a payday: its own amount, or the usual one
export const expectedPay = (treasury, day) => treasury.expected?.[day] ?? treasury.payday?.amount;

// Expected amounts whose day has come (up to `today`) become pay, unless
// that payday's was logged by hand. Same object back if there are none.
// `closing`: the month's ending, so next month's first payday is dealt with
// too if its pay already landed in this one.
export function settleExpected(treasury, today, newId, { closing = false } = {}) {
  const { payday, expected = {}, pay } = treasury;
  const until = closing ? addDays(today, 3) : today;
  const usual = Number.isFinite(payday?.amount) && payday.paidTo ? paydaysBetween(payday, addDays(payday.paidTo, 1), until) : [];
  const done = [...new Set([...Object.keys(expected), ...usual])].sort()
    .filter(day => day <= today || (day <= until && isPaid(pay, day)));
  if (!done.length) return treasury;
  const arrived = done
    .filter(day => day.startsWith(treasury.month) && !isPaid(pay, day))
    .map(day => ({ id: newId(), date: day, amount: expectedPay(treasury, day), source: 'Pay' }));
  const { expected: _, ...rest } = treasury;
  const later = Object.entries(expected).filter(([day]) => !done.includes(day));
  return {
    ...rest,
    pay: [...pay, ...arrived],
    ...(payday?.paidTo ? { payday: { ...payday, paidTo: [payday.paidTo, done.at(-1)].sort().at(-1) } } : {}),
    ...(later.length ? { expected: Object.fromEntries(later) } : {}),
  };
}

// Change (or remove) the payday rule, from `today` on: a usual amount isn't
// added for paydays that have already been. Amounts set for single paydays
// stay where they still make sense.
export function withPayday(treasury, payday, today) {
  const { expected, payday: old, ...rest } = treasury;
  const fixed = Number.isFinite(payday?.amount);
  const keep = payday?.amounts || (fixed && Number.isFinite(old?.amount));
  const kept = Object.entries(expected ?? {}).filter(([day]) => keep && paydaysBetween(payday, day, day).length);
  const { paidTo, ...rule } = payday ?? {};
  const from = [addDays(today, -1), paidTo ?? ''].sort().at(-1);
  return {
    ...rest,
    ...(payday ? { payday: fixed ? { ...rule, paidTo: from } : rule } : {}),
    ...(kept.length ? { expected: Object.fromEntries(kept) } : {}),
  };
}

// Whole days from today to a date (0 = today)
export const daysUntil = (date, today = new Date()) =>
  Math.round((atNoon(date.getFullYear(), date.getMonth(), date.getDate()) - atNoon(today.getFullYear(), today.getMonth(), today.getDate())) / 864e5);

// How a payday rule reads: "the last Thursday of the month"
export function describePayday(payday) {
  switch (payday?.rule) {
    case 'date': { const n = Number(payday.day) || 1; const th = [, 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th'; return `the ${n}${th} of each month`; }
    case 'lastWorking': return 'the last working day of the month';
    case 'lastWeekday': return `the last ${WEEKDAYS[Number(payday.weekday) || 0]} of the month`;
    case 'weekly': return `every ${WEEKDAYS[Number(payday.weekday) || 0]}`;
    case 'every': { const w = Math.max(1, Number(payday.weeks) || 1); return w === 1 ? 'every week' : `every ${w} weeks`; }
    default: return '';
  }
}
