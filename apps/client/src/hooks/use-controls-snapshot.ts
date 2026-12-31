import { useEffect } from 'react';
import { snapshotControls } from '@chris/ui';

// Answers the agents' control snapshot (glasshost's socket, controls.py): glasshost asks the page with the event
// `controls-snapshot-request`, and the page replies with its registry through the `controls_snapshot_reply` command,
// which glasshost takes (it never reaches Browse's backend). Outside glasshost (picker, BROWSE_NO_GLASS) there is no
// asker, so nothing happens.
export function useControlsSnapshot(): void {
  useEffect(() => {
    let off: (() => void) | undefined;
    let cancelled = false;
    (async () => {
      try {
        const [{ listen }, { invoke }] = await Promise.all([
          import('@tauri-apps/api/event'),
          import('@tauri-apps/api/core'),
        ]);
        const unlisten = await listen<number>('controls-snapshot-request', (e) => {
          void invoke('controls_snapshot_reply', { id: e.payload, tree: JSON.stringify(snapshotControls()) });
        });
        if (cancelled) unlisten();
        else off = unlisten;
      } catch {
        // not running under glasshost / Tauri: nothing asks
      }
    })();
    return () => {
      cancelled = true;
      off?.();
    };
  }, []);
}
