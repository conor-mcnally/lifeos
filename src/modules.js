// The dashboard's modules: one panel each. Where they go is in layout.js.
//
// Archived (kept in the code and in your data, but not shown anywhere, until
// it's rebuilt properly):
//   goals   components/CampaignsPanel.jsx, data in `campaigns`. To bring it
//           back: add it here and to MODULE_IDS in layout.js (and to
//           INTRODUCED there, so it reappears on existing dashboards).
import WeatherPanel from './components/WeatherPanel';
import CountdownsPanel from './components/CountdownsPanel';
import HabitsPanel from './components/HabitsPanel';
import MoodPanel from './components/MoodPanel';
import ReviewPanel from './components/ReviewPanel';
import VitalsPanel from './components/VitalsPanel';
import SchedulePanel from './components/SchedulePanel';
import QuestsPanel from './components/QuestsPanel';
import TreasuryPanel from './components/TreasuryPanel';
import StravaPanel from './components/StravaPanel';
import SpotifyPanel from './components/SpotifyPanel';
import NotesPanel from './components/NotesPanel';
import MailPanel from './components/MailPanel';
import FocusPanel from './components/FocusPanel';

// `title` is the key of the module's name in copy.js, so themes can rename it
export const MODULES = {
  weather:    { title: 'weather',    Component: WeatherPanel,    about: 'Now, the next 12 hours and 3 days' },
  countdowns: { title: 'countdowns', Component: CountdownsPanel, about: 'Days until the dates you care about' },
  habits:   { title: 'habits',   Component: HabitsPanel,    about: 'Daily habits with streaks' },
  health:   { title: 'health',   Component: VitalsPanel,    about: 'Steps, sleep, water and Garmin stats' },
  schedule: { title: 'schedule', Component: SchedulePanel,  about: 'Calendar and your routine' },
  tasks:    { title: 'tasks',    Component: QuestsPanel,    about: 'To-do list with priorities' },
  money:    { title: 'money',    Component: TreasuryPanel,  about: 'Pay, expenses and what’s left' },
  review:   { title: 'review',   Component: ReviewPanel,    about: 'Your week: sleep, habits and insights' },
  mood:     { title: 'mood',     Component: MoodPanel,      about: 'How you feel each day' },
  strava:   { title: 'strava',   Component: StravaPanel,    about: 'Runs, rides and workouts from Strava' },
  spotify:  { title: 'spotify',  Component: SpotifyPanel,   about: 'What you play, and your week in music' },
  notes:    { title: 'notes',    Component: NotesPanel,     about: 'A scratchpad for anything to remember' },
  mail:     { title: 'mail',     Component: MailPanel,      about: 'Unread email from Gmail and Outlook' },
  focus:    { title: 'focus',    Component: FocusPanel,     about: 'A pomodoro timer: focus, then a break' },
};
