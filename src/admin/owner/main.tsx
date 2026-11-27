import React from 'react';
import ReactDOM from 'react-dom/client';
import AdminOwnerApp from './AdminOwnerApp';
import { CaroLC } from '../../components/AmbientCaroBackground';
import { AnalyticsProvider } from '../../analytics';
import './index.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <AnalyticsProvider>
        <div className="min-h-screen w-full relative flex flex-col font-['Nunito',sans-serif] text-[#1e293b]">
          <CaroLC />
          <main className="flex-1 w-full relative z-10 overflow-y-auto">
            <AdminOwnerApp />
          </main>
        </div>
      </AnalyticsProvider>
    </React.StrictMode>
  );
}
