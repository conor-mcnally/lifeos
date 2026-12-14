// The made-up dashboard the previews show ("Alex"). Never your real data.
// usage: node scripts/previews/demo-data.mjs <folder>   (replaces that folder)
import fs from 'node:fs';
import path from 'node:path';
import { wordInfo } from '../../src/moodmeter.js';

const dir = process.argv[2];
const pad = n => String(n).padStart(2, '0');
const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = new Date(); today.setHours(12, 0, 0, 0);
const dayIdx = (today.getDay() + 6) % 7; // Monday = 0
const ago = n => { const d = new Date(today); d.setDate(d.getDate() - n); return d; };
const monday = ago(dayIdx);

// Deterministic "random"
let s = 7;
const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
const between = (a, b) => a + rnd() * (b - a);
const round = (n, p = 0) => Math.round(n * 10 ** p) / 10 ** p;

const habitLabels = ['Morning run', 'Read 20 pages', 'Meditate', 'Stretch', 'No phone after 10pm', 'Journal'];
const habitOdds = [0.7, 0.85, 0.6, 0.5, 0.65, 0.8];
const weekPips = (upto = 7) => habitOdds.map(p => Array.from({ length: 7 }, (_, i) => i < upto && rnd() < p));
const toHabits = (pips) => habitLabels.map((label, i) => ({ id: i + 1, label, pips: pips[i] }));

const thisWeek = weekPips(dayIdx + 1);
const archiveHabits = [3, 2, 1].map(w => {
  const d = new Date(monday); d.setDate(d.getDate() - 7 * w);
  return { week: key(d), habits: toHabits(weekPips()) };
});

const days = 35;
const vitalsArchive = [];
const history = {};
const moods = [];
const notes = ['Good run', 'Busy day', 'Slept well', 'Tired', 'Productive', 'Saw friends', ''];
for (let n = days; n >= 1; n--) {
  const date = key(ago(n));
  const late = rnd() < 0.25;
  const sleepHours = round(late ? between(5.4, 6.6) : between(6.9, 8.4), 1);
  const sleepScore = Math.round(late ? between(52, 68) : between(72, 92));
  const steps = Math.round(between(4500, 14500));
  const bed = late ? between(24 * 60 + 15, 25 * 60 + 30) : between(22 * 60 + 30, 23 * 60 + 50);
  const wake = bed + sleepHours * 60 + between(10, 30);
  const hhmm = m => `${pad(Math.floor((m / 60) % 24))}:${pad(Math.round(m % 60) % 60)}`;
  vitalsArchive.push({ date, steps, sleep: sleepHours, water: round(between(1.6, 3), 1), calories: Math.round(between(1800, 2500)), sleepScore });
  history[date] = {
    date, account: 'Alex', syncedAt: new Date().toISOString(), steps, stepGoal: 10000, sleepHours, sleepScore,
    bedtime: hhmm(bed), wakeTime: hhmm(wake), deepHours: round(sleepHours * between(0.16, 0.24), 2),
    lightHours: round(sleepHours * 0.55, 2), remHours: round(sleepHours * between(0.17, 0.24), 2), awakeHours: 0.2,
    restingHr: Math.round(late ? between(56, 60) : between(50, 55)), hrv: Math.round(between(55, 75)), hrvWeekly: 64,
    hrvStatus: 'BALANCED', bodyBattery: Math.round(between(55, 95)), stress: Math.round(between(22, 45)),
    activeCalories: Math.round(between(350, 900)), waterLitres: null,
  };
  if (n <= 21) {
    // Better sleep, nicer words
    const pool = sleepScore >= 80 ? ['Focused', 'Calm', 'Happy', 'Content', 'Motivated', 'Grateful']
      : sleepScore >= 68 ? ['Content', 'Thoughtful', 'Mellow', 'Pleasant', 'Chill']
        : ['Tired', 'Drained', 'Stressed', 'Restless', 'Uneasy'];
    const word = pool[Math.floor(rnd() * pool.length)];
    moods.push({ date, word, score: wordInfo(word).score, note: notes[Math.floor(rnd() * notes.length)] });
  }
}
moods.push({ date: key(today), word: 'Focused', score: wordInfo('Focused').score, note: 'Feeling good' });

const month = `${today.getFullYear()}-${pad(today.getMonth() + 1)}`;
const EVERY = [0, 1, 2, 3, 4, 5, 6], WEEKDAYS = [0, 1, 2, 3, 4];

const data = {
  hero: { name: 'Alex', title: 'Personal dashboard' },
  habits: toHabits(thisWeek),
  habitsWeek: key(monday),
  vitals: {
    steps: { value: 7342, target: 10000, unit: 'steps' },
    sleep: { value: 7.6, target: 8, unit: 'hrs', score: 84 },
    water: { value: 1.5, target: 3, unit: 'L' },
    calories: { value: 1620, target: 2400, unit: 'kcal' },
  },
  vitalsDate: key(today),
  schedule: [
    { id: 1, time: '07:00', end: '07:45', label: 'Morning run', detail: '5k by the river', days: [0, 2, 4, 5] },
    { id: 2, time: '09:00', end: '12:00', label: 'Deep work', detail: 'no notifications', days: WEEKDAYS },
    { id: 3, time: '12:30', end: '13:15', label: 'Lunch', detail: 'and a walk', days: EVERY },
    { id: 4, time: '14:00', end: '15:00', label: 'Team sync', detail: 'weekly planning', days: [0, 3] },
    { id: 5, time: '17:30', end: '18:30', label: 'Gym', detail: 'strength', days: [1, 3] },
    { id: 6, time: '19:00', end: '19:45', label: 'Spanish', detail: 'Duolingo + podcast', days: WEEKDAYS },
    { id: 7, time: '22:00', end: '22:30', label: 'Wind down', detail: 'read, no screens', days: EVERY },
  ],
  quests: [
    { id: 1, label: 'Book flights for Lisbon', priority: 'urgent', done: false },
    { id: 2, label: 'Renew passport', priority: 'urgent', done: false },
    { id: 3, label: "Mum's birthday present", priority: 'soon', done: false },
    { id: 4, label: 'Plan long run for Sunday', priority: 'soon', done: false },
    { id: 5, label: 'Sort out pension paperwork', priority: 'low', done: false },
    { id: 6, label: 'Back up phone photos', priority: 'low', done: true },
    { id: 7, label: 'Cancel unused gym class', priority: 'soon', done: true },
  ],
  campaigns: [
    { id: 1, label: 'Run a half marathon', progress: 64, color: 'fire' },
    { id: 2, label: 'Save £3,000 emergency fund', progress: 45, color: 'ice' },
    { id: 3, label: 'Read 24 books this year', progress: 83, color: 'gold' },
    { id: 4, label: 'Hold a conversation in Spanish', progress: 30, color: 'storm' },
  ],
  treasury: {
    month,
    pay: [{ id: 1, date: `${month}-01`, amount: 2350 }],
    expenses: [
      { id: 1, label: 'Rent', amount: -950, fixed: true },
      { id: 2, label: 'Bills', amount: -140, fixed: true },
      { id: 3, label: 'Groceries', amount: -185, fixed: false },
      { id: 4, label: 'Subscriptions', amount: -42, fixed: true },
      { id: 5, label: 'Eating out', amount: -76, fixed: false },
      { id: 6, label: 'Savings', amount: -300, fixed: true },
    ],
  },
  motto: 'Small steps, every day.',
  theme: 'light',
  countdowns: [
    { id: 1, label: 'Christmas', date: `${today.getFullYear()}-12-25`, yearly: true },
    { id: 2, label: 'New Year', date: `${today.getFullYear() + 1}-01-01`, yearly: true },
    { id: 3, label: 'Lisbon trip', date: `${today.getFullYear() + 1}-02-13`, yearly: false },
    { id: 4, label: 'Half marathon', date: `${today.getFullYear() + 1}-03-21`, yearly: false },
  ],
  review: { sections: { sleep: true, habits: true, health: true, money: true, mood: true, insights: true } },
  glance: { show: true },
  moods,
  weather: { place: { name: 'London', detail: 'England, United Kingdom', lat: 51.5072, lon: -0.1276 } },
  streaks: { duolingo: '', chess: '' },
  layout: [
    ['weather', 'habits', 'health', 'mood'],
    ['schedule', 'tasks'],
    ['review', 'countdowns', 'goals', 'money'],
  ],
  archive: { habits: archiveHabits, treasury: [], vitals: vitalsArchive },
};

fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(path.join(dir, 'garmin'), { recursive: true });
fs.writeFileSync(path.join(dir, 'data.json'), JSON.stringify({ version: 12, savedAt: new Date().toISOString(), data }, null, 2));
fs.writeFileSync(path.join(dir, 'garmin', 'history.json'), JSON.stringify({ days: history }, null, 2));
const t = history[key(ago(1))];
fs.writeFileSync(path.join(dir, 'garmin', 'garmin.json'), JSON.stringify({ ...t, date: key(today), steps: 7342, sleepHours: 7.6, sleepScore: 84 }, null, 2));
console.log('demo data written to', dir);
