import React from 'react';
import ReactDOM from 'react-dom/client';
import AdminHubApp from './AdminHubApp';
import './index.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <AdminHubApp />
    </React.StrictMode>
  );
}
