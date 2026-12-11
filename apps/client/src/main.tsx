import { createRoot } from 'react-dom/client';
import './i18n';
import App from './App';
import './index.css';

// browse follows the desktop-wide theme (`ui-theme <name>`)
import { installSystemTheme } from './lib/system-theme';
installSystemTheme();

window.addEventListener('unhandledrejection', (event) => {
  console.error('[Unhandled Promise Rejection]', event.reason);
});

createRoot(document.getElementById('root')!).render(<App />);
