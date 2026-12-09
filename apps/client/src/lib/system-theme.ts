import { followSystemTheme } from '@chris/tokens/runtime';
import { TauriAPI } from '@/lib/tauri-api';

// browse follows the desktop-wide theme (chosen with `ui-theme <name>`): the shared theme.css
// holds every theme as :root[data-theme="<name>"], this only sets the attribute.
export const installSystemTheme = (): void => {
  followSystemTheme(
    () => TauriAPI.readSystemTheme(),
    3000,
    () => TauriAPI.readThemeOverrides(),
  );
};
