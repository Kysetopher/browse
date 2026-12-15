import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Input, SelectField, confirm } from '@chris/ui';
import type { FileEntry } from '@/lib/tauri-api';
import {
  finishPick,
  getPicker,
  PICK_FILE_EVENT,
  setPickerFilter,
  usePickerFilterIndex,
} from '@/lib/picker';

/**
 * The bottom bar when browse is another app's Open/Save dialog (replaces the status bar).
 * Open: pick the selected file(s) or, for a folder dialog, the selected/current folder.
 * Save: a name field; the file goes into the current folder.
 */

interface PickerBarProps {
  currentPath: string;
  files: FileEntry[];
  selectedFiles: Set<string>;
  navigateTo: (path: string) => void;
}

const isRealFolder = (path: string): boolean => path.startsWith('/');
const joinPath = (dir: string, name: string): string =>
  name.startsWith('/') ? name : `${dir.replace(/\/+$/, '')}/${name}`;
const baseName = (path: string): string => path.split('/').pop() ?? path;

const PickerBar = ({ currentPath, files, selectedFiles, navigateTo }: PickerBarProps) => {
  const { t } = useTranslation();
  const req = getPicker();
  const filterIndex = usePickerFilterIndex();
  const [name, setName] = useState(req?.current_name ?? '');

  const mode = req?.mode ?? 'open';
  const saving = mode === 'save';

  // Save: the name field has focus when the dialog opens, its name selected up to the extension ("Untitled|.txt"),
  // so typing replaces the name and keeps the type, as in other apps' Save dialogs
  const nameRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const el = nameRef.current;
    if (!saving || !el) return;
    el.focus();
    const dot = el.value.lastIndexOf('.');
    el.setSelectionRange(0, dot > 0 ? dot : el.value.length);
  }, [saving]);

  const pickingFolder = mode === 'save_files' || (mode === 'open' && !!req?.directory);

  const selected = useMemo(
    () => files.filter((f) => selectedFiles.has(f.path)),
    [files, selectedFiles],
  );
  const selectedFilesOnly = selected.filter((f) => !f.is_dir);
  const selectedDirs = selected.filter((f) => f.is_dir);

  // Save: clicking a file takes its name (to overwrite it, or as a starting point)
  useEffect(() => {
    if (saving && selected.length === 1 && !selected[0].is_dir) setName(selected[0].name);
  }, [saving, selected]);

  const save = useCallback(
    async (fileName: string) => {
      const trimmed = fileName.trim();
      if (!trimmed || !isRealFolder(currentPath)) return;
      const target = joinPath(currentPath, trimmed);
      const existing = files.find((f) => f.path === target || f.name === trimmed);
      if (existing?.is_dir) {
        navigateTo(existing.path);
        return;
      }
      if (existing) {
        const ok = await confirm({
          title: t('picker.replaceTitle', { name: baseName(target) }),
          description: t('picker.replaceBody'),
          confirmText: t('picker.replace'),
          danger: true,
        });
        if (!ok) return;
      }
      finishPick([target]);
    },
    [currentPath, files, navigateTo, t],
  );

  const accept = useCallback(() => {
    if (!req) return;
    if (saving) {
      void save(name);
      return;
    }
    if (pickingFolder) {
      let folders: string[] = [];
      if (mode === 'open' && selectedDirs.length > 0) folders = selectedDirs.map((d) => d.path);
      else if (isRealFolder(currentPath)) folders = [currentPath];
      if (folders.length > 0) finishPick(req.multiple ? folders : [folders[0]]);
      return;
    }
    // Open files: a lone selected folder is entered, not picked
    if (selectedFilesOnly.length === 0 && selectedDirs.length === 1) {
      navigateTo(selectedDirs[0].path);
      return;
    }
    const paths = selectedFilesOnly.map((f) => f.path);
    if (paths.length > 0) finishPick(req.multiple ? paths : [paths[0]]);
  }, [
    req,
    saving,
    save,
    name,
    pickingFolder,
    mode,
    selectedDirs,
    currentPath,
    selectedFilesOnly,
    navigateTo,
  ]);

  // Double-click / Enter on a file: open picks it, save takes its name and saves
  useEffect(() => {
    const onPick = (e: Event) => {
      const path = (e as CustomEvent<string>).detail;
      if (!path || !req) return;
      if (saving) {
        setName(baseName(path));
        void save(baseName(path));
      } else if (!pickingFolder) {
        finishPick([path]);
      }
    };
    window.addEventListener(PICK_FILE_EVENT, onPick);
    return () => window.removeEventListener(PICK_FILE_EVENT, onPick);
  }, [req, saving, save, pickingFolder]);

  if (!req) return null;

  let canAccept = selectedFilesOnly.length > 0 || selectedDirs.length === 1;
  if (saving) canAccept = name.trim() !== '' && isRealFolder(currentPath);
  else if (pickingFolder) {
    canAccept = (mode === 'open' && selectedDirs.length > 0) || isRealFolder(currentPath);
  }

  // GTK-style labels mark the mnemonic with "_" ("_Open"); drop it
  let acceptLabel = t('common.open');
  if (saving) acceptLabel = t('common.save');
  else if (mode === 'save_files') acceptLabel = t('picker.saveHere');
  else if (req.directory) acceptLabel = t('picker.selectFolder');
  if (req.accept_label) acceptLabel = req.accept_label.replace(/_/g, '');

  let summary = currentPath;
  if (mode === 'save_files') summary = t('picker.nFiles', { count: req.files.length });
  else if (selected.length > 0) summary = selected.map((f) => f.name).join(', ');

  return (
    <div className="bg-surface-dim border-border flex flex-shrink-0 items-center gap-2 border-t px-3 py-2 select-none">
      {saving ? (
        <Input
          ref={nameRef}
          className="max-w-md flex-1"
          aria-label={t('picker.fileName')}
          placeholder={t('picker.fileName')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              accept();
            }
          }}
        />
      ) : (
        <div className="text-muted-foreground min-w-0 flex-1 truncate text-xs">{summary}</div>
      )}
      {saving && <div className="flex-1" />}

      {req.filters.length > 0 && (
        <SelectField
          className="w-56"
          aria-label={t('picker.filter')}
          value={String(filterIndex ?? 0)}
          onValueChange={(v) => setPickerFilter(Number(v))}
          options={req.filters.map((f, i) => ({ value: String(i), label: f.name }))}
        />
      )}

      <Button onClick={() => finishPick([])}>{t('common.cancel')}</Button>
      <Button variant="primary" onClick={accept} disabled={!canAccept}>
        {acceptLabel}
      </Button>
    </div>
  );
};

export default PickerBar;
