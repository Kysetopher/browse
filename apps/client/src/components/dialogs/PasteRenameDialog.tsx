import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Icon,
  Label,
  RadioGroup,
  RadioGroupItem,
  Textarea,
} from '@chris/ui';
import { TauriAPI, type FileEntry } from '@/lib/tauri-api';
import { detectSep } from '@/lib/constants';

// ── Types ─────────────────────────────────────────────────────────────────────

interface PasteRenameDialogProps {
  isOpen: boolean;
  onClose: () => void;
  files: FileEntry[];
  onComplete?: () => void;
}

type SortStrategy = 'as-selected' | 'by-name' | 'by-date' | 'by-size';

interface ValidationError {
  index: number;
  type: 'duplicate' | 'invalid-chars' | 'exists-in-dir' | 'extension-change';
  message: string;
}

// Invalid filename characters on Windows
const INVALID_CHARS = /[/\\:*?"<>|]/;
const INVALID_CHARS_DISPLAY = '/ \\ : * ? " < > |';

// ── Helpers ───────────────────────────────────────────────────────────────────

const getExtension = (name: string): string => {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot) : '';
};

const sortFilesByStrategy = (files: FileEntry[], strategy: SortStrategy): FileEntry[] => {
  const sorted = [...files];
  switch (strategy) {
    case 'by-name':
      sorted.sort((a, b) => a.name.localeCompare(b.name));
      break;
    case 'by-date':
      sorted.sort((a, b) => a.modified - b.modified);
      break;
    case 'by-size':
      sorted.sort((a, b) => a.size - b.size);
      break;
    case 'as-selected':
    default:
      break;
  }
  return sorted;
};

// ── Drag state ────────────────────────────────────────────────────────────────

const useDragReorder = (items: FileEntry[], setItems: (files: FileEntry[]) => void) => {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  const handleDragStart = useCallback((index: number) => {
    setDragIndex(index);
  }, []);

  const handleDragOver = useCallback((index: number) => {
    setOverIndex(index);
  }, []);

  const handleDragEnd = useCallback(() => {
    if (dragIndex !== null && overIndex !== null && dragIndex !== overIndex) {
      const reordered = [...items];
      const [moved] = reordered.splice(dragIndex, 1);
      reordered.splice(overIndex, 0, moved);
      setItems(reordered);
    }
    setDragIndex(null);
    setOverIndex(null);
  }, [dragIndex, overIndex, items, setItems]);

  return { dragIndex, overIndex, handleDragStart, handleDragOver, handleDragEnd };
};

// ── Component ─────────────────────────────────────────────────────────────────

const PasteRenameDialog = React.memo(
  ({ isOpen, onClose, files, onComplete }: PasteRenameDialogProps) => {
    const [orderedFiles, setOrderedFiles] = useState<FileEntry[]>([]);
    const [sortStrategy, setSortStrategy] = useState<SortStrategy>('as-selected');
    const [rawText, setRawText] = useState('');
    const [parsedNames, setParsedNames] = useState<string[]>([]);
    const [isApplying, setIsApplying] = useState(false);
    const [errors, setErrors] = useState<string[]>([]);
    const [existingNames, setExistingNames] = useState<Set<string>>(new Set());

    const drag = useDragReorder(orderedFiles, setOrderedFiles);

    // Reset state when dialog opens
    useEffect(() => {
      if (isOpen && files.length > 0) {
        setOrderedFiles([...files]);
        setSortStrategy('as-selected');
        setRawText('');
        setParsedNames([]);
        setIsApplying(false);
        setErrors([]);

        // Load existing filenames in the directory
        const parentDir = files[0].path.split(/[/\\]/).slice(0, -1).join(detectSep(files[0].path));
        TauriAPI.readDirectory(parentDir)
          .then((entries) => {
            const names = new Set(entries.map((e) => e.name.toLowerCase()));
            setExistingNames(names);
          })
          .catch(() => setExistingNames(new Set()));
      }
    }, [isOpen, files]);

    // Update order when sort strategy changes
    useEffect(() => {
      if (isOpen && files.length > 0) {
        setOrderedFiles(sortFilesByStrategy(files, sortStrategy));
      }
    }, [sortStrategy, files, isOpen]);

    // Parse raw text into names
    useEffect(() => {
      const names = rawText
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
      setParsedNames(names);
    }, [rawText]);

    // Validation
    const validationErrors = useMemo((): ValidationError[] => {
      const errs: ValidationError[] = [];
      if (parsedNames.length === 0) return errs;

      const seenNames = new Map<string, number>();
      const renamedSet = new Set(orderedFiles.map((f) => f.name.toLowerCase()));

      for (let i = 0; i < parsedNames.length; i++) {
        if (i >= orderedFiles.length) break;

        const newName = parsedNames[i];
        const oldFile = orderedFiles[i];

        // Check invalid characters
        if (INVALID_CHARS.test(newName)) {
          errs.push({
            index: i,
            type: 'invalid-chars',
            message: `Contains invalid characters (${INVALID_CHARS_DISPLAY})`,
          });
        }

        // Check empty name
        if (newName.length === 0) {
          errs.push({
            index: i,
            type: 'invalid-chars',
            message: 'Name cannot be empty',
          });
        }

        // Check duplicates within paste list
        const lower = newName.toLowerCase();
        if (seenNames.has(lower)) {
          errs.push({
            index: i,
            type: 'duplicate',
            message: `Duplicate of line ${seenNames.get(lower)! + 1}`,
          });
        }
        seenNames.set(lower, i);

        // Check if name already exists in directory (exclude files being renamed)
        if (existingNames.has(lower) && !renamedSet.has(lower)) {
          errs.push({
            index: i,
            type: 'exists-in-dir',
            message: 'A file with this name already exists in the directory',
          });
        }

        // Warn on extension change
        const oldExt = getExtension(oldFile.name).toLowerCase();
        const newExt = getExtension(newName).toLowerCase();
        if (oldExt && newExt !== oldExt && !oldFile.is_dir) {
          errs.push({
            index: i,
            type: 'extension-change',
            message: `Extension changes from "${oldExt}" to "${newExt || '(none)'}"`,
          });
        }
      }

      return errs;
    }, [parsedNames, orderedFiles, existingNames]);

    const hasBlockingErrors = useMemo(
      () =>
        validationErrors.some(
          (e) => e.type === 'duplicate' || e.type === 'invalid-chars' || e.type === 'exists-in-dir',
        ),
      [validationErrors],
    );

    const countMismatch = parsedNames.length > 0 && parsedNames.length !== orderedFiles.length;
    const canApply = parsedNames.length > 0 && !hasBlockingErrors && !isApplying;

    // Get error set per line index for quick lookup
    const errorsByIndex = useMemo(() => {
      const map = new Map<number, ValidationError[]>();
      for (const err of validationErrors) {
        const existing = map.get(err.index) || [];
        existing.push(err);
        map.set(err.index, existing);
      }
      return map;
    }, [validationErrors]);

    // Apply renames
    const handleApply = useCallback(async () => {
      if (!canApply) return;
      setIsApplying(true);
      setErrors([]);

      const renameErrors: string[] = [];
      let _succeeded = 0;

      for (let i = 0; i < Math.min(parsedNames.length, orderedFiles.length); i++) {
        const file = orderedFiles[i];
        const newName = parsedNames[i];

        if (newName === file.name) {
          _succeeded++;
          continue;
        }

        try {
          const sep = detectSep(file.path);
          const pathParts = file.path.split(/[/\\]/);
          pathParts[pathParts.length - 1] = newName;
          const newPath = pathParts.join(sep);
          await TauriAPI.rename(file.path, newPath);
          _succeeded++;
        } catch (error) {
          const msg = error instanceof Error ? error.message : String(error);
          renameErrors.push(`"${file.name}": ${msg}`);
        }
      }

      setIsApplying(false);

      if (renameErrors.length > 0) {
        setErrors(renameErrors);
      } else {
        onComplete?.();
        onClose();
      }
    }, [canApply, parsedNames, orderedFiles, onComplete, onClose]);

    const effectiveCount = Math.min(parsedNames.length, orderedFiles.length);
    const errorCount = validationErrors.filter((e) => e.type !== 'extension-change').length;
    const warningCount = validationErrors.filter((e) => e.type === 'extension-change').length;

    const rowBg = (hasError: boolean, hasWarning: boolean, isDragOver: boolean): string => {
      if (hasError) return 'bg-bad/10';
      if (hasWarning) return 'bg-warn/10';
      if (isDragOver) return 'bg-selection';
      return '';
    };

    const arrowColor = (newName: string | null, isUnchanged: boolean, hasError: boolean) => {
      if (!newName || isUnchanged) return 'text-muted-foreground';
      if (hasError) return 'text-bad';
      return 'text-foreground';
    };

    return (
      // Escape / Close cancel; an outside click does nothing (it would throw away the pasted names).
      <Dialog
        open={isOpen}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <DialogContent
          className="max-h-[85dvh] max-w-3xl overflow-hidden"
          onFocusOutside={(e) => e.preventDefault()}
        >
          {/* Header */}
          <DialogHeader className="flex-row items-center gap-2.5">
            {/* "clipboard-list" is not in @chris/ui's icon set; size-icon keeps it at the token size. */}
            <Icon
              name="clipboard-list"
              className="text-foreground size-icon shrink-0"
              aria-hidden
            />
            <div className="flex flex-col gap-1">
              <DialogTitle className="text-base">
                Paste &amp; Rename — {orderedFiles.length} files
              </DialogTitle>
              <DialogDescription className="text-xs">
                Paste one new name per line; they are applied in the order below.
              </DialogDescription>
            </div>
          </DialogHeader>

          {/* Sort Strategy */}
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-muted-foreground text-xs font-medium">Order:</span>
            <RadioGroup
              value={sortStrategy}
              onValueChange={(v) => setSortStrategy(v as SortStrategy)}
              orientation="horizontal"
              aria-label="Order"
              className="flex flex-wrap items-center gap-4"
            >
              {(
                [
                  ['as-selected', 'As Selected'],
                  ['by-name', 'By Name (A-Z)'],
                  ['by-date', 'By Date (Oldest First)'],
                  ['by-size', 'By Size (Smallest First)'],
                ] as [SortStrategy, string][]
              ).map(([value, label]) => (
                <div key={value} className="flex items-center gap-1.5">
                  <RadioGroupItem value={value} id={`paste-rename-sort-${value}`} />
                  <label
                    htmlFor={`paste-rename-sort-${value}`}
                    className={`cursor-pointer text-xs ${sortStrategy === value ? 'text-foreground' : 'text-muted-foreground'}`}
                  >
                    {label}
                  </label>
                </div>
              ))}
            </RadioGroup>
          </div>

          {/* Main Content */}
          <DialogBody>
            <div className="flex flex-col gap-3">
              {/* Paste Area */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="paste-rename-names" className="text-muted-foreground text-xs">
                  Paste new names (one per line):
                </Label>
                <Textarea
                  id="paste-rename-names"
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder={`Enter ${orderedFiles.length} names, one per line...\n\ne.g.\nphoto-001.jpg\nphoto-002.jpg\nphoto-003.jpg`}
                  spellCheck={false}
                  className="max-h-40 min-h-24 font-mono"
                />
              </div>

              {/* Count Mismatch Warning */}
              {countMismatch && (
                <div className="bg-warn/10 border-warn/30 text-muted-foreground flex items-center gap-2 border px-3 py-2 text-xs">
                  <Icon name="triangle-alert" size="sm" />
                  <span>
                    Count mismatch: {parsedNames.length} name{parsedNames.length !== 1 ? 's' : ''}{' '}
                    pasted for {orderedFiles.length} file{orderedFiles.length !== 1 ? 's' : ''}.
                    {parsedNames.length > orderedFiles.length
                      ? ` Extra ${parsedNames.length - orderedFiles.length} name(s) will be ignored.`
                      : ` Last ${orderedFiles.length - parsedNames.length} file(s) will keep their current names.`}
                  </span>
                </div>
              )}

              {/* Errors from apply */}
              {errors.length > 0 && (
                <div className="bg-bad/10 border-bad/30 text-bad border px-3 py-2 text-xs">
                  <div className="mb-1 font-semibold">Rename errors:</div>
                  {errors.map((err, i) => (
                    // eslint-disable-next-line react/no-array-index-key
                    <div key={i}>{err}</div>
                  ))}
                </div>
              )}

              {/* Preview Table */}
              {parsedNames.length > 0 && (
                <div>
                  <div className="text-muted-foreground mb-2 text-xs font-medium">
                    Preview ({effectiveCount} rename{effectiveCount !== 1 ? 's' : ''}):
                  </div>
                  <div className="border-border border">
                    {/* Table Header */}
                    <div className="bg-hover border-border text-muted-foreground grid grid-cols-[32px_1fr_28px_1fr] border-b px-3 py-2 text-xs font-semibold tracking-wide uppercase">
                      <span>#</span>
                      <span>Current Name</span>
                      <span />
                      <span>New Name</span>
                    </div>

                    {/* Table Body */}
                    <div>
                      {orderedFiles.map((file, index) => {
                        const newName = index < parsedNames.length ? parsedNames[index] : null;
                        const lineErrors = errorsByIndex.get(index) || [];
                        const hasError = lineErrors.some((e) => e.type !== 'extension-change');
                        const hasWarning = lineErrors.some((e) => e.type === 'extension-change');
                        const isUnchanged = newName === file.name;
                        const isDragOver =
                          drag.overIndex === index &&
                          drag.dragIndex !== null &&
                          drag.dragIndex !== index;

                        return (
                          <div
                            key={file.path}
                            draggable
                            onDragStart={() => drag.handleDragStart(index)}
                            onDragOver={(e) => {
                              e.preventDefault();
                              drag.handleDragOver(index);
                            }}
                            onDragEnd={drag.handleDragEnd}
                            className={`border-border grid cursor-grab grid-cols-[32px_1fr_28px_1fr] items-center border-b px-3 py-1.5 text-xs transition-colors ${rowBg(hasError, hasWarning, isDragOver)} ${drag.dragIndex === index ? 'opacity-50' : ''}`}
                          >
                            {/* Row number / drag handle */}
                            <span className="text-muted-foreground flex items-center gap-0.5 text-xs">
                              {/* "grip-vertical" is not in @chris/ui's icon set. */}
                              <Icon
                                name="grip-vertical"
                                className="size-icon-sm opacity-40"
                                aria-hidden
                              />
                              {index + 1}
                            </span>

                            {/* Old name */}
                            <span className="text-foreground truncate font-mono" title={file.name}>
                              {file.name}
                            </span>

                            {/* Arrow */}
                            <span
                              className={`flex justify-center ${arrowColor(newName, isUnchanged, hasError)}`}
                            >
                              <Icon name="arrow-right" size="sm" />
                            </span>

                            {/* New name */}
                            <div className="min-w-0">
                              {newName ? (
                                <div>
                                  <span
                                    // eslint-disable-next-line no-nested-ternary
                                    className={`block truncate font-mono ${hasError ? 'text-bad' : isUnchanged ? 'text-text-dim italic' : 'text-muted-foreground'}`}
                                    title={newName}
                                  >
                                    {isUnchanged ? '(unchanged)' : newName}
                                  </span>
                                  {lineErrors.length > 0 && (
                                    <div className="mt-0.5">
                                      {lineErrors.map((err, ei) => (
                                        <div
                                          // eslint-disable-next-line react/no-array-index-key
                                          key={ei}
                                          className={`text-xs leading-snug ${err.type === 'extension-change' ? 'text-muted-foreground' : 'text-bad'}`}
                                        >
                                          {err.type === 'extension-change' ? '\u26A0' : '\u2716'}{' '}
                                          {err.message}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <span className="text-muted-foreground text-xs italic">
                                  (no name provided)
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </DialogBody>

          {/* Footer */}
          <DialogFooter className="items-center justify-between">
            <div className="text-muted-foreground flex gap-2 text-xs">
              {errorCount > 0 && <span className="text-bad">{errorCount} error(s)</span>}
              {warningCount > 0 && (
                <span className="text-muted-foreground">{warningCount} warning(s)</span>
              )}
            </div>
            <div className="flex gap-2">
              <Button onClick={onClose}>Cancel</Button>
              <Button
                variant="primary"
                onClick={handleApply}
                disabled={!canApply}
                loading={isApplying}
              >
                {isApplying ? 'Applying...' : 'Apply'}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  },
);

export default PasteRenameDialog;
