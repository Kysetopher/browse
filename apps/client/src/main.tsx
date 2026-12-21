// first: copies Xplorer-era saved state to its browse names before anything reads a setting (lib/legacy-names.ts)
import './lib/legacy-names';
import { createRoot } from 'react-dom/client';
import './i18n';
import App from './App';
import './index.css';

// browse follows the desktop-wide theme (`ui-theme <name>`)
import { installSystemTheme } from './lib/system-theme';
import { loadPicker } from './lib/picker';
installSystemTheme();

// Glass: browse's window is glasshost's (a transparent GTK 4 window; Linux) and the layers of the elevation ladder are
// see-through (tokens [glass]); the picker dialog and any other host keep the opaque look.
if ((window as unknown as { __GLASSHOST__?: boolean }).__GLASSHOST__) document.documentElement.setAttribute('data-glass', '');

window.addEventListener('unhandledrejection', (event) => {
  console.error('[Unhandled Promise Rejection]', event.reason);
});

// Picker mode (browse as another app's file dialog) is decided before the first render.
loadPicker().finally(() => {
  createRoot(document.getElementById('root')!).render(<App />);
});
