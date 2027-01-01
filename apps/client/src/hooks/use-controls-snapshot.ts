import { useEffect } from 'react';
import { connectControls } from '@chris/ui';

// Answers the agents through glasshost's control socket (controls.py): snapshots of the live controls, and presses
// of the declared ones (docs/local-agent.md → The desktop). Outside glasshost (picker, BROWSE_NO_GLASS) nothing asks,
// so nothing happens.
export function useControlsSnapshot(): void {
  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    (async () => {
      try {
        const [{ listen }, { invoke }] = await Promise.all([import('@tauri-apps/api/event'), import('@tauri-apps/api/core')]);
        if (!cancelled) stop = connectControls(listen, invoke);
      } catch {
        // not running under glasshost / Tauri: nothing asks
      }
    })();
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);
}
