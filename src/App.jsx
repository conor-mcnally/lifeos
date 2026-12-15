import React, { useEffect, useState } from 'react';
import Header from './components/Header';
import Dashboard from './components/Dashboard';
import Glance from './components/Glance';
import UpdateBanner from './components/UpdateBanner';
import Footer from './components/Footer';
import GarminDialog from './components/GarminDialog';
import CalendarDialog from './components/CalendarDialog';
import StravaDialog from './components/StravaDialog';
import SpotifyDialog from './components/SpotifyDialog';
import { StravaSync } from './strava';
import { PageArt } from './components/HeaderArt';
import Celebrations from './components/Celebrate';
import Ambient, { AmbientSetting } from './components/Ambient';
import { useSection } from './store';

export default function App() {
  const [customising, setCustomising] = useState(false);
  const [ambient, setAmbient] = useSection('ambient');

  // Escape leaves Customise
  useEffect(() => {
    if (!customising) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setCustomising(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [customising]);

  return (
    <div className="app-page min-h-screen">
      <PageArt />
      <div className="relative z-10 mx-auto flex min-h-screen max-w-[1600px] flex-col gap-5 px-6 py-5">
        <Header customising={customising} onCustomise={() => setCustomising(c => !c)} />
        <UpdateBanner />
        <Glance customising={customising} />
        {customising && <AmbientSetting ambient={ambient} setAmbient={setAmbient} />}
        <div className="flex-1">
          <Dashboard customising={customising} />
        </div>
        <Footer />
      </div>

      <GarminDialog />
      <CalendarDialog />
      <StravaDialog />
      <SpotifyDialog />
      <StravaSync />
      <Ambient paused={customising} />
      <Celebrations />
    </div>
  );
}
