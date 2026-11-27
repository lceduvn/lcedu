import React from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import Navbar from '../components/Navbar';
import { CaroLC } from '../components/AmbientCaroBackground';
import { TimetableApp } from './TimetableApp';
import { AnalyticsProvider } from '../analytics';

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(
    <React.StrictMode>
      <AnalyticsProvider>
        <div className="min-h-screen w-full relative flex flex-col font-['Nunito',sans-serif] text-[#1e293b]">
          <CaroLC />
          <div className="shrink-0 z-50 w-full">
            <Navbar />
          </div>
          <main className="flex-1 w-full relative z-10 overflow-y-auto">
            <TimetableApp />
          </main>
        </div>
      </AnalyticsProvider>
    </React.StrictMode>
  );
}
