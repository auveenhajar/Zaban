import { createRoot } from 'react-dom/client';
import { cloudEnabled } from './cloud';
import { App } from './App';
import { CloudApp } from './CloudApp';
import './style.css';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  void navigator.serviceWorker
    .register('./sw.js', { updateViaCache: 'none' })
    .then((registration) => {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && navigator.onLine) void registration.update().catch(() => {});
      });
    })
    .catch(() => {});
}

createRoot(document.getElementById('root')!).render(cloudEnabled ? <CloudApp /> : <App />);
