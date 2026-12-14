// Money: subscriptions, each by name and how often it's charged, counted as
// what they come to a month
import { createRoot } from 'react-dom/client';
import { act, Simulate } from 'react-dom/test-utils';
import { StoreProvider } from '../store';
import TreasuryPanel from '../components/TreasuryPanel';
import { kindOf, monthly, monthSpend, nextMonthExpenses, resetForNewMonth, subscriptionsTotal, withKind, withSubscriptions } from '../money';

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
  expect(container.textContent).toContain("Eszter's presentsone-off−£120");
  expect(button('+ Add expense', container)).toBeTruthy(); // the form closed
});
