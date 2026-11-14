import React from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { AppShell } from './AppShell';

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(
    <React.StrictMode>
      <AppShell />
    </React.StrictMode>
  );
}
