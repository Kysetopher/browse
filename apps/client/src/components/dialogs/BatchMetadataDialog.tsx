import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { TauriAPI, type FileTag, type FileNote } from '@/lib/tauri-api';
import { StickyNote, Tag } from 'lucide-react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  ProgressBar,
  Spinner,
  Tabs,
  TabsList,
  TabsTrigger,
} from '@chris/ui';
import { getFileIcon } from '@/lib/utils';
import {
  PRESET_COLORS,
  ErrorNote,
  TagsPanel,
  NotesPanel,
  type BatchMetadataDialogProps,
  type ActiveTab,
} from './batch-metadata-helpers';

// ── Component ────────────────────────────────────────────────────────────────

const BatchMetadataDialog = React.memo(
  ({ isOpen, onClose, files, onComplete }: BatchMetadataDialogProps) => {
    const { t } = useTranslation();
    const [activeTab, setActiveTab] = useState<ActiveTab>('tags');
    const [loading, setLoading] = useState(false);
    const [applying, setApplying] = useState(false);
    const [progress, setProgress] = useState(0);
    const [error, setError] = useState<string | null>(null);

    // Tag state
    const [fileTags, setFileTags] = useState<Record<string, FileTag[]>>({});
    const [allSystemTags, setAllSystemTags] = useState<FileTag[]>([]);
    const [newTagName, setNewTagName] = useState('');
    const [selectedColor, setSelectedColor] = useState(PRESET_COLORS[0].value);
    const [pendingTagsToAdd, setPendingTagsToAdd] = useState<FileTag[]>([]);
    const [pendingTagsToRemove, setPendingTagsToRemove] = useState<string[]>([]);

    // Notes state
    const [fileNotes, setFileNotes] = useState<Record<string, FileNote[]>>({});
    const [noteTitle, setNoteTitle] = useState('');
    const [noteContent, setNoteContent] = useState('');
    const [noteMode, setNoteMode] = useState<'replace' | 'append'>('append');

    const tagInputRef = useRef<HTMLInputElement>(null);

    const filePaths = useMemo(() => files.map((f) => f.path), [files]);

    // ── Load data when dialog opens ──────────────────────────────────────

    useEffect(() => {
      if (!isOpen || files.length === 0) return;

      setLoading(true);
      setError(null);
      setPendingTagsToAdd([]);
      setPendingTagsToRemove([]);
      setNoteContent('');
      setNoteTitle(t('dialogs.batchMetadata.defaultNoteTitle'));
      setNoteMode('append');
      setProgress(0);
      setApplying(false);
      setActiveTab('tags');

      const loadData = async () => {
        try {
          const [tagsMap, allTags, ...notesArrays] = await Promise.all([
            TauriAPI.getFileTagsBatch(filePaths),
            TauriAPI.getAllFileTags(),
            ...filePaths.map((p) => TauriAPI.getFileNotes(p)),
          ]);

          setFileTags(tagsMap);
          setAllSystemTags(allTags);

          const notesMap: Record<string, FileNote[]> = {};
          filePaths.forEach((p, i) => {
            notesMap[p] = notesArrays[i] || [];
          });
          setFileNotes(notesMap);
        } catch (err) {
          setError(String(err));
        } finally {
          setLoading(false);
        }
      };

      loadData();
    }, [isOpen, filePaths, files.length, t]);

    // ── Computed tag data ────────────────────────────────────────────────

    /** All tags that appear on at least one selected file */
    const allExistingTags = useMemo(() => {
      const tagMap = new Map<string, FileTag>();
      for (const tags of Object.values(fileTags)) {
        for (const tag of tags) {
          if (!tagMap.has(tag.name)) {
            tagMap.set(tag.name, tag);
          }
        }
      }
      return Array.from(tagMap.values());
    }, [fileTags]);

    /** Tags shared by ALL selected files */
    const commonTags = useMemo(() => {
      if (files.length === 0) return [];
      return allExistingTags.filter((tag) =>
        filePaths.every((p) => (fileTags[p] || []).some((t) => t.name === tag.name)),
      );
    }, [allExistingTags, filePaths, fileTags, files.length]);

    /** Tags available in the system that are not already being added */
    const availableSystemTags = useMemo(() => {
      const pendingNames = new Set(pendingTagsToAdd.map((t) => t.name));
      return allSystemTags.filter((t) => !pendingNames.has(t.name));
    }, [allSystemTags, pendingTagsToAdd]);

    /** Tags to show in the "Remove from All" section: existing tags minus pending removes */
    const removableTags = useMemo(() => {
      return allExistingTags.filter((t) => !pendingTagsToRemove.includes(t.name));
    }, [allExistingTags, pendingTagsToRemove]);

    // ── Change summary ───────────────────────────────────────────────────

    const changeSummary = useMemo(() => {
      const parts: string[] = [];
      if (pendingTagsToAdd.length > 0) {
        parts.push(t('dialogs.batchMetadata.summaryTagsAdded', { count: pendingTagsToAdd.length }));
      }
      if (pendingTagsToRemove.length > 0) {
        parts.push(
          t('dialogs.batchMetadata.summaryTagsRemoved', { count: pendingTagsToRemove.length }),
        );
      }
      if (noteContent.trim()) {
        parts.push(
          noteMode === 'replace'
            ? t('dialogs.batchMetadata.summaryNotesReplaced', { count: files.length })
            : t('dialogs.batchMetadata.summaryNotesAppended', { count: files.length }),
        );
      }
      return parts.length > 0 ? parts.join(', ') : t('dialogs.batchMetadata.noChanges');
    }, [pendingTagsToAdd, pendingTagsToRemove, noteContent, noteMode, files.length, t]);

    const hasChanges =
      pendingTagsToAdd.length > 0 ||
      pendingTagsToRemove.length > 0 ||
      noteContent.trim().length > 0;

    // ── Tag actions ──────────────────────────────────────────────────────

    const handleAddNewTag = useCallback(() => {
      const name = newTagName.trim();
      if (!name) return;
      if (pendingTagsToAdd.some((tg) => tg.name.toLowerCase() === name.toLowerCase())) {
        setError(t('dialogs.batchMetadata.tagAlreadyQueued', { name }));
        return;
      }
      setPendingTagsToAdd((prev) => [...prev, { name, color: selectedColor }]);
      setNewTagName('');
      setError(null);
      tagInputRef.current?.focus();
    }, [newTagName, selectedColor, pendingTagsToAdd, t]);

    const handleRemoveFromPendingAdd = useCallback((name: string) => {
      setPendingTagsToAdd((prev) => prev.filter((tg) => tg.name !== name));
    }, []);

    const handleAddToRemoveList = useCallback((tagName: string) => {
      setPendingTagsToRemove((prev) => (prev.includes(tagName) ? prev : [...prev, tagName]));
    }, []);

    const handleUndoRemove = useCallback((tagName: string) => {
      setPendingTagsToRemove((prev) => prev.filter((n) => n !== tagName));
    }, []);

    const handleQuickAddSystemTag = useCallback(
      (tag: FileTag) => {
        if (pendingTagsToAdd.some((tg) => tg.name === tag.name)) return;
        setPendingTagsToAdd((prev) => [...prev, tag]);
      },
      [pendingTagsToAdd],
    );

    const handleTagInputKeyDown = useCallback(
      (e: React.KeyboardEvent<HTMLInputElement>) => {
        // Escape is handled by the Dialog (it closes it).
        if (e.key === 'Enter') {
          e.preventDefault();
          handleAddNewTag();
        }
      },
      [handleAddNewTag],
    );

    // ── Apply changes ────────────────────────────────────────────────────

    const handleApply = useCallback(async () => {
      setApplying(true);
      setError(null);
      setProgress(0);

      try {
        let step = 0;
        const totalSteps =
          (pendingTagsToAdd.length > 0 ? 1 : 0) +
          (pendingTagsToRemove.length > 0 ? 1 : 0) +
          (noteContent.trim() ? 1 : 0);

        // Add tags
        if (pendingTagsToAdd.length > 0) {
          await TauriAPI.batchAddTags(filePaths, pendingTagsToAdd);
          step++;
          setProgress(Math.round((step / totalSteps) * 100));
        }

        // Remove tags
        if (pendingTagsToRemove.length > 0) {
          await TauriAPI.batchRemoveTags(filePaths, pendingTagsToRemove);
          step++;
          setProgress(Math.round((step / totalSteps) * 100));
        }

        // Set notes
        if (noteContent.trim()) {
          await TauriAPI.batchSetNotes(
            filePaths,
            noteTitle.trim() || t('dialogs.batchMetadata.defaultNoteTitle'),
            noteContent.trim(),
            noteMode,
          );
          step++;
          setProgress(Math.round((step / totalSteps) * 100));
        }

        setProgress(100);
        onComplete?.();
        onClose();
      } catch (err) {
        setError(String(err));
      } finally {
        setApplying(false);
      }
    }, [
      filePaths,
      pendingTagsToAdd,
      pendingTagsToRemove,
      noteContent,
      noteTitle,
      noteMode,
      onClose,
      onComplete,
      t,
    ]);

    /** Close unless changes are being written. */
    const handleClose = useCallback(() => {
      if (applying) return;
      onClose();
    }, [applying, onClose]);

    // ── Render ───────────────────────────────────────────────────────────

    const tabContent =
      activeTab === 'tags' ? (
        <TagsPanel
          pendingTagsToAdd={pendingTagsToAdd}
          pendingTagsToRemove={pendingTagsToRemove}
          commonTags={commonTags}
          removableTags={removableTags}
          availableSystemTags={availableSystemTags}
          newTagName={newTagName}
          setNewTagName={setNewTagName}
          selectedColor={selectedColor}
          setSelectedColor={setSelectedColor}
          handleAddNewTag={handleAddNewTag}
          handleRemoveFromPendingAdd={handleRemoveFromPendingAdd}
          handleAddToRemoveList={handleAddToRemoveList}
          handleUndoRemove={handleUndoRemove}
          handleQuickAddSystemTag={handleQuickAddSystemTag}
          handleTagInputKeyDown={handleTagInputKeyDown}
          tagInputRef={tagInputRef}
          error={error}
          setError={setError}
        />
      ) : (
        <NotesPanel
          fileNotes={fileNotes}
          files={files}
          noteTitle={noteTitle}
          setNoteTitle={setNoteTitle}
          noteContent={noteContent}
          setNoteContent={setNoteContent}
          noteMode={noteMode}
          setNoteMode={setNoteMode}
        />
      );

    return (
      <Dialog
        open={isOpen}
        onOpenChange={(open) => {
          if (!open) handleClose();
        }}
      >
        <DialogContent
          className="max-h-[85dvh] max-w-2xl"
          // Queued tag changes and a typed note would be lost by a stray click.
          onFocusOutside={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <div className="flex items-center gap-2">
              {/* "tag" is not in @chris/ui's icon set. */}
              <Tag className="size-icon text-muted-foreground" aria-hidden />
              <div>
                <DialogTitle className="text-base">{t('dialogs.batchMetadata.title')}</DialogTitle>
                <DialogDescription className="text-muted-foreground text-xs">
                  {t('dialogs.batchMetadata.filesSelected', { count: files.length })}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="flex min-h-0 flex-1">
            {/* Left: File list */}
            <div className="border-border w-[200px] shrink-0 overflow-y-auto border-r py-2 pr-2">
              <p className="text-muted-foreground mb-1 px-1 text-xs font-semibold tracking-wider uppercase">
                {t('dialogs.batchMetadata.selectedFiles')}
              </p>
              {files.map((file) => {
                const currentTags = fileTags[file.path] || [];
                return (
                  <div
                    key={file.path}
                    className="text-foreground flex items-center gap-1.5 px-1 py-1 text-xs"
                    title={file.path}
                  >
                    <span className="shrink-0 text-sm">{getFileIcon(file)}</span>
                    <div className="min-w-0 flex-1 overflow-hidden">
                      <div className="truncate">{file.name}</div>
                      {currentTags.length > 0 && (
                        <div className="mt-0.5 flex flex-wrap gap-0.5">
                          {currentTags.slice(0, 3).map((tag) => (
                            <span
                              key={tag.name}
                              className="inline-block size-1.5"
                              // The tag's own colour (data).
                              style={{ backgroundColor: tag.color }}
                              title={tag.name}
                            />
                          ))}
                          {currentTags.length > 3 && (
                            <span className="text-muted-foreground text-xs">
                              +{currentTags.length - 3}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right: Editor panels */}
            <div className="flex flex-1 flex-col overflow-hidden pl-3">
              <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as ActiveTab)}>
                <TabsList>
                  <TabsTrigger value="tags">
                    <Tag className="size-icon-sm" aria-hidden />
                    {t('dialogs.batchMetadata.tabTags')}
                  </TabsTrigger>
                  <TabsTrigger value="notes">
                    {/* "sticky-note" is not in @chris/ui's icon set. */}
                    <StickyNote className="size-icon-sm" aria-hidden />
                    {t('dialogs.batchMetadata.tabNotes')}
                  </TabsTrigger>
                </TabsList>
              </Tabs>

              {/* Tab content */}
              <div className="flex-1 overflow-auto pt-3">
                {loading ? (
                  <div className="text-muted-foreground flex h-full items-center justify-center gap-2 text-sm">
                    <Spinner />
                    {t('dialogs.batchMetadata.loadingMetadata')}
                  </div>
                ) : (
                  tabContent
                )}
              </div>
            </div>
          </div>

          {/* Global error */}
          {error && activeTab !== 'tags' && <ErrorNote>{error}</ErrorNote>}

          <DialogFooter className="items-center gap-3">
            {/* Change summary */}
            <p className="text-muted-foreground min-w-0 flex-1 truncate text-xs">{changeSummary}</p>

            {/* Progress bar (when applying) */}
            {applying && <ProgressBar thin value={progress} max={100} className="w-32 shrink-0" />}

            <Button variant="ghost" onClick={handleClose} disabled={applying}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              icon="check"
              onClick={handleApply}
              disabled={!hasChanges || applying}
              loading={applying}
            >
              {applying
                ? t('dialogs.batchMetadata.applying')
                : t('dialogs.batchMetadata.applyChanges')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  },
);
BatchMetadataDialog.displayName = 'BatchMetadataDialog';

export default BatchMetadataDialog;
