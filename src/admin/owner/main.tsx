import React from 'react';
import ReactDOM from 'react-dom/client';
import AdminOwnerApp from './AdminOwnerApp';
import './index.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <AdminOwnerApp />
    </React.StrictMode>
  );
}
