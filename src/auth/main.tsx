import React from 'react';
import ReactDOM from 'react-dom/client';
import LoginApp from './LoginApp';
import RegisterApp from './RegisterApp';
import RecoveryApp from './RecoveryApp';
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
      <ComponentToRender />
    </React.StrictMode>
  );
}
