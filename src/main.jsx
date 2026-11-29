import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Global safety error trap to display any unhandled error on screen instead of a blank white screen
window.addEventListener('error', (e) => {
  console.error('Unhandled window error:', e.error || e.message);
  const root = document.getElementById('root');
  if (root && root.innerHTML.includes('Loading Counter...')) {
    root.innerHTML = `
      <div style="min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #fafaf9; font-family: sans-serif; text-align: center; padding: 24px;">
        <div style="font-size: 40px; margin-bottom: 12px;">⚠️</div>
        <div style="font-size: 18px; font-weight: 800; color: #1c1917; margin-bottom: 6px;">App Initialization Error</div>
        <div style="font-size: 12px; color: #b91c1c; background: #fee2e2; padding: 8px 12px; border-radius: 8px; max-width: 320px; word-break: break-all; margin-bottom: 20px;">
          ${e.message || 'Unknown error'}
        </div>
        <button onclick="localStorage.clear(); location.reload();" style="background: #C06B58; color: white; border: none; padding: 10px 20px; border-radius: 12px; font-weight: 700; font-size: 13px; cursor: pointer;">
          Clear Cache & Reload
        </button>
      </div>
    `;
  }
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
