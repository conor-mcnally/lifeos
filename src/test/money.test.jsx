// Money: subscriptions, each by name and how often it's charged, counted as
// what they come to a month
import { createRoot } from 'react-dom/client';
import { act, Simulate } from 'react-dom/test-utils';
import { StoreProvider } from '../store';
import TreasuryPanel from '../components/TreasuryPanel';
import { monthly, monthSpend, resetForNewMonth, subscriptionsTotal, withSubscriptions } from '../money';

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

test('subscriptions count among the expenses as a month\'s worth, and open their own window', async () => {
  await open();
  // Netflix, Spotify, iCloud monthly, Amazon Prime £95 a year: £33.89 a month
  expect(button('Subscriptions', container).textContent).toBe('Subscriptions4Netflix, Spotify and 2 more−£33.89›');
  expect(container.textContent).toContain('Expenses−£1,213.89');

  // In Edit too, there's no total to type: it's the same button
  act(() => button('Edit', container).click());
  expect(container.querySelector('input[aria-label="Subscriptions amount"]')).toBeNull();

  act(() => button('Subscriptions', container).click());
  expect(dialog().textContent).toContain('A month£33.89');
  expect(dialog().textContent).toContain('A year£406.68');

  // Add the gym, £5 a week: £21.67 a month
  type(dialog().querySelector('input[aria-label="New subscription"]'), 'Gym');
  type(dialog().querySelector('input[aria-label="Price"]'), '5');
  act(() => { Simulate.change(dialog().querySelector('select[aria-label="How often it\'s charged"]'), { target: { value: 'week' } }); });
  act(() => { Simulate.submit(dialog().querySelector('form')); });
  expect(treasury().subscriptions.at(-1)).toMatchObject({ label: 'Gym', amount: 5, every: 'week' });
  expect(dialog().textContent).toContain('A month£55.56');
  expect(dialog().querySelector('input[aria-label="New subscription"]').value).toBe(''); // ready for the next

  // Added ones are plain text, not boxes to type in; ✎ opens one to change it
  expect(dialog().querySelectorAll('input[aria-label="Subscription name"]')).toHaveLength(0);
  expect(dialog().textContent).toContain('Gym£5 · weekly£21.67/mo');

  // Netflix becomes yearly at £99: £8.25 a month
  const netflix = treasury().subscriptions.find(x => x.label === 'Netflix');
  act(() => dialog().querySelector('button[aria-label="Change Netflix"]').click());
  expect(dialog().querySelectorAll('input[aria-label="Subscription name"]')).toHaveLength(1);
  type(dialog().querySelector('input[aria-label="Netflix price"]'), '99');
  act(() => { Simulate.change(dialog().querySelector('select[aria-label="How often Netflix is charged"]'), { target: { value: 'year' } }); });
  expect(treasury().subscriptions.find(x => x.id === netflix.id)).toMatchObject({ amount: 99, every: 'year' });
  expect(dialog().textContent).toContain('A month£52.82');
  act(() => button('Done', dialog()).click());
  expect(dialog().textContent).toContain('Netflix£99 · yearly£8.25/mo');

  act(() => dialog().querySelector('[aria-label="Close"]').click());
  expect(dialog()).toBeNull();
  expect(container.textContent).toContain('Expenses−£1,232.82');
  expect(container.textContent).toContain('Left this month−£1,232.82');
});

test('older data with a "Subscriptions" expense opens with it moved over', async () => {
  const state = { treasury: { month: '2026-12', pay: [], expenses: [{ id: 1, label: 'Rent', amount: -900, fixed: true }, { id: 3, label: 'Subscriptions', amount: -64, fixed: true }] } };
  await open({ version: 12, savedAt: new Date().toISOString(), data: state });
  expect(button('Subscriptions', container).textContent).toBe('Subscriptions1Not listed yet−£64›');
  expect(container.textContent).toContain('Expenses−£964');
});
