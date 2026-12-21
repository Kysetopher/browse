/**
 * Transport layer: talks to the Rust backend through Tauri's IPC.
 *
 * browse only runs as a Tauri app; there is no HTTP backend.
 */

/** Returns true when running inside a Tauri webview (false in tests / a plain browser). */
export const isTauri = (): boolean =>
  typeof window !== 'undefined' && ('__TAURI_INTERNALS__' in window || '__TAURI__' in window);

// ---------------------------------------------------------------------------
// Command transport
// ---------------------------------------------------------------------------

/** Send a command to the backend (`invoke(command, args)`) and return the result. */
export const transport = async <T = unknown>(
  command: string,
  args?: Record<string, unknown>,
): Promise<T> => {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<T>(command, args);
};

// ---------------------------------------------------------------------------
// Asset URL conversion
// ---------------------------------------------------------------------------

// Eagerly cache Tauri's own convertFileSrc so we use the exact same encoding
let _tauriConvertFileSrc: ((path: string, protocol?: string) => string) | null = null;
if (isTauri()) {
  import('@tauri-apps/api/core')
    .then((m) => {
      _tauriConvertFileSrc = m.convertFileSrc;
    })
    .catch((err) => console.warn('[Transport] Failed to load convertFileSrc:', err));
}

/** Convert a local file path to a URL the webview can load (Tauri's `convertFileSrc`). */
export const convertAssetUrl = (filePath: string): string => {
  if (_tauriConvertFileSrc) return _tauriConvertFileSrc(filePath);
  // Fallback before the dynamic import resolves
  return `https://asset.localhost/${encodeURIComponent(filePath)}`;
};

// ---------------------------------------------------------------------------
// Event listener
// ---------------------------------------------------------------------------

/** Subscribe to a backend event. Returns an unsubscribe function. */
export const listenToEvent = async <T = unknown>(
  event: string,
  callback: (payload: T) => void,
): Promise<() => void> => {
  const { listen } = await import('@tauri-apps/api/event');
  return listen(event, (e) => callback(e.payload as T));
};
