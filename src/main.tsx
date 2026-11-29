import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Purge legacy auto-login session tokens from localStorage across previous versions
try {
  if (typeof window !== 'undefined' && window.localStorage) {
    const legacyKeys = [
      'eus_auth_storage_v8',
      'eus_auth_storage_v7',
      'eus_auth_storage_v6',
      'eus_auth_storage_v5',
      'eus_auth_storage_v4',
      'eus_auth_storage',
    ];
    legacyKeys.forEach((key) => {
      try {
        const val = localStorage.getItem(key);
        if (val && val.includes('"isAuthenticated":true')) {
          localStorage.removeItem(key);
        }
      } catch {}
    });
  }
} catch {}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
