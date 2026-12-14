// The dashboard's modules: one panel each. Where they go is in layout.js.
import WeatherPanel from './components/WeatherPanel';
import CountdownsPanel from './components/CountdownsPanel';
import HabitsPanel from './components/HabitsPanel';
import MoodPanel from './components/MoodPanel';
import ReviewPanel from './components/ReviewPanel';
import VitalsPanel from './components/VitalsPanel';
import SchedulePanel from './components/SchedulePanel';
import QuestsPanel from './components/QuestsPanel';
import CampaignsPanel from './components/CampaignsPanel';
import TreasuryPanel from './components/TreasuryPanel';
import StravaPanel from './components/StravaPanel';
import SpotifyPanel from './components/SpotifyPanel';

// `title` is the key of the module's name in copy.js, so themes can rename it
export const MODULES = {
  weather:    { title: 'weather',    Component: WeatherPanel,    about: 'Now, the next 12 hours and 3 days' },
  countdowns: { title: 'countdowns', Component: CountdownsPanel, about: 'Days until the dates you care about' },
  habits:   { title: 'habits',   Component: HabitsPanel,    about: 'Daily habits with streaks' },
  health:   { title: 'health',   Component: VitalsPanel,    about: 'Steps, sleep, water and Garmin stats' },
  schedule: { title: 'schedule', Component: SchedulePanel,  about: 'Calendar and your routine' },
  tasks:    { title: 'tasks',    Component: QuestsPanel,    about: 'To-do list with priorities' },
  goals:    { title: 'goals',    Component: CampaignsPanel, about: 'Long-term goals with progress' },
  money:    { title: 'money',    Component: TreasuryPanel,  about: 'Pay, expenses and what’s left' },
  review:   { title: 'review',   Component: ReviewPanel,    about: 'Your week: sleep, habits and insights' },
  mood:     { title: 'mood',     Component: MoodPanel,      about: 'How you feel each day' },
  strava:   { title: 'strava',   Component: StravaPanel,    about: 'Runs, rides and workouts from Strava' },
  spotify:  { title: 'spotify',  Component: SpotifyPanel,   about: 'What you play, and your week in music' },
};
