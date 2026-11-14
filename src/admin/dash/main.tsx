import React from 'react';
import ReactDOM from 'react-dom/client';
import AdminDashApp from './AdminDashApp';
import './index.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <AdminDashApp />
    </React.StrictMode>
  );
}
