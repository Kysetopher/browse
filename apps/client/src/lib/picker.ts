/**
 * Picker mode: browse running as another app's Open/Save dialog (see apps/src-tauri/src/picker.rs).
 *
 * `loadPicker()` runs once before React renders; after that `getPicker()` is fixed for the process.
 * The chosen filter is small shared state (the pick bar sets it, every pane filters by it).
 */
import { useSyncExternalStore } from 'react';
import { TauriAPI, type PickFilter, type PickRequest } from '@/lib/tauri-api';
import { isTauri } from '@/lib/transport';

/** Window event: a file was double-clicked (Enter) in picker mode; detail = its path. */
export const PICK_FILE_EVENT = 'browse-pick-file';

let request: PickRequest | null = null;
let filterIndex: number | null = null;
const listeners = new Set<() => void>();

export const loadPicker = async (): Promise<void> => {
  if (!isTauri()) return;
  try {
    request = await TauriAPI.pickerRequest();
  } catch (err) {
    console.warn('[picker] could not read the pick request:', err);
    request = null;
  }
  if (request) {
    filterIndex = request.current_filter ?? (request.filters.length > 0 ? 0 : null);
    document.title = request.title;
  }
};

export const getPicker = (): PickRequest | null => request;
export const isPicker = (): boolean => request !== null;

const subscribe = (fn: () => void): (() => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export const setPickerFilter = (index: number | null): void => {
  filterIndex = index;
  listeners.forEach((fn) => fn());
};

export const usePickerFilter = (): PickFilter | null =>
  useSyncExternalStore(subscribe, () =>
    request && filterIndex != null ? (request.filters[filterIndex] ?? null) : null,
  );

export const usePickerFilterIndex = (): number | null =>
  useSyncExternalStore(subscribe, () => filterIndex);

/** Answer the app; browse exits. No paths = cancel. */
export const finishPick = (paths: string[]): void => {
  TauriAPI.pickerFinish(paths, filterIndex).catch((err: unknown) =>
    console.error('[picker] could not answer:', err),
  );
};

// ── Filter matching ─────────────────────────────────────────────────────────

const escapeRe = (ch: string) => ch.replace(/[.+^${}()|[\]\\*?]/g, '\\$&');

/**
 * Shell glob → RegExp: `*`, `?` and `[...]` classes. Electron/Chromium and GTK apps send their extensions as
 * `*.[pP][nN][gG]`; without classes no file passed and the picker showed every folder empty.
 */
const globToRegExp = (glob: string): RegExp => {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const ch = glob[i];
    if (ch === '*') re += '.*';
    else if (ch === '?') re += '.';
    else if (ch === '[') {
      const end = glob.indexOf(']', i + 2);
      if (end === -1) {
        re += '\\[';
        continue;
      }
      let body = glob.slice(i + 1, end);
      const negate = body.startsWith('!') || body.startsWith('^');
      if (negate) body = body.slice(1);
      // keep ranges (a-z), escape everything else
      const cls = body.replace(/[\\\]^[]/g, '\\$&');
      re += `[${negate ? '^' : ''}${cls}]`;
      i = end;
    } else re += escapeRe(ch);
  }
  return new RegExp(`^${re}$`, 'i');
};

// Extensions per mime family / type. Enough for the filters apps actually send ("Images", "PDF", ...).
const FAMILY_EXTENSIONS: Record<string, string[]> = {
  image: [
    'png',
    'jpg',
    'jpeg',
    'gif',
    'webp',
    'bmp',
    'svg',
    'tif',
    'tiff',
    'ico',
    'heic',
    'heif',
    'avif',
  ],
  video: ['mp4', 'mkv', 'webm', 'mov', 'avi', 'm4v', 'wmv', 'flv', 'mpg', 'mpeg'],
  audio: ['mp3', 'wav', 'flac', 'ogg', 'opus', 'm4a', 'aac', 'wma'],
  text: [
    'txt',
    'md',
    'csv',
    'tsv',
    'log',
    'html',
    'htm',
    'css',
    'js',
    'ts',
    'json',
    'xml',
    'yaml',
    'yml',
    'ini',
    'conf',
  ],
  font: ['ttf', 'otf', 'woff', 'woff2'],
};
const TYPE_EXTENSIONS: Record<string, string[]> = {
  'application/pdf': ['pdf'],
  'application/json': ['json'],
  'application/zip': ['zip'],
  'application/x-tar': ['tar'],
  'application/gzip': ['gz', 'tgz'],
  'application/x-7z-compressed': ['7z'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['docx'],
  'application/msword': ['doc'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['xlsx'],
  'application/vnd.ms-excel': ['xls'],
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['pptx'],
  'application/vnd.oasis.opendocument.text': ['odt'],
  'application/vnd.oasis.opendocument.spreadsheet': ['ods'],
  'image/jpeg': ['jpg', 'jpeg'],
  'image/svg+xml': ['svg'],
  'text/plain': ['txt'],
  'text/markdown': ['md', 'markdown'],
  'text/html': ['html', 'htm'],
  'text/csv': ['csv'],
};

const mimeMatches = (mime: string, ext: string): boolean => {
  const m = mime.toLowerCase();
  if (m === 'application/octet-stream' || m === '*/*') return true;
  const exact = TYPE_EXTENSIONS[m];
  if (exact) return exact.includes(ext);
  const [family, sub] = m.split('/');
  if (sub === '*') return (FAMILY_EXTENSIONS[family] ?? []).includes(ext);
  // image/png, audio/flac, ...: the subtype is usually the extension
  return sub === ext || (sub?.startsWith('x-') && sub.slice(2) === ext);
};

/** Does a file pass the filter? Folders always do (you have to get somewhere). */
export const passesFilter = (
  file: { name: string; is_dir: boolean },
  filter: PickFilter | null,
): boolean => {
  if (!filter || file.is_dir) return true;
  if (filter.patterns.length === 0 && filter.mime_types.length === 0) return true;
  if (filter.patterns.some((p) => globToRegExp(p).test(file.name))) return true;
  const dot = file.name.lastIndexOf('.');
  const ext = dot > 0 ? file.name.slice(dot + 1).toLowerCase() : '';
  return ext !== '' && filter.mime_types.some((m) => mimeMatches(m, ext));
};
