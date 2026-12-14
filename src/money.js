// Subscriptions: each one by name, with how often it's charged. Kept in
// treasury.subscriptions (carried over every month) and added to the month's
// spending as a monthly cost:
//   { id, label, amount (positive, per charge), every: 'week' | '2weeks' | 'month' | '3months' | 'year' }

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

// A new month: varying expenses go back to £0; fixed ones and subscriptions carry over
export const resetForNewMonth = (expense) => (expense.fixed ? expense : { ...expense, amount: 0 });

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
