import React from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { CaroLC } from '../components/AmbientCaroBackground';
import SettingsApp from './SettingsApp';

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(
    <React.StrictMode>
      <div className="min-h-screen w-full relative flex flex-col font-['Nunito',sans-serif] text-[#1e293b]">
        <CaroLC />
        <main className="flex-1 w-full relative z-10 overflow-y-auto">
          <SettingsApp />
        </main>
      </div>
    </React.StrictMode>
  );
}
