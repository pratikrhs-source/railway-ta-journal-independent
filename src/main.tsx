import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register Service Worker in production for full offline PWA caching of app assets, fonts & PDF libraries.
// In dev mode, clean up any stale dev Service Workers so they cannot interfere with downloads.
// Employee details and journey entries are never cached or persisted.
if (import.meta.env.PROD) {
  registerSW({
    immediate: true,
  });
} else if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  void navigator.serviceWorker
    .getRegistrations()
    .then((regs) => Promise.all(regs.map((reg) => reg.unregister())))
    .catch(() => {
      // Ignore cleanup errors in restricted frames
    });
}

createRoot(document.getElementById('root')!).render(<App />);
