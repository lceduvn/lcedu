import React from 'react';
import ReactDOM from 'react-dom/client';
import LoginApp from './LoginApp';
import RegisterApp from './RegisterApp';
import RecoveryApp from './RecoveryApp';
import { CaroLC } from '../components/AmbientCaroBackground';
import { AnalyticsProvider } from '../analytics';
import './index.css';

const container = document.getElementById('root');
if (container) {
  const root = ReactDOM.createRoot(container);
  const dataMode = container.getAttribute('data-mode');
  const path = window.location.pathname.toLowerCase();

  let ComponentToRender = LoginApp;

  if (dataMode === 'register' || path.includes('/auth/register')) {
    ComponentToRender = RegisterApp;
  } else if (dataMode === 'recovery' || path.includes('/auth/recovery')) {
    ComponentToRender = RecoveryApp;
  } else {
    ComponentToRender = LoginApp;
  }

  root.render(
    <React.StrictMode>
      <AnalyticsProvider>
        <div className="min-h-screen w-full relative flex flex-col font-['Nunito',sans-serif] text-[#1e293b]">
          <CaroLC />
          <main className="flex-1 w-full relative z-10 overflow-y-auto">
            <ComponentToRender />
          </main>
        </div>
      </AnalyticsProvider>
    </React.StrictMode>
  );
}
