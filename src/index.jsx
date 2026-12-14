import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import { StoreProvider } from './store';
import { GarminProvider } from './garmin';
import { CalendarProvider } from './calendar';
import { StravaProvider } from './strava';
import { SpotifyProvider } from './spotify';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <StoreProvider>
    <GarminProvider>
      <CalendarProvider>
        <StravaProvider>
          <SpotifyProvider>
            <App />
          </SpotifyProvider>
        </StravaProvider>
      </CalendarProvider>
    </GarminProvider>
  </StoreProvider>
);
