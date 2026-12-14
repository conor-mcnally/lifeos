// Expenses that list what's in them, e.g. Subscriptions → Netflix, Spotify, gym.
// An expense with `items` has its amount worked out from them:
//   items: [{ id, label, amount (positive), yearly? }]
// A yearly item (e.g. Amazon Prime, £95 a year) counts as a twelfth each month.
// `amount` is still saved on the expense (negative, like every expense), so
// everything that adds up expenses keeps working.

const pence = (n) => Math.round(n * 100) / 100;

// What an item costs a month
export const monthly = (item) => pence(item.yearly ? item.amount / 12 : item.amount);

// The expense's amount for these items (negative)
export const itemsTotal = (items) => -pence(items.reduce((s, i) => s + monthly(i), 0)) || 0;

// The expense with new items and the amount to match
export const withItems = (expense, items) => ({ ...expense, items, amount: itemsTotal(items) });

// Start listing what's in an expense. What it already costs goes in as "Not
// listed yet", so the total doesn't jump; remove it once everything's listed.
export function startListing(expense, newId) {
  const items = expense.amount !== 0
    ? [{ id: newId(), label: 'Not listed yet', amount: Math.abs(expense.amount) }]
    : [];
  return withItems(expense, items);
}

// Back to a single amount (keeps the total)
export const stopListing = ({ items, ...expense }) => expense;

// A new month: amounts that vary go back to £0, item by item too
export const resetForNewMonth = (expense) => (expense.fixed
  ? expense
  : { ...expense, amount: 0, ...(expense.items ? { items: expense.items.map(i => ({ ...i, amount: 0 })) } : {}) });
