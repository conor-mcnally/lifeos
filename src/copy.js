// The app's own wording (panel titles, labels, buttons). A theme can rename
// any of these by giving a `copy` object in themes.js. Your own entries
// (habit names, tasks, …) are never changed.
import { useMemo } from 'react';
import { useSection } from './store';
import { THEMES } from './themes';

const greeting = (hour) =>
  hour < 5 ? 'Good night' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

export const PLAIN = {
  // Header: text before your name
  titleBeforeName: (hour) => `${greeting(hour)}, `,

  habits:      'Habits',
  habitLog:    'Log today',
  habitLogged: 'Done today',
  addHabit:    'Add habit',
  newHabit:    'New habit',

  health:      'Health',
  steps:       'Steps',
  sleep:       'Sleep',
  water:       'Water',
  calories:    'Calories eaten',

  schedule:    'Schedule',
  weather:     'Weather',
  countdowns:  'Countdowns',
  mood:        'Mood',
  strava:      'Strava',
  spotify:     'Spotify',
  notes:       'Notes',
  mail:        'Mail',
  focus:       'Focus',
  review:      'Weekly review',
  glance:      'Today at a glance',
  newCountdown:'New countdown',

  tasks:       'Tasks',
  newTaskHint: 'Add a task…',

  goals:       'Goals',
  addGoal:     'Add goal',
  newGoal:     'New goal',

  money:       'Money',
  moneyIn:     'Money in',
  logPay:      '+ Log pay',
  expenses:    'Expenses',
  left:        'Left this month',
  leftNote:    "Money in so far minus this month's expenses",

  streak:      (days) => `${days}-day streak`,
  noStreak:    'No streak yet',
};

// The wording for the theme you've picked
export function useCopy() {
  const [theme] = useSection('theme');
  return useMemo(() => ({ ...PLAIN, ...THEMES.find(t => t.id === theme)?.copy }), [theme]);
}
