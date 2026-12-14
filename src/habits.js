// Which days each habit was done, across this week and past weeks in the archive
import { addDays } from './time';

// Each week a habit appears in: { weekStart, pips }, current week included
function weeksOf(habit, week, archive) {
  const weeks = [{ weekStart: week, pips: habit.pips }];
  for (const past of archive.habits ?? []) {
    const old = past.habits.find(h => h.id === habit.id);
    if (old) weeks.push({ weekStart: past.week, pips: old.pips });
  }
  return weeks;
}

// Every day the habit was done ("YYYY-MM-DD")
export function doneDays(habit, week, archive) {
  return weeksOf(habit, week, archive).flatMap(({ weekStart, pips }) =>
    pips.flatMap((on, i) => (on ? [addDays(weekStart, i)] : [])));
}

// Every day the habit was being tracked, up to `today`
export function trackedDays(habit, week, archive, today) {
  return weeksOf(habit, week, archive).flatMap(({ weekStart }) =>
    [0, 1, 2, 3, 4, 5, 6].map(i => addDays(weekStart, i))).filter(day => day <= today);
}

// Streak milestones, like Duolingo: every whole week gets a cheer, and every
// 50 days a big one. null when a streak isn't a milestone.
export function milestone(streak) {
  if (!(streak > 0)) return null;
  const weeks = Math.floor(streak / 7);
  const weekText = `${weeks} ${weeks === 1 ? 'week' : 'weeks'}`;
  if (streak % 50 === 0) return { big: true, days: streak, weeks, text: `${streak} days in a row. That's ${weekText}${streak % 7 ? ` and ${streak % 7} ${streak % 7 === 1 ? 'day' : 'days'}` : ''}!` };
  if (streak % 7 === 0) return { big: false, days: streak, weeks, text: `${weekText} in a row (${streak} days). Keep it going!` };
  return null;
}
