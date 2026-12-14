// ============================================================
//  LIFEOS — STARTING DATA
//  This is what a brand-new dashboard starts with. After that,
//  everything is edited on the dashboard itself and saved in
//  the browser, so changes here won't show up on their own.
//  To load this file again, use "Reset" in the footer
//  (export a backup first if you want to keep your data).
// ============================================================

// name: empty until you add it (the header asks)
export const HERO = {
  name: "",
  title: "Personal dashboard",
};

// --- HABITS ---
// pips: array of 7 booleans (Mon–Sun) for the current week, true = completed.
// They clear every Monday; past weeks are kept in the archive.
export const HABITS = [
  { id: 1, label: "Morning run", pips: [true, true, true, true, true, false, false] },
  { id: 2, label: "Cold plunge",pips: [true, true, true, true, true, true,  true ] },
  { id: 3, label: "Study",      pips: [true, true, false,true, false,false, false] },
  { id: 4, label: "No alcohol", pips: [true, true, true, true, true, true,  true ] },
  { id: 5, label: "Journal",    pips: [true, true, true, true, false,false, false] },
];

// --- VITALS ---
// Today's values. They reset to 0 at midnight (past days go to the archive).
// Steps and sleep fill in from Garmin when it has today's data.
// sleep.score: Garmin sleep score 0–100 (null = not logged yet)
export const VITALS = {
  steps:       { value: 8340,  target: 10000, unit: "steps" },
  sleep:       { value: 7.2,   target: 8,     unit: "hrs", score: null },
  water:       { value: 1.8,   target: 3,     unit: "L"     },
  calories:    { value: 1840,  target: 2400,  unit: "kcal"  },
};

// --- SCHEDULE (routine) ---
// Repeating blocks shown on the Schedule calendar next to your calendar events.
// time / end: 24-hour. days: 0 = Monday … 6 = Sunday.
const WEEKDAYS = [0, 1, 2, 3, 4];
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
export const SCHEDULE = [
  { id: 1, time: "07:00", end: "08:00", label: "Morning routine", detail: "run & journal",       days: EVERY_DAY },
  { id: 2, time: "09:00", end: "12:00", label: "Deep work",       detail: "build the dashboard", days: WEEKDAYS },
  { id: 3, time: "12:00", end: "13:00", label: "Lunch",           detail: "and a walk",          days: EVERY_DAY },
  { id: 4, time: "14:00", end: "15:00", label: "Meetings",        detail: "client call",         days: WEEKDAYS },
  { id: 5, time: "16:00", end: "17:00", label: "Learning",        detail: "study block",         days: WEEKDAYS },
  { id: 6, time: "21:30", end: "22:30", label: "Evening",         detail: "wind down",           days: EVERY_DAY },
];

// --- TASKS ---
// priority: "urgent" | "soon" | "low"
// done: true | false
// A few starter tasks that double as a quick tour
export const QUESTS = [
  { id: 1, label: "Add your name (click “Add your name” at the top)",  priority: "urgent", done: false },
  { id: 2, label: "Tick this task off",                                priority: "urgent", done: false },
  { id: 3, label: "Pick a theme with the ◐ button",                    priority: "soon",   done: false },
  { id: 4, label: "Press Customise to arrange your modules",            priority: "soon",   done: false },
  { id: 5, label: "Connect a calendar (under Schedule)",                priority: "low",    done: false },
  { id: 6, label: "Look around",                                        priority: "low",    done: true  },
];

// --- GOALS ---
// progress: 0–100
// color: "ice" | "fire" | "void" | "storm" | "gold"
export const CAMPAIGNS = [
  { id: 1, label: "Save £1,000",             progress: 30, color: "ice"   },
  { id: 2, label: "Read 12 books this year", progress: 15, color: "fire"  },
  { id: 3, label: "Learn something new",     progress: 50, color: "storm" },
];

// --- MONEY ---
// The month is filled in automatically.
// pay: each payday this month, e.g. { id, date: "2026-12-04", amount: 780 }.
//   Starts empty every month (past months are kept in the archive).
// expenses: amounts are negative.
//   fixed: true  → same every month (rent), carried over as-is
//   fixed: false → varies (shopping), reset to £0 each month
// subscriptions: each one by name, carried over every month. amount is per
//   charge; every: 'week' | '2weeks' | 'month' | '3months' | 'year' (see money.js)
export const TREASURY = {
  pay: [],
  expenses: [
    { id: 1, label: "Rent",                amount: -900, fixed: true  },
    { id: 2, label: "Groceries",           amount: -280, fixed: false },
  ],
  subscriptions: [
    { id: 31, label: "Netflix",            amount: 10.99, every: "month" },
    { id: 32, label: "Spotify",            amount: 11.99, every: "month" },
    { id: 33, label: "iCloud",             amount: 2.99,  every: "month" },
    { id: 34, label: "Amazon Prime",       amount: 95,    every: "year"  },
  ],
};

// --- COUNTDOWNS ---
// date: "YYYY-MM-DD". yearly: true repeats every year (birthdays, Christmas…).
// icon: optional; otherwise an emoji is picked from the name.
export const COUNTDOWNS = [
  { id: 1, label: "Christmas", date: "2026-12-25", yearly: true },
  { id: 2, label: "New Year",  date: "2027-01-01", yearly: true },
];

// --- MOTTO ---
export const MOTTO = "Small steps, every day.";
