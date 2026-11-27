import React from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { AppShell } from './AppShell';
import { AnalyticsProvider } from '../../analytics';

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(
    <React.StrictMode>
      <AnalyticsProvider>
        <AppShell />
      </AnalyticsProvider>
    </React.StrictMode>
  );
}
