import React from 'react';
import { useTranslation } from 'react-i18next';
import { type FileTag, type FileNote, type FileEntry } from '@/lib/tauri-api';
import { Button, Icon, Input, Segmented, Textarea, cn } from '@chris/ui';

// ── Constants ────────────────────────────────────────────────────────────────

export const PRESET_COLORS: { label: string; value: string }[] = [
  { label: 'Blue', value: 'var(--color-primary)' },
  { label: 'Green', value: 'var(--color-good)' },
  { label: 'Red', value: 'var(--color-bad)' },
  { label: 'Orange', value: 'var(--color-warn)' },
  { label: 'Purple', value: 'var(--color-primary)' },
  { label: 'Yellow', value: 'var(--color-warn)' },
  { label: 'Teal', value: 'var(--color-good)' },
  { label: 'Pink', value: 'var(--color-primary)' },
];

// ── Types ────────────────────────────────────────────────────────────────────

export interface BatchMetadataDialogProps {
  isOpen: boolean;
  onClose: () => void;
  files: FileEntry[];
  onComplete?: () => void;
}

export type ActiveTab = 'tags' | 'notes';

// ── Shared sub-components ────────────────────────────────────────────────────

export const SectionHeader = ({ label }: { label: string }) => {
  return (
    <p className="text-muted-foreground mb-1.5 text-xs font-semibold tracking-wider uppercase">
      {label}
    </p>
  );
};

/** Tag chip. Its fill is the tag's own colour (data), so that one value stays inline. */
const TAG_CHIP =
  'inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-primary-foreground';

export const TagPill = ({
  tag,
  onRemove,
  highlight,
  prefix,
}: {
  tag: FileTag;
  onRemove?: () => void;
  highlight?: boolean;
  prefix?: string;
}) => {
  const { t } = useTranslation();
  return (
    <span
      className={cn(TAG_CHIP, highlight && 'border-primary-foreground/30 border')}
      style={{ backgroundColor: tag.color }}
    >
      {prefix && <span className="opacity-70">{prefix}</span>}
      {tag.name}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="text-primary-foreground ml-0.5 flex items-center"
          aria-label={t('dialogs.batchMetadata.removeTag', { name: tag.name })}
        >
          <Icon name="x" size="sm" />
        </button>
      )}
    </span>
  );
};

/** Inline error line (token "bad" colours). */
export const ErrorNote = ({ children }: { children: React.ReactNode }) => (
  <p className="border-bad/30 bg-bad/10 text-bad border px-2 py-1 text-xs">{children}</p>
);

// ── Tags Panel ───────────────────────────────────────────────────────────────

export interface TagsPanelProps {
  pendingTagsToAdd: FileTag[];
  pendingTagsToRemove: string[];
  commonTags: FileTag[];
  removableTags: FileTag[];
  availableSystemTags: FileTag[];
  newTagName: string;
  setNewTagName: (v: string) => void;
  selectedColor: string;
  setSelectedColor: (v: string) => void;
  handleAddNewTag: () => void;
  handleRemoveFromPendingAdd: (name: string) => void;
  handleAddToRemoveList: (name: string) => void;
  handleUndoRemove: (name: string) => void;
  handleQuickAddSystemTag: (tag: FileTag) => void;
  handleTagInputKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  tagInputRef: React.RefObject<HTMLInputElement | null>;
  error: string | null;
  setError: (v: string | null) => void;
}

export const TagsPanel = ({
  pendingTagsToAdd,
  pendingTagsToRemove,
  commonTags,
  removableTags,
  availableSystemTags,
  newTagName,
  setNewTagName,
  selectedColor,
  setSelectedColor,
  handleAddNewTag,
  handleRemoveFromPendingAdd,
  handleAddToRemoveList,
  handleUndoRemove,
  handleQuickAddSystemTag,
  handleTagInputKeyDown,
  tagInputRef,
  error,
  setError,
}: TagsPanelProps) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-3.5">
      {/* Common Tags (shared by all files) */}
      {commonTags.length > 0 && (
        <div>
          <SectionHeader label={t('dialogs.batchMetadata.commonTags')} />
          <div className="flex flex-wrap gap-1">
            {commonTags.map((tag) => (
              <TagPill key={tag.name} tag={tag} highlight />
            ))}
          </div>
        </div>
      )}

      {/* Add to All */}
      <div>
        <SectionHeader label={t('dialogs.batchMetadata.addToAll')} />

        {/* Tags queued for adding */}
        {pendingTagsToAdd.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1">
            {pendingTagsToAdd.map((tag) => (
              <TagPill
                key={tag.name}
                tag={tag}
                onRemove={() => handleRemoveFromPendingAdd(tag.name)}
                prefix="+"
              />
            ))}
          </div>
        )}

        {/* Color picker */}
        <div className="mb-1.5 flex items-center gap-1.5">
          {PRESET_COLORS.map((c) => {
            const selected = selectedColor === c.value;
            return (
              <button
                key={c.label}
                type="button"
                onClick={() => setSelectedColor(c.value)}
                className="text-primary-foreground flex size-4 items-center justify-center p-0"
                style={{ backgroundColor: c.value }}
                title={c.label}
                aria-label={t('dialogs.batchMetadata.selectColor', { color: c.label })}
                aria-pressed={selected}
              >
                {selected && <Icon name="check" size="sm" />}
              </button>
            );
          })}
        </div>

        {/* Tag input */}
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1">
            <span
              className="pointer-events-none absolute top-1/2 left-2 z-10 size-2 -translate-y-1/2"
              style={{ backgroundColor: selectedColor }}
            />
            <Input
              ref={tagInputRef}
              type="text"
              value={newTagName}
              onChange={(e) => {
                setNewTagName(e.target.value);
                setError(null);
              }}
              onKeyDown={handleTagInputKeyDown}
              placeholder={t('dialogs.batchMetadata.tagNamePlaceholder')}
              maxLength={32}
              className="[&_input]:pl-6"
            />
          </div>
          <Button
            variant="primary"
            icon="plus"
            onClick={handleAddNewTag}
            disabled={!newTagName.trim()}
          >
            {t('common.add')}
          </Button>
        </div>
      </div>

      {/* Remove from All */}
      {removableTags.length > 0 && (
        <div>
          <SectionHeader label={t('dialogs.batchMetadata.removeFromAll')} />
          <p className="text-muted-foreground mb-1.5 text-xs">
            {t('dialogs.batchMetadata.clickToRemove')}
          </p>
          <div className="flex flex-wrap gap-1">
            {removableTags.map((tag) => (
              <button
                key={tag.name}
                type="button"
                onClick={() => handleAddToRemoveList(tag.name)}
                className={cn(
                  TAG_CHIP,
                  'opacity-85 hover:opacity-100 active:opacity-80 active:transition-none',
                )}
                style={{ backgroundColor: tag.color }}
                title={t('dialogs.batchMetadata.removeTagFromAll', { name: tag.name })}
              >
                {tag.name}
                <Icon name="x" size="sm" />
              </button>
            ))}
          </div>

          {/* Show pending removes with undo */}
          {pendingTagsToRemove.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {pendingTagsToRemove.map((name) => (
                <span
                  key={name}
                  className="border-bad/30 bg-bad/15 text-muted-foreground inline-flex items-center gap-1 border px-2 py-0.5 text-xs font-medium line-through"
                >
                  {name}
                  <button
                    type="button"
                    onClick={() => handleUndoRemove(name)}
                    className="text-muted-foreground hover:text-foreground text-xs no-underline active:opacity-70 active:transition-none"
                    title={t('dialogs.batchMetadata.undoRemove')}
                  >
                    {t('dialogs.batchMetadata.undo')}
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Available System Tags */}
      {availableSystemTags.length > 0 && (
        <div>
          <SectionHeader label={t('dialogs.batchMetadata.availableTags')} />
          <p className="text-muted-foreground mb-1.5 text-xs">
            {t('dialogs.batchMetadata.clickToAddToAll')}
          </p>
          <div className="flex flex-wrap gap-1">
            {availableSystemTags.map((tag) => (
              <button
                key={tag.name}
                type="button"
                onClick={() => handleQuickAddSystemTag(tag)}
                className={cn(
                  TAG_CHIP,
                  'opacity-70 hover:opacity-100 active:opacity-80 active:transition-none',
                )}
                style={{ backgroundColor: tag.color }}
                title={t('dialogs.batchMetadata.addTagToAll', { name: tag.name })}
              >
                <Icon name="plus" size="sm" />
                {tag.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Error */}
      {error && <ErrorNote>{error}</ErrorNote>}
    </div>
  );
};

// ── Notes Panel ──────────────────────────────────────────────────────────────

export interface NotesPanelProps {
  fileNotes: Record<string, FileNote[]>;
  files: FileEntry[];
  noteTitle: string;
  setNoteTitle: (v: string) => void;
  noteContent: string;
  setNoteContent: (v: string) => void;
  noteMode: 'replace' | 'append';
  setNoteMode: (v: 'replace' | 'append') => void;
}

export const NotesPanel = ({
  fileNotes,
  files,
  noteTitle,
  setNoteTitle,
  noteContent,
  setNoteContent,
  noteMode,
  setNoteMode,
}: NotesPanelProps) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-3.5">
      {/* Mode toggle */}
      <div>
        <SectionHeader label={t('dialogs.batchMetadata.noteMode')} />
        <Segmented
          value={noteMode}
          onChange={setNoteMode}
          options={[
            { value: 'append', label: t('dialogs.batchMetadata.noteModeAppend') },
            { value: 'replace', label: t('dialogs.batchMetadata.noteModeReplace') },
          ]}
        />
        <p className="text-muted-foreground mt-1 text-xs">
          {noteMode === 'append'
            ? t('dialogs.batchMetadata.noteModeAppendDesc')
            : t('dialogs.batchMetadata.noteModeReplaceDesc')}
        </p>
      </div>

      {/* Note title */}
      <div>
        <SectionHeader label={t('dialogs.batchMetadata.noteTitleLabel')} />
        <Input
          type="text"
          value={noteTitle}
          onChange={(e) => setNoteTitle(e.target.value)}
          placeholder={t('dialogs.batchMetadata.noteTitlePlaceholder')}
        />
      </div>

      {/* Note content */}
      <div>
        <SectionHeader label={t('dialogs.batchMetadata.noteContentLabel')} />
        <Textarea
          value={noteContent}
          onChange={(e) => setNoteContent(e.target.value)}
          placeholder={t('dialogs.batchMetadata.noteContentPlaceholder')}
          rows={5}
          className="resize-y"
        />
      </div>

      {/* Existing notes preview */}
      <div>
        <SectionHeader label={t('dialogs.batchMetadata.currentNotesPerFile')} />
        <div className="border-border bg-surface max-h-[140px] overflow-y-auto border">
          {files.map((file) => {
            const notes = fileNotes[file.path] || [];
            return (
              <div key={file.path} className="border-border border-b px-2.5 py-1.5 text-xs">
                <div className="text-foreground flex items-center gap-1 font-medium">
                  <Icon name="file-text" size="sm" className="text-muted-foreground" />
                  {file.name}
                  <span className="text-muted-foreground font-normal">
                    {t('dialogs.batchMetadata.noteCount', { count: notes.length })}
                  </span>
                </div>
                {notes.length > 0 && (
                  <div className="text-muted-foreground mt-0.5 truncate">
                    {notes.map((n) => n.title).join(', ')}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
