// A made-up dashboard ("Alex"), dated around `now`, for the live demo on the
// product page and the README previews. Never anyone's real data.
//
// makeDemo(now) → {
//   record    the dashboard's saved data, as data.json holds it
//   garmin    { today, history }       what Garmin sync would have written
//   strava    { activities file }      this year's activities
//   spotify   { plays, top, now() }    the listening log and what's playing
// }
// The same seed gives the same dashboard every time, just moved to today.
import { wordInfo } from '../moodmeter.js';

const pad = n => String(n).padStart(2, '0');
const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function makeDemo(nowArg = new Date()) {
  const now = new Date(nowArg);
  const today = new Date(now); today.setHours(12, 0, 0, 0);
  const dayIdx = (today.getDay() + 6) % 7; // Monday = 0
  const ago = n => { const d = new Date(today); d.setDate(d.getDate() - n); return d; };
  const monday = ago(dayIdx);

  // Deterministic "random"
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const between = (a, b) => a + rnd() * (b - a);
  const round = (n, p = 0) => Math.round(n * 10 ** p) / 10 ** p;

  // ── Habits ──
  const habitLabels = ['Morning run', 'Read 20 pages', 'Meditate', 'Stretch', 'No phone after 10pm', 'Journal'];
  const habitOdds = [0.7, 0.85, 0.6, 0.5, 0.65, 0.8];
  const weekPips = (upto = 7) => habitOdds.map(p => Array.from({ length: 7 }, (_, i) => i < upto && rnd() < p));
  const toHabits = (pips) => habitLabels.map((label, i) => ({ id: i + 1, label, pips: pips[i], ...(i === 0 ? { strava: 'run' } : {}) }));
  const thisWeek = weekPips(dayIdx + 1);
  const archiveHabits = [3, 2, 1].map(w => {
    const d = new Date(monday); d.setDate(d.getDate() - 7 * w);
    return { week: key(d), habits: toHabits(weekPips()) };
  });

  // ── Sleep, steps and mood over five weeks ──
  const vitalsArchive = [];
  const history = {};
  const moods = [];
  const notes = ['Good run', 'Busy day', 'Slept well', 'Tired', 'Productive', 'Saw friends', ''];
  for (let n = 35; n >= 1; n--) {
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
      date, account: 'Alex', syncedAt: now.toISOString(), steps, stepGoal: 10000, sleepHours, sleepScore,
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

  // ── Strava: runs, rides and the gym since 1 January (and 8 weeks, early in the year) ──
  const activities = [];
  const start = new Date(Math.min(new Date(today.getFullYear(), 0, 1), ago(63)));
  let aid = 1000;
  for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
    const wd = (d.getDay() + 6) % 7;
    const date = key(d);
    const add = (sport, name, hour, km, mins, elev) => {
      const at = new Date(d); at.setHours(hour, Math.floor(rnd() * 50), 0, 0);
      if (at > now) return;
      activities.push({
        id: aid++, name, sport, date, start: `${date}T${pad(hour)}:${pad(at.getMinutes())}:00`,
        distance: Math.round(km * 1000), movingTime: Math.round(mins * 60), elevation: Math.round(elev),
        ...(sport === 'Run' ? { avgHr: Math.round(between(142, 158)) } : {}),
      });
    };
    if ([0, 2, 4].includes(wd) && rnd() < 0.85) { const km = round(between(5, 9), 1); add('Run', wd === 2 ? 'Tempo run' : 'Morning run', 7, km, km * between(5.1, 5.8), between(20, 70)); }
    if (wd === 6 && rnd() < 0.8) { const km = round(between(12, 19), 1); add('Run', 'Long run', 9, km, km * between(5.6, 6.2), between(60, 160)); }
    if (wd === 5 && rnd() < 0.6) { const km = round(between(30, 55), 1); add('Ride', 'Saturday ride', 10, km, km * between(2.2, 2.7), between(200, 600)); }
    if ([1, 3].includes(wd) && rnd() < 0.75) add('WeightTraining', 'Strength', 18, 0, between(45, 70), 0);
  }
  activities.sort((a, b) => b.start.localeCompare(a.start));

  // ── Spotify: four weeks of listening ──
  const ARTISTS = [
    ['Fred again..', ['Delilah (pull me out of this)', 'Jungle', 'Turn On The Lights again..']],
    ['Bonobo', ['Kerala', 'Cirrus', 'Otomo']],
    ['Phoebe Bridgers', ['Motion Sickness', 'Kyoto', 'Scott Street']],
    ['Khruangbin', ['Maria También', 'Time (You and I)']],
    ['Kaytranada', ['10%', 'Glowed Up']],
    ['Little Simz', ['Venom', 'Gorilla']],
    ['Fontaines D.C.', ['Starburster', 'Favourite']],
    ['Nils Frahm', ['Says', 'All Melody']],
  ];
  const plays = [];
  for (let back = 27; back >= 0; back--) {
    const day = ago(back);
    const n = Math.round(between(5, 18));
    for (let i = 0; i < n; i++) {
      const hour = [7, 8, 9, 13, 17, 18, 19, 20, 21, 22][Math.floor(rnd() * 10)];
      const at = new Date(day); at.setHours(hour, Math.floor(rnd() * 60), Math.floor(rnd() * 60), 0);
      if (at > now) continue;
      const [artist, tracks] = ARTISTS[Math.min(ARTISTS.length - 1, Math.floor(rnd() ** 1.6 * ARTISTS.length))];
      const name = tracks[Math.floor(rnd() * tracks.length)];
      plays.push({ at: at.toISOString(), id: `${artist}|${name}`, name, artists: [artist], album: null, image: null, ms: Math.round(between(150, 300) * 1000), url: 'https://open.spotify.com' });
    }
  }
  plays.sort((a, b) => b.at.localeCompare(a.at));
  const top = {
    syncedAt: now.toISOString(),
    artists: ARTISTS.slice(0, 6).map(([name]) => ({ name, image: null, url: 'https://open.spotify.com' })),
    tracks: ARTISTS.slice(0, 6).map(([name, tracks]) => ({ name: tracks[0], artists: [name], image: null, url: 'https://open.spotify.com', ms: 220000 })),
  };
  // What's playing: a song that's always partway through
  const nowPlaying = () => {
    const durationMs = 245000;
    return {
      playing: true, name: 'Delilah (pull me out of this)', artists: ['Fred again..'], image: null,
      url: 'https://open.spotify.com', durationMs, progressMs: Date.now() % durationMs,
    };
  };

  // ── The dashboard ──
  const month = `${today.getFullYear()}-${pad(today.getMonth() + 1)}`;
  const EVERY = [0, 1, 2, 3, 4, 5, 6], WEEKDAYS = [0, 1, 2, 3, 4];
  const ranThisYear = activities.filter(a => a.sport === 'Run' && a.date >= `${today.getFullYear()}-01-01`).reduce((t, a) => t + a.distance, 0) / 1000;

  const data = {
    hero: { name: 'Alex', title: 'Personal dashboard', avatar: { animal: 'fox' } },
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
      { id: 1, label: 'Run 2,000 km this year', progress: Math.min(100, Math.round((ranThisYear / 2000) * 100)), color: 'fire', strava: { sport: 'run', metric: 'km', target: 2000 } },
      { id: 2, label: 'Save £3,000 emergency fund', progress: 45, color: 'ice' },
      { id: 3, label: 'Read 24 books this year', progress: 83, color: 'gold' },
      { id: 4, label: 'Hold a conversation in Spanish', progress: 30, color: 'storm' },
    ],
    treasury: {
      month,
      pay: [{ id: 1, date: `${month}-01`, amount: 2350, source: 'Pay' }],
      expenses: [
        { id: 1, label: 'Rent', amount: -950, fixed: true },
        { id: 2, label: 'Bills', amount: -140, fixed: true },
        { id: 3, label: 'Groceries', amount: -185, fixed: false },
        { id: 5, label: 'Eating out', amount: -76, fixed: false },
        { id: 6, label: 'Savings', amount: -300, fixed: true },
      ],
      subscriptions: [
        { id: 11, label: 'Netflix', amount: 10.99, every: 'month' },
        { id: 12, label: 'Spotify', amount: 11.99, every: 'month' },
        { id: 13, label: 'Gym', amount: 8.5, every: 'week' },
        { id: 14, label: 'iCloud', amount: 2.99, every: 'month' },
        { id: 15, label: 'Amazon Prime', amount: 95, every: 'year' },
      ],
    },
    motto: 'Small steps, every day.',
    theme: 'light',
    countdowns: [
      { id: 1, label: 'Christmas', date: `${today.getFullYear()}-12-25`, yearly: true },
      { id: 2, label: 'New Year', date: `${today.getFullYear() + 1}-01-01`, yearly: true },
      { id: 3, label: 'Lisbon trip', date: key(new Date(today.getFullYear(), today.getMonth() + 2, 13)), yearly: false },
      { id: 4, label: 'Half marathon', date: key(new Date(today.getFullYear(), today.getMonth() + 3, 21)), yearly: false },
    ],
    review: { sections: { sleep: true, habits: true, health: true, money: true, mood: true, insights: true } },
    glance: { show: true },
    moods,
    notes: { text: 'Plumber: 07700 900123 (Thurs AM)\nGift ideas for Sam: running vest, that ramen cookbook\nCheck the boiler pressure before the weekend', editedAt: now.toISOString() },
    focus: {
      mode: 'focus',
      round: { date: key(today), n: 2 },
      log: Object.fromEntries([2, 4, 3, 0, 5, 2, 1].map((n, i) => [key(ago(i)), { sessions: n, minutes: n * 25 }]).filter(([, d]) => d.sessions)),
    },
    weather: { place: { name: 'London', detail: 'England, United Kingdom', lat: 51.5072, lon: -0.1276 } },
    streaks: { duolingo: '', chess: '' },
    strava: { units: 'km' },
    layout: [
      ['weather', 'habits', 'health', 'strava', 'focus'],
      ['schedule', 'mood', 'tasks', 'spotify'],
      ['review', 'money', 'mail', 'countdowns', 'notes'],
    ],
    archive: { habits: archiveHabits, treasury: [], vitals: vitalsArchive },
  };

  const yesterday = history[key(ago(1))];
  return {
    record: { version: 12, savedAt: now.toISOString(), data },
    garmin: {
      today: { ...yesterday, date: key(today), steps: 7342, sleepHours: 7.6, sleepScore: 84 },
      history: { days: Object.values(history) },
    },
    strava: { syncedAt: now.toISOString(), since: key(start), athlete: { id: 1, name: 'Alex' }, activities },
    spotify: { syncedAt: now.toISOString(), plays, top, nowPlaying },
    mail: (() => {
      const minsAgo = (m) => new Date(now.getTime() - m * 60000).toISOString();
      const msg = (id, from, subject, mins, important = false) => ({ id, from, subject, at: minsAgo(mins), important, link: 'https://mail.google.com' });
      return {
        accounts: [
          { id: 'personal', provider: 'gmail', label: 'Personal', email: 'alex@example.com', connected: true, syncedAt: minsAgo(2), unread: 6, messages: [
            msg('p1', 'Sam Lee', 'Saturday? Thinking ramen then the cinema', 18, true),
            msg('p2', 'Tesco', 'Your delivery is booked for Thursday', 95),
            msg('p3', 'Strava', 'You set a new 5k best 🎉', 260),
            msg('p4', 'Mum', 'Christmas plans', 1500, true),
          ] },
          { id: 'work', provider: 'outlook', label: 'Work', email: 'alex@work.example', connected: true, syncedAt: minsAgo(2), unread: 3, messages: [
            { ...msg('w1', 'Priya Shah', 'Q1 planning: agenda for Monday', 42, true), link: 'https://outlook.office.com' },
            { ...msg('w2', 'IT Service Desk', 'Your laptop refresh is ready', 330), link: 'https://outlook.office.com' },
          ] },
        ],
      };
    })(),
  };
}
