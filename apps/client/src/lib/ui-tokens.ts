import { TauriAPI } from '@/lib/tauri-api';

// browse: load the desktop's design tokens (--ui-* CSS variables) for the "system" theme.
// Re-read when the window regains focus, so `ui-build` changes show up without a restart.

const STYLE_ID = 'ui-tokens';

const applyUiTokens = async (): Promise<void> => {
  let css: string | null;
  try {
    css = await TauriAPI.readUiTokens();
  } catch {
    return; // not running in Tauri (web/tests): the theme's fallbacks apply
  }
  let el = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!css) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement('style');
    el.id = STYLE_ID;
    document.head.appendChild(el);
  }
  if (el.textContent !== css) el.textContent = css;
};

export const installUiTokens = (): void => {
  void applyUiTokens();
  window.addEventListener('focus', () => void applyUiTokens());
};
