/**
 * browse was Xplorer until 2026-12: its saved state (localStorage) used `xplorer:` / `xplorer-` keys, and saved
 * tabs, layouts and bookmarks hold `xplorer://` paths. Imported first in main.tsx, so it runs before anything reads
 * a setting: every old key is copied once to its `browse` name, with `xplorer://` paths in its value rewritten.
 * A key that already exists under the new name is never overwritten, and the old keys stay as they were.
 * `fromLegacyPath` reads an old path that arrives another way.
 */

const LEGACY_SCHEME = 'xplorer://';
const SCHEME = 'browse://';
const LEGACY_KEY = /^xplorer([:-])/;

/** An `xplorer://…` path as its `browse://…` equivalent; any other path unchanged. */
export const fromLegacyPath = (path: string): string =>
  path.startsWith(LEGACY_SCHEME) ? SCHEME + path.slice(LEGACY_SCHEME.length) : path;

/** Copy every `xplorer…` key to its `browse…` name (once). Returns how many were copied. */
export const migrateLegacyStorage = (storage: Storage = window.localStorage): number => {
  let copied = 0;
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key && LEGACY_KEY.test(key)) keys.push(key);
  }
  for (const key of keys) {
    const next = key.replace(LEGACY_KEY, 'browse$1');
    const value = storage.getItem(key);
    if (value === null || storage.getItem(next) !== null) continue;
    storage.setItem(next, value.split(LEGACY_SCHEME).join(SCHEME));
    copied++;
  }
  return copied;
};

try {
  migrateLegacyStorage();
} catch (error) {
  console.warn('[legacy-names] could not migrate saved state', error);
}
