import { createRoot } from 'react-dom/client';
import './i18n';
import App from './App';
import './index.css';

// browse follows the desktop-wide theme (`ui-theme <name>`)
import { installSystemTheme } from './lib/system-theme';
import { loadPicker } from './lib/picker';
installSystemTheme();

window.addEventListener('unhandledrejection', (event) => {
  console.error('[Unhandled Promise Rejection]', event.reason);
});

// Picker mode (browse as another app's file dialog) is decided before the first render.
loadPicker().finally(() => {
  createRoot(document.getElementById('root')!).render(<App />);
});
