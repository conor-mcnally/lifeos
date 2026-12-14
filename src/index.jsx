import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import { StoreProvider } from './store';
import { GarminProvider } from './garmin';
import { CalendarProvider } from './calendar';
import { StravaProvider } from './strava';
import { SpotifyProvider } from './spotify';

// The live demo (built with VITE_DEMO=1 for the product page) answers the
// dashboard's requests itself, with a made-up dashboard; see src/demo/
const DEMO = import.meta.env.VITE_DEMO === '1';

function DemoBar() {
  return (
    <div data-demo-bar className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-accent px-4 py-1.5 text-center text-xs text-on-accent">
      <span><span className="font-semibold">Live demo</span> with made-up data. Click around: changes stay in this tab and reset when you reload.</span>
      <a href="../" className="rounded-full bg-on-accent/15 px-2.5 py-0.5 font-semibold hover:bg-on-accent/25">← About LifeOS</a>
      <a href="../#download" className="rounded-full bg-on-accent px-2.5 py-0.5 font-semibold text-accent hover:opacity-90">Download</a>
    </div>
  );
}

async function start() {
  if (DEMO) (await import('./demo/shim')).installDemo();
  ReactDOM.createRoot(document.getElementById('root')).render(
    <StoreProvider>
      <GarminProvider>
        <CalendarProvider>
          <StravaProvider>
            <SpotifyProvider>
              {DEMO && <DemoBar />}
              <App />
            </SpotifyProvider>
          </StravaProvider>
        </CalendarProvider>
      </GarminProvider>
    </StoreProvider>
  );
}
start();
