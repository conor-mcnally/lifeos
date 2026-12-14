// The themes you can pick. Each id (apart from 'system') needs a matching
// [data-theme="…"] block in themes.css.
//
// `copy` (optional) renames the app's own labels while the theme is picked;
// see src/copy.js for everything that can be renamed.
export const THEMES = [
  { id: 'system', name: 'System' }, // follows the computer's light / dark setting
  { id: 'light',  name: 'Light' },
  { id: 'dark',   name: 'Dark' },
  {
    id: 'skyrim',
    name: 'Skyrim',
    copy: {
      titleBeforeName: () => 'Chronicle of ',

      habits:      'Daily Rites',
      habitLog:    'Perform rite',
      habitLogged: 'Rite performed',
      addHabit:    'Add rite',
      newHabit:    'New rite',

      health:      'Vitals & Endurance',
      sleep:       'Slumber',
      calories:    'Nourishment',

      schedule:    "Today's Campaign",
      weather:     'Signs in the Sky',
      countdowns:  'Prophecies',
      mood:        'Spirit',
      review:      'Chronicle of the Week',
      newCountdown:'New prophecy',

      tasks:       'Active Quests',
      newTaskHint: 'Add a quest…',

      goals:       'Long Campaigns',
      addGoal:     'Add campaign',
      newGoal:     'New campaign',

      money:       'Treasury',
      moneyIn:     'Spoils of labour',
      logPay:      '+ Claim spoils',
      expenses:    'Upkeep',
      left:        'Remaining gold',
      leftNote:    "Spoils so far, less this month's upkeep",

      streak:      (days) => `${days}-day vigil`,
      noStreak:    'No vigil kept',
    },
  },
  { id: 'paper', name: 'Paper' },
  { id: 'mocha', name: 'Mocha' },
  { id: 'sage',  name: 'Sage' },
  { id: 'rose',  name: 'Rose' },
  { id: 'lilac', name: 'Lilac' },
  { id: 'forest', name: 'Forest' },
  {
    id: 'terminal',
    name: 'Terminal',
    copy: {
      titleBeforeName: () => '> hello, ',

      habits:      'habits.log',
      habitLog:    'log',
      habitLogged: 'logged',
      addHabit:    'add habit',
      newHabit:    'new_habit',

      health:      'health --today',
      steps:       'steps',
      sleep:       'sleep',
      water:       'water',
      calories:    'kcal_in',

      schedule:    'cron',
      weather:     'weather --now',
      countdowns:  'countdown',
      mood:        'mood.log',
      review:      'review --week',
      newCountdown:'new_countdown',

      tasks:       'todo.txt',
      newTaskHint: 'new task…',

      goals:       'goals --progress',
      addGoal:     'add goal',
      newGoal:     'new_goal',

      money:       'ledger',
      moneyIn:     'income',
      logPay:      '+ log income',
      expenses:    'expenses',
      left:        'balance',
      leftNote:    'income - expenses, this month',

      streak:      (days) => `streak=${days}d`,
      noStreak:    'streak=0',
    },
  },
  {
    id: 'starship',
    name: 'Starship',
    copy: {
      titleBeforeName: () => 'Captain ',

      habits:      'Daily Protocols',
      habitLog:    'Confirm',
      habitLogged: 'Confirmed',
      addHabit:    'Add protocol',
      newHabit:    'New protocol',

      health:      'Life Support',
      sleep:       'Rest cycle',
      water:       'Hydration',
      calories:    'Fuel intake',

      schedule:    'Mission Timeline',
      weather:     'Planetary Conditions',
      countdowns:  'Mission Countdowns',
      mood:        'Crew Morale',
      review:      "Captain's Log",
      newCountdown:'New countdown',

      tasks:       'Active Missions',
      newTaskHint: 'Log a mission…',

      goals:       'Long-Range Objectives',
      addGoal:     'Add objective',
      newGoal:     'New objective',

      money:       "Ship's Ledger",
      moneyIn:     'Credits in',
      logPay:      '+ Log credits',
      expenses:    'Running costs',
      left:        'Credits remaining',
      leftNote:    "Credits in so far, minus this month's running costs",

      streak:      (days) => `${days}-day run`,
      noStreak:    'No active run',
    },
  },
];

const DARK_QUERY = '(prefers-color-scheme: dark)';

// The theme to actually draw: 'system' becomes light or dark, unknown ids become light.
export function resolveTheme(id) {
  if (id === 'system') return window.matchMedia?.(DARK_QUERY).matches ? 'dark' : 'light';
  return THEMES.some(t => t.id === id) ? id : 'light';
}

export function applyTheme(id) {
  document.documentElement.dataset.theme = resolveTheme(id);
}

// While 'system' is picked, re-apply when the computer switches light / dark.
// Returns a function that stops listening.
export function followSystemTheme() {
  const query = window.matchMedia?.(DARK_QUERY);
  if (!query) return () => {};
  const onChange = () => applyTheme('system');
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}
