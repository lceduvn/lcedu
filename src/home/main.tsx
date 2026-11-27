import React from 'react';
import ReactDOM from 'react-dom/client';
import HomeApp from './HomeApp';
import { AnalyticsProvider } from '../analytics';
import './index.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <AnalyticsProvider>
        <HomeApp />
      </AnalyticsProvider>
    </React.StrictMode>
  );
}

