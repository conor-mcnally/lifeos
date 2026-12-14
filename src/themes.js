// The themes you can pick. Each id (apart from 'system') needs a matching
// [data-theme="…"] block in themes.css.
//
// `copy` (optional) renames the app's own labels while the theme is picked;
// see src/copy.js for everything that can be renamed. Themes with a `copy`
// are the "Themed" group in the theme picker; the rest are "Colours".
export const THEMES = [
  { id: 'system', name: 'System' }, // follows the computer's light / dark setting
  { id: 'light',  name: 'Light' },
  { id: 'dark',   name: 'Dark' },
  {
    // In memory of Koda: a Siberian husky with icy blue eyes. A cool,
    // handsome wolf of a dog, so this one's sleek, not cute.
    id: 'koda',
    name: 'Koda',
    copy: {
      titleBeforeName: () => 'Lead the pack, ',

      habits:      'The Trail',
      habitLog:    'Hit the trail',
      habitLogged: 'Tracked',
      addHabit:    'Add a trail',
      newHabit:    'New trail',

      health:      'Condition',
      steps:       'Ground covered',
      sleep:       'Den time',
      water:       'Water',
      calories:    'Fuel',

      schedule:    "The Day's Route",
      weather:     'Snow Report',
      countdowns:  'On the Horizon',
      mood:        'The Howl',
      review:      'The Pack Report',
      glance:      'The lay of the land',
      newCountdown:'Something on the horizon',

      tasks:       'The Hunt',
      newTaskHint: 'Track something down…',

      money:       'The Treat Jar',
      moneyIn:     'Stashed',
      logPay:      '+ Stash it',
      expenses:    'Spent',
      left:        'Left in the jar',
      leftNote:    "Stashed so far, minus what's been spent this month",

      streak:      (days) => `${days}-day trail`,
      noStreak:    'Fresh snow',
    },
  },
  {
    id: 'whiskers',
    name: 'Whiskers',
    copy: {
      titleBeforeName: () => "Oh, it's you, ",

      habits:      'Daily Prowl',
      habitLog:    'Pounce',
      habitLogged: 'Pounced',
      addHabit:    'Add a prowl',
      newHabit:    'New prowl',

      health:      'Grooming',
      steps:       'Prowling',
      sleep:       'Cat naps',
      water:       'Water dish',
      calories:    'Snacks',

      schedule:    'Nap Schedule',
      weather:     'Window Watch',
      countdowns:  'Worth Waking Up For',
      mood:        'Purrs & Hisses',
      review:      'The Week, Judged',
      glance:      'One eye open',
      newCountdown:'Something worth waking up for',

      tasks:       'Things to Knock Off the Table',
      newTaskHint: 'Something to knock off the table…',

      money:       'The Food Bowl',
      moneyIn:     'Served',
      logPay:      '+ Top up',
      expenses:    'Scratched out',
      left:        'Left in the bowl',
      leftNote:    "Served so far, minus what's been scratched out this month",

      streak:      (days) => `${days}-day prowl`,
      noStreak:    'Napping',
    },
  },
  {
    id: 'heist',
    name: 'Heist',
    copy: {
      titleBeforeName: () => 'Back in town, ',

      habits:      'Daily Hustle',
      habitLog:    'Pull it off',
      habitLogged: 'Done deal',
      addHabit:    'Add a hustle',
      newHabit:    'New hustle',

      health:      'In Shape',
      steps:       'Miles on foot',
      sleep:       'Hideout hours',
      water:       'Hydration',
      calories:    'Fuel',

      schedule:    'The Plan',
      weather:     'Beach Report',
      countdowns:  'Big Scores Coming',
      mood:        'The Vibe',
      review:      'The Weekly Debrief',
      glance:      'The lowdown',
      newCountdown:'Next big score',

      tasks:       'The Job List',
      newTaskHint: 'Line up the next job…',

      money:       'The Stash',
      moneyIn:     'Cash in',
      logPay:      '+ Count the take',
      expenses:    'Paid out',
      left:        'Left in the stash',
      leftNote:    "Cash in so far, minus what's been paid out this month",

      streak:      (days) => `${days}-day hot streak`,
      noStreak:    'Laying low',
    },
  },
  {
    // Comic-book superheroes: an original take, no real characters or logos
    id: 'hero',
    name: 'Hero',
    copy: {
      titleBeforeName: () => 'Suit up, ',

      habits:      'Daily Training',
      habitLog:    'Train',
      habitLogged: 'Heroic!',
      addHabit:    'Add training',
      newHabit:    'New training',

      health:      'Power Levels',
      steps:       'On patrol',
      sleep:       'Recharge',
      water:       'Hydration',
      calories:    'Fuel',

      schedule:    'Mission Briefing',
      weather:     'City Watch',
      countdowns:  'Coming Soon',
      mood:        'Inner Monologue',
      review:      'Previously On…',
      glance:      'The signal',
      newCountdown:'Next big event',

      tasks:       'Missions',
      newTaskHint: 'Add a mission…',

      money:       'The Hero Fund',
      moneyIn:     'Funds in',
      logPay:      '+ Log payday',
      expenses:    'Spent',
      left:        'Left in the fund',
      leftNote:    "Funds in so far, minus what's been spent this month",

      streak:      (days) => `${days}-issue run`,
      noStreak:    'Origin story',
    },
  },
  {
    // Adventure motorbikes: touring, trails and the open road (no makes or logos)
    id: 'scrambler',
    name: 'Scrambler',
    copy: {
      titleBeforeName: () => 'Ride on, ',

      habits:      'Daily Miles',
      habitLog:    'Ride it',
      habitLogged: 'Dusted',
      addHabit:    'Add a ride',
      newHabit:    'New ride',

      health:      'Rider Check',
      steps:       'On foot',
      sleep:       'Camp rest',
      water:       'Water bottle',
      calories:    'Fuel',

      schedule:    'The Route',
      weather:     'Riding Weather',
      countdowns:  'Trips Ahead',
      mood:        'Under the Helmet',
      review:      'Trip Log',
      glance:      'The gauges',
      newCountdown:'Next trip',

      tasks:       'Pit Stops',
      newTaskHint: 'Add a pit stop…',

      money:       'The Tank',
      moneyIn:     'Filled up',
      logPay:      '+ Fill the tank',
      expenses:    'Burned',
      left:        'Left in the tank',
      leftNote:    "Filled up so far, minus what's been burned this month",

      streak:      (days) => `${days}-day ride`,
      noStreak:    'Parked up',
    },
  },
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
  {
    id: 'cottage',
    name: 'Cottage',
    copy: {
      titleBeforeName: () => 'Welcome home, ',

      habits:      'Little Rituals',
      habitLog:    'Tend to it',
      habitLogged: 'Tended',
      addHabit:    'Add ritual',
      newHabit:    'New ritual',

      health:      'Wellbeing',
      steps:       'Wanderings',
      sleep:       'Slumber',
      water:       'Tea & water',
      calories:    'Nourishment',

      schedule:    "The Day's Rhythm",
      weather:     'Out the Window',
      countdowns:  'Looking Forward To',
      mood:        'How the Heart Is',
      review:      'The Weekly Journal',
      glance:      'This morning',
      newCountdown:'Something to look forward to',

      tasks:       'Chores & Errands',
      newTaskHint: 'Jot down a chore…',

      money:       'The Purse',
      moneyIn:     'Coins in',
      logPay:      '+ Add coins',
      expenses:    'Household costs',
      left:        'Left in the purse',
      leftNote:    "Coins in so far, less this month's household costs",

      streak:      (days) => `${days} ${days === 1 ? 'day' : 'days'} in bloom`,
      noStreak:    'Not in bloom yet',
    },
  },
  {
    id: 'arcade',
    name: 'Arcade',
    copy: {
      titleBeforeName: () => 'PLAYER 1: ',

      habits:      'Daily Combos',
      habitLog:    'Hit it',
      habitLogged: 'Combo!',
      addHabit:    'Add move',
      newHabit:    'New move',

      health:      'Health Bar',
      steps:       'Steps',
      sleep:       'Respawn',
      water:       'Potions',
      calories:    'Power-ups',

      schedule:    'Level Map',
      weather:     'Stage Weather',
      countdowns:  'Boss Fights',
      mood:        'Vibe Check',
      review:      'High Scores',
      glance:      'HUD',
      newCountdown:'New boss fight',

      tasks:       'Side Quests',
      newTaskHint: 'Add a side quest…',

      money:       'Coins',
      moneyIn:     'Coins in',
      logPay:      '+ Insert coin',
      expenses:    'Spent',
      left:        'Credits left',
      leftNote:    "Coins in so far, minus what you've spent this month",

      streak:      (days) => `${days}x combo`,
      noStreak:    'No combo yet',
    },
  },
  {
    id: 'noir',
    name: 'Noir',
    copy: {
      titleBeforeName: () => 'The case of ',

      habits:      'The Routine',
      habitLog:    'Mark it',
      habitLogged: 'Marked',
      addHabit:    'Add routine',
      newHabit:    'New routine',

      health:      'Vital Signs',
      steps:       'Legwork',
      sleep:       'Shut-eye',
      water:       'Water',
      calories:    'Grub',

      schedule:    "The Day's Movements",
      weather:     'Outside the Window',
      countdowns:  'Deadlines',
      mood:        'State of Mind',
      review:      'The Case File',
      glance:      'The rundown',
      newCountdown:'New deadline',

      tasks:       'Open Cases',
      newTaskHint: 'Open a new case…',

      money:       'The Books',
      moneyIn:     'Cash in',
      logPay:      '+ Log a payday',
      expenses:    'Overheads',
      left:        "What's left",
      leftNote:    "Cash in so far, minus this month's overheads",

      streak:      (days) => `${days} ${days === 1 ? 'day' : 'days'} on the case`,
      noStreak:    'Cold case',
    },
  },
];

// Colours change just the look; Themed ones have fun with the wording too
// (any theme with a `copy`). The theme picker shows them in two groups.
export const isThemed = (theme) => Boolean(theme.copy);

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
