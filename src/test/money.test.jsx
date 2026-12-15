// Money: subscriptions, each by name and how often it's charged, counted as
// what they come to a month
import { createRoot } from 'react-dom/client';
import { act, Simulate } from 'react-dom/test-utils';
import { StoreProvider } from '../store';
import TreasuryPanel from '../components/TreasuryPanel';
import { addTo, kindOf, monthly, monthSpend, nextMonthExpenses, resetForNewMonth, subscriptionsTotal, withKind, withSubscriptions } from '../money';

test('what each comes to a month, and the month\'s spending', () => {
  expect(monthly({ amount: 5, every: 'week' })).toBe(21.67);
  expect(monthly({ amount: 10, every: '2weeks' })).toBe(21.67);
  expect(monthly({ amount: 10.99, every: 'month' })).toBe(10.99);
  expect(monthly({ amount: 30, every: '3months' })).toBe(10);
  expect(monthly({ amount: 95, every: 'year' })).toBe(7.92);
  expect(monthly({ amount: 7 })).toBe(7); // monthly unless it says otherwise
  expect(subscriptionsTotal([{ amount: 10.99, every: 'month' }, { amount: 95, every: 'year' }])).toBe(18.91);
  expect(monthSpend({ expenses: [{ amount: -900 }, { amount: -280 }], subscriptions: [{ amount: 95, every: 'year' }] })).toBe(-1187.92);
  expect(resetForNewMonth({ amount: -40, fixed: false })).toEqual({ amount: 0, fixed: false });
});

test('older data: the "Subscriptions" expense becomes the list, its total kept', () => {
  let id = 100;
  const next = () => id++;
  const old = { month: '2026-12', pay: [], expenses: [{ id: 1, label: 'Rent', amount: -900, fixed: true }, { id: 3, label: 'Subscriptions', amount: -64, fixed: true }] };
  expect(withSubscriptions(old, next)).toEqual({
    month: '2026-12', pay: [],
    expenses: [{ id: 1, label: 'Rent', amount: -900, fixed: true }],
    subscriptions: [{ id: 100, label: 'Not listed yet', amount: 64, every: 'month' }],
  });
  // (one that had listed what was in it keeps each one)
  const listed = { ...old, expenses: [{ id: 3, label: 'subscriptions', amount: -30, fixed: true, items: [{ id: 7, label: 'Netflix', amount: 10.99 }, { id: 8, label: 'Prime', amount: 95, yearly: true }] }] };
  expect(withSubscriptions(listed, next).subscriptions).toEqual([
    { id: 7, label: 'Netflix', amount: 10.99, every: 'month' }, { id: 8, label: 'Prime', amount: 95, every: 'year' },
  ]);
  const done = withSubscriptions(old, next);
  expect(withSubscriptions(done, next)).toBe(done);
});

// ── The block ──

let container;
let root;
async function open(saved) {
  localStorage.clear();
  if (saved) localStorage.setItem('lifeos', JSON.stringify(saved));
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root.render(<StoreProvider><TreasuryPanel /></StoreProvider>); });
}
afterEach(() => { if (root) { act(() => root.unmount()); container.remove(); root = null; } });

const button = (text, scope = document) => [...scope.querySelectorAll('button')].find(b => b.textContent.trim().startsWith(text));
const treasury = () => JSON.parse(localStorage.getItem('lifeos')).data.treasury;
const type = (el, value) => act(() => { Simulate.change(el, { target: { value } }); });
const dialog = () => document.querySelector('[role="dialog"]');

test('subscriptions start empty, count among the expenses as a month\'s worth, and open their own window', async () => {
  await open();
  expect(button('Subscriptions', container).textContent).toBe('Subscriptionsadd each one£0›');
  expect(container.textContent).toContain('Expenses−£1,180');

  // In Edit too, there's no total to type: it's the same button
  act(() => button('Edit', container).click());
  expect(container.querySelector('input[aria-label="Subscriptions amount"]')).toBeNull();

  act(() => button('Subscriptions', container).click());
  expect(dialog().textContent).toContain('Add each subscription');
  const add = (name, price, often) => {
    type(dialog().querySelector('input[aria-label="New subscription"]'), name);
    type(dialog().querySelector('input[aria-label="Price"]'), price);
    act(() => { Simulate.change(dialog().querySelector('select[aria-label="How often it\'s charged"]'), { target: { value: often } }); });
    act(() => { Simulate.submit(dialog().querySelector('form')); });
  };
  add('Netflix', '10.99', 'month');
  add('Amazon Prime', '95', 'year');   // £7.92 a month
  add('Gym', '5', 'week');             // £21.67 a month
  expect(treasury().subscriptions.map(x => [x.label, x.amount, x.every])).toEqual([['Netflix', 10.99, 'month'], ['Amazon Prime', 95, 'year'], ['Gym', 5, 'week']]);
  expect(dialog().textContent).toContain('A month£40.58');
  expect(dialog().textContent).toContain('A year£486.96');
  expect(dialog().querySelector('input[aria-label="New subscription"]').value).toBe(''); // ready for the next

  // Added ones are plain text, not boxes to type in; ✎ opens one to change it
  expect(dialog().querySelectorAll('input[aria-label="Subscription name"]')).toHaveLength(0);
  expect(dialog().textContent).toContain('Gym£5 · weekly£21.67/mo');

  // Netflix becomes yearly at £99: £8.25 a month
  act(() => dialog().querySelector('button[aria-label="Change Netflix"]').click());
  expect(dialog().querySelectorAll('input[aria-label="Subscription name"]')).toHaveLength(1);
  type(dialog().querySelector('input[aria-label="Netflix price"]'), '99');
  act(() => { Simulate.change(dialog().querySelector('select[aria-label="How often Netflix is charged"]'), { target: { value: 'year' } }); });
  expect(treasury().subscriptions[0]).toMatchObject({ amount: 99, every: 'year' });
  act(() => button('Done', dialog()).click());
  expect(dialog().textContent).toContain('Netflix£99 · yearly£8.25/mo');
  expect(dialog().textContent).toContain('A month£37.84');

  act(() => dialog().querySelector('[aria-label="Close"]').click());
  expect(dialog()).toBeNull();
  expect(button('Subscriptions', container).textContent).toBe('Subscriptions3Netflix, Amazon Prime and 1 more−£37.84›');
  expect(container.textContent).toContain('Expenses−£1,217.84');
  expect(container.textContent).toContain('Left this month−£1,217.84');
});

test('older data with a "Subscriptions" expense opens with it moved over', async () => {
  const state = { treasury: { month: '2026-12', pay: [], expenses: [{ id: 1, label: 'Rent', amount: -900, fixed: true }, { id: 3, label: 'Subscriptions', amount: -64, fixed: true }] } };
  await open({ version: 12, savedAt: new Date().toISOString(), data: state });
  expect(button('Subscriptions', container).textContent).toBe('Subscriptions1Not listed yet−£64›');
  expect(container.textContent).toContain('Expenses−£964');
});

test('one-offs go when the month ends; varying ones reset; fixed ones carry over', () => {
  const expenses = [
    { id: 1, label: 'Rent', amount: -900, fixed: true },
    { id: 2, label: 'Groceries', amount: -180, fixed: false },
    { id: 3, label: "Eszter's presents", amount: -120, fixed: false, once: true },
  ];
  expect(expenses.map(kindOf)).toEqual(['fixed', 'varies', 'once']);
  expect(nextMonthExpenses(expenses)).toEqual([
    { id: 1, label: 'Rent', amount: -900, fixed: true },
    { id: 2, label: 'Groceries', amount: 0, fixed: false },
  ]);
  expect(withKind(expenses[2], 'fixed')).toEqual({ id: 3, label: "Eszter's presents", amount: -120, fixed: true });
});

test('+ Add expense works without Edit, and starts as a one-off', async () => {
  await open();
  act(() => button('+ Add expense', container).click());
  expect(container.querySelector('[role="radio"][aria-checked="true"]').textContent).toBe('One-off');
  type(container.querySelector('input[aria-label="Expense"]'), "Eszter's presents");
  type(container.querySelector('input[aria-label="Amount"]'), '120');
  act(() => { Simulate.submit(container.querySelector('input[aria-label="Expense"]').form); });
  expect(treasury().expenses.at(-1)).toMatchObject({ label: "Eszter's presents", amount: -120, once: true, fixed: false });
  expect(container.textContent).toContain("Eszter's presentsone-off+−£120");
  expect(button('+ Add expense', container)).toBeTruthy(); // the form closed
});

test('adding to an expense, e.g. milk on top of the big shop', () => {
  const groceries = { id: 2, label: 'Groceries', amount: -86.4, fixed: false };
  const more = addTo(addTo(groceries, 3.2, '2026-12-09'), 12.5, '2026-12-12');
  expect(more.amount).toBe(-102.1);
  expect(more.adds).toEqual([{ date: null, amount: 86.4 }, { date: '2026-12-09', amount: 3.2 }, { date: '2026-12-12', amount: 12.5 }]);
  // A new month: back to £0, and the additions are forgotten
  expect(resetForNewMonth(more)).toEqual({ id: 2, label: 'Groceries', amount: 0, fixed: false });
  // ...even for a fixed one (e.g. changed to fixed mid-month)
  expect(resetForNewMonth({ ...more, fixed: true })).toEqual({ id: 2, label: 'Groceries', amount: -102.1, fixed: true });
});

test('+ on Groceries adds to its total, and hovering shows what went in', async () => {
  await open();
  act(() => container.querySelector('button[aria-label="Add to Groceries"]').click());
  type(container.querySelector('input[aria-label="Add to Groceries"]'), '3.20');
  act(() => { container.querySelector('input[aria-label="Add to Groceries"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  const groceries = treasury().expenses.find(e => e.label === 'Groceries');
  expect(groceries.amount).toBe(-283.2);
  expect(groceries.adds.map(a => a.amount)).toEqual([280, 3.2]);
  expect(container.querySelector('[title^="£280 + £3.20 on"]')).toBeTruthy();
  // Fixed ones (rent) don't get a +
  expect(container.querySelector('button[aria-label="Add to Rent"]')).toBeNull();
});

test('amounts read the way people type them', async () => {
  const { parseAmount } = await import('../components/ui');
  expect(parseAmount('£4.50')).toBe(4.5);
  expect(parseAmount(' 12 ')).toBe(12);
  expect(parseAmount('2,10')).toBe(2.1);
  expect(parseAmount('1,200')).toBe(1200);
  expect(parseAmount('£1,234.56')).toBe(1234.56);
  expect(parseAmount('milk')).toBeNaN();
  expect(parseAmount('')).toBeNaN();
});

test('+ on Groceries takes "£4.50", and says so when it is not an amount', async () => {
  await open();
  const input = () => container.querySelector('input[aria-label="Add to Groceries"]');
  const enter = () => act(() => { input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  act(() => container.querySelector('button[aria-label="Add to Groceries"]').click());
  type(input(), 'milk');
  enter();
  // Still open, marked as wrong, nothing added
  expect(input().getAttribute('aria-invalid')).toBe('true');
  expect(treasury().expenses.find(e => e.label === 'Groceries').amount).toBe(-280);
  type(input(), '£4.50');
  enter();
  expect(input()).toBeNull();
  expect(treasury().expenses.find(e => e.label === 'Groceries').amount).toBe(-284.5);
});

test('payday: the next one, by each rule', async () => {
  const { nextPayday, daysUntil, describePayday } = await import('../money');
  const at = (s) => new Date(`${s}T09:00:00`);
  const key = (d) => d.toLocaleDateString('en-CA');
  // The last Thursday of the month (the user's own pay)
  expect(key(nextPayday({ rule: 'lastWeekday', weekday: 4 }, at('2026-12-14')))).toBe('2026-12-31');
  expect(key(nextPayday({ rule: 'lastWeekday', weekday: 4 }, at('2027-01-01')))).toBe('2027-01-28');
  // The 25th, moved to the Friday before when it's a weekend (25 Apr 2027 is a Sunday)
  expect(key(nextPayday({ rule: 'date', day: 25 }, at('2027-04-02')))).toBe('2027-04-23');
  // The 31st in a short month is its last day
  expect(key(nextPayday({ rule: 'date', day: 31 }, at('2027-02-02')))).toBe('2027-02-26'); // 28 Feb 2027 is a Sunday
  // Last working day: 31 Jan 2027 is a Sunday
  expect(key(nextPayday({ rule: 'lastWorking' }, at('2027-01-10')))).toBe('2027-01-29');
  // Every 4 weeks from a day you were paid; today counts
  expect(key(nextPayday({ rule: 'every', weeks: 4, from: '2026-11-20' }, at('2026-12-14')))).toBe('2026-12-18');
  expect(key(nextPayday({ rule: 'every', weeks: 2, from: '2026-12-04' }, at('2026-12-18')))).toBe('2026-12-18');
  expect(nextPayday(null)).toBeNull();
  expect(daysUntil(at('2026-12-31'), at('2026-12-14'))).toBe(17);
  expect(describePayday({ rule: 'lastWeekday', weekday: 4 })).toBe('the last Thursday of the month');
  expect(describePayday({ rule: 'date', day: 22 })).toBe('the 22nd of each month');
  expect(describePayday({ rule: 'date', day: 11 })).toBe('the 11th of each month');
});

test('Money: set your payday, see the countdown and a daily budget', async () => {
  await open();
  const money = () => container.textContent;
  act(() => [...container.querySelectorAll('button')].find(b => b.textContent === '+ Set your payday').click());
  const rule = container.querySelector('select[aria-label="How you\'re paid"]');
  act(() => { Simulate.change(rule, { target: { value: 'lastWeekday' } }); });
  act(() => { Simulate.change(container.querySelector('select[aria-label="Day of the week"]'), { target: { value: '4' } }); });
  act(() => { Simulate.submit(rule.closest('form')); });
  expect(treasury().payday).toEqual({ rule: 'lastWeekday', day: 25, weekday: 4 });
  expect(money()).toMatch(/Payday in \d+ days? · \w{3} \d+ \w{3}/);
  expect(container.querySelector('[title^="Paid the last Thursday of the month"]')).toBeTruthy();
});

test('weekly pay: every Wednesday, and which ones are still to log', async () => {
  const { describePayday, isPaid, nextPayday, paydaysBetween, withPayday } = await import('../money');
  const wed = { rule: 'weekly', weekday: 3, amounts: true };
  const next = (s) => nextPayday(wed, new Date(`${s}T09:00:00`)).toLocaleDateString('en-CA');
  expect(next('2026-12-15')).toBe('2026-12-16');
  expect(next('2026-12-16')).toBe('2026-12-16'); // today counts
  expect(next('2026-12-31')).toBe('2027-01-06');
  expect(describePayday(wed)).toBe('every Wednesday');
  expect(paydaysBetween(wed, '2026-12-01', '2026-12-31')).toEqual(['2026-12-02', '2026-12-09', '2026-12-16', '2026-12-23', '2026-12-30']);
  // (the clocks go forward on 28 March 2027)
  expect(paydaysBetween(wed, '2027-03-20', '2027-04-08')).toEqual(['2027-03-24', '2027-03-31', '2027-04-07']);
  expect(paydaysBetween({ rule: 'date', day: 25 }, '2026-12-01', '2027-01-31')).toEqual(['2026-12-25', '2027-01-25']);
  expect(paydaysBetween(null, '2026-12-01', '2026-12-31')).toEqual([]);
  // Landing a day early still counts; tips don't
  expect(isPaid([{ date: '2026-12-15', source: 'Pay' }], '2026-12-16')).toBe(true);
  expect(isPaid([{ date: '2026-12-15', source: 'Pay' }], '2026-12-09')).toBe(false);
  expect(isPaid([{ date: '2026-12-16', source: 'Tips' }], '2026-12-16')).toBe(false);
  // Changing the day drops amounts that aren't for a payday any more
  const t = { pay: [], payday: wed, expected: { '2026-12-23': 400 } };
  expect(withPayday(t, { ...wed }, '2026-12-15').expected).toEqual({ '2026-12-23': 400 });
  expect(withPayday(t, { ...wed, weekday: 4 }, '2026-12-15').expected).toBeUndefined();
  expect(withPayday(t, undefined, '2026-12-15')).toEqual({ pay: [] });
});

test('expected pay counts from the day, in the right month, and never twice', async () => {
  const { defaultState, rollover } = await import('../store');
  const start = (pay, expected) => {
    const s = defaultState(new Date(2026, 11, 28));
    return { ...s, treasury: { ...s.treasury, pay, expected, payday: { rule: 'weekly', weekday: 3, amounts: true } } };
  };
  const s = start([], { '2026-12-30': 410.5, '2027-01-06': 380 });
  expect(rollover(s, new Date(2026, 11, 29)).treasury).toBe(s.treasury);
  const day = rollover(s, new Date(2026, 11, 30, 8)).treasury;
  expect(day.pay).toMatchObject([{ date: '2026-12-30', amount: 410.5, source: 'Pay' }]);
  expect(day.expected).toEqual({ '2027-01-06': 380 });
  // Not opened until January: December's pay goes in December
  const jan = rollover(s, new Date(2027, 0, 2));
  expect(jan.archive.treasury.at(-1)).toMatchObject({ month: '2026-12', pay: [{ date: '2026-12-30', amount: 410.5 }] });
  expect(jan.archive.treasury.at(-1).expected).toBeUndefined();
  expect(jan.treasury).toMatchObject({ month: '2027-01', pay: [], expected: { '2027-01-06': 380 } });
  expect(rollover(jan, new Date(2027, 0, 7)).treasury.pay).toMatchObject([{ date: '2027-01-06', amount: 380 }]);
  // Logged by hand the day before: that's the real one
  const logged = [{ id: 1, date: '2026-12-29', amount: 402, source: 'Pay' }];
  expect(rollover(start(logged, { '2026-12-30': 410.5 }), new Date(2026, 11, 30)).treasury.pay).toEqual(logged);
});

test('Money: paid every Wednesday, a different amount each week', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 15, 9) });
  try {
    await open();
    act(() => button('+ Set your payday', container).click());
    const rule = container.querySelector('select[aria-label="How you\'re paid"]');
    act(() => { Simulate.change(rule, { target: { value: 'weekly' } }); });
    act(() => { Simulate.change(container.querySelector('select[aria-label="Day of the week"]'), { target: { value: '3' } }); });
    expect(container.querySelector('input[type="checkbox"]').checked).toBe(true);
    act(() => { Simulate.submit(rule.closest('form')); });
    expect(treasury().payday).toEqual({ rule: 'weekly', day: 25, weekday: 3, amounts: true });

    const cell = (day) => container.querySelector(`button[title="Click to edit pay on ${day}"]`);
    const fill = (day, amount) => {
      act(() => cell(day).click());
      const input = container.querySelector(`input[aria-label="pay on ${day}"]`);
      type(input, amount);
      act(() => { Simulate.blur(input); });
    };
    expect(['Wed 2 Dec', 'Wed 9 Dec', 'Wed 16 Dec', 'Wed 23 Dec', 'Wed 30 Dec'].every(cell)).toBe(true);

    // One that's been: it's pay now. One to come: expected, not counted yet
    fill('Wed 9 Dec', '£412.50');
    expect(treasury().pay).toMatchObject([{ date: '2026-12-09', amount: 412.5, source: 'Pay' }]);
    expect(cell('Wed 9 Dec')).toBeNull();
    fill('Wed 16 Dec', '380');
    expect(treasury().expected).toEqual({ '2026-12-16': 380 });
    expect(container.textContent).toContain('+£412.50');
    expect(container.textContent).toContain('Pay · expected£380');
    expect(treasury().pay).toHaveLength(1);
    // Emptied again
    fill('Wed 16 Dec', '');
    expect(treasury().expected).toEqual({});
    expect(cell('Wed 16 Dec').textContent).toBe('+ Add amount');
  } finally { vi.useRealTimers(); }
});

test('Money: the payday form saves what its menus show', async () => {
  await open();
  const set = (value) => {
    const rule = container.querySelector('select[aria-label="How you\'re paid"]');
    act(() => { Simulate.change(rule, { target: { value } }); });
    act(() => { Simulate.submit(rule.closest('form')); });
  };
  act(() => button('+ Set your payday', container).click());
  set('lastWeekday');
  expect(treasury().payday).toEqual({ rule: 'lastWeekday', day: 25, weekday: 4 });
});

test('the same pay each time: added by itself, once, from when it was set', async () => {
  const { settleExpected, withPayday } = await import('../money');
  const { defaultState, rollover } = await import('../store');
  let id = 0;
  const on = (t, day) => settleExpected(t, day, () => ++id);
  const paid = (t) => t.pay.map(p => [p.date, p.amount]);
  const rule = { rule: 'weekly', weekday: 3, amounts: false, amount: 400 };
  const set = withPayday({ month: '2026-12', pay: [], expenses: [] }, rule, '2026-12-15');
  expect(on(set, '2026-12-15')).toBe(set);               // 2 and 9 Dec aren't made up
  let t = on(set, '2026-12-16');
  expect(paid(t)).toEqual([['2026-12-16', 400]]);
  expect(on(t, '2026-12-16')).toBe(t);
  expect(paid(on({ ...t, pay: [] }, '2026-12-17'))).toEqual([]); // removed: stays removed
  t = on({ ...t, expected: { '2026-12-23': 455 } }, '2026-12-31'); // overtime one week; not opened for two
  expect(paid(t)).toEqual([['2026-12-16', 400], ['2026-12-23', 455], ['2026-12-30', 400]]);
  expect(t.expected).toBeUndefined();
  // Set on payday itself: today's counts
  expect(paid(on(withPayday({ month: '2026-12', pay: [] }, rule, '2026-12-16'), '2026-12-16'))).toEqual([['2026-12-16', 400]]);

  // Into January; and a payday on the 1st that was paid on 31 December isn't paid twice
  const s = defaultState(new Date(2026, 11, 28));
  const jan = rollover({ ...s, treasury: { ...s.treasury, pay: [], payday: { ...rule, paidTo: '2026-12-28' } } }, new Date(2027, 0, 7));
  expect(paid(jan.archive.treasury.at(-1))).toEqual([['2026-12-30', 400]]);
  expect(paid(jan.treasury)).toEqual([['2027-01-06', 400]]);
  const first = { rule: 'date', day: 1, amount: 2000, paidTo: '2026-12-28' };
  const early = rollover({ ...s, treasury: { ...s.treasury, pay: [{ id: 1, date: '2026-12-31', amount: 2000, source: 'Pay' }], payday: first } }, new Date(2027, 0, 2));
  expect(paid(early.treasury)).toEqual([]);
  expect(paid(rollover(early, new Date(2027, 1, 1)).treasury)).toEqual([['2027-02-01', 2000]]);
});

test('Money: unticking "The amount changes each time" asks for the amount', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 15, 9) });
  try {
    await open();
    const amount = () => container.querySelector('input[aria-label="Amount each payday"]');
    act(() => button('+ Set your payday', container).click());
    const rule = container.querySelector('select[aria-label="How you\'re paid"]');
    act(() => { Simulate.change(rule, { target: { value: 'weekly' } }); });
    act(() => { Simulate.change(container.querySelector('select[aria-label="Day of the week"]'), { target: { value: '3' } }); });
    expect(amount()).toBeNull();
    act(() => { Simulate.change(container.querySelector('input[type="checkbox"]'), { target: { checked: false } }); });
    type(amount(), 'lots');
    expect(button('Save', container).disabled).toBe(true);
    type(amount(), '£400');
    act(() => { Simulate.submit(rule.closest('form')); });
    expect(treasury().payday).toEqual({ rule: 'weekly', day: 25, weekday: 3, amounts: false, amount: 400, paidTo: '2026-12-14' });
    expect(treasury().pay).toEqual([]);
    const cell = (day) => container.querySelector(`button[title="Click to edit pay on ${day}"]`);
    expect(cell('Wed 9 Dec').textContent).toBe('+ Add £400');  // been: offered
    expect(cell('Wed 16 Dec').textContent).toBe('£400');       // to come
    // One week's different, then back to usual
    const fill = (v) => {
      act(() => cell('Wed 16 Dec').click());
      const input = container.querySelector('input[aria-label="pay on Wed 16 Dec"]');
      type(input, v);
      act(() => { Simulate.blur(input); });
    };
    fill('455');
    expect(treasury().expected).toEqual({ '2026-12-16': 455 });
    fill('');
    expect(cell('Wed 16 Dec').textContent).toBe('£400');
    // The form shows what was saved
    act(() => button('💷', container).click());
    expect(amount().value).toBe('400');
  } finally { vi.useRealTimers(); }
});
