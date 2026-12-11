import React from 'react';
import { useTranslation } from 'react-i18next';
import { type FileTag, type FileNote, type FileEntry } from '@/lib/tauri-api';
import { X, Plus, Check, FileText } from 'lucide-react';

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
    <p
      style={{
        fontSize: '10px',
        fontWeight: 600,
        color: 'var(--color-text-dim)',
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
        margin: '0 0 6px 0',
      }}
    >
      {label}
    </p>
  );
};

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
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '3px',
        padding: '2px 8px',
        borderRadius: '999px',
        fontSize: '11px',
        fontWeight: 500,
        color: 'var(--color-primary-foreground)',
        backgroundColor: tag.color,
        border: highlight
          ? '1px solid color-mix(in srgb, var(--color-primary-foreground) 30%, transparent)'
          : 'none',
      }}
    >
      {prefix && <span style={{ opacity: 0.7 }}>{prefix}</span>}
      {tag.name}
      {onRemove && (
        <button
          onClick={onRemove}
          style={{
            background: 'none',
            border: 'none',
            padding: '0',
            marginLeft: '2px',
            color: 'var(--color-primary-foreground)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
          }}
          aria-label={t('dialogs.batchMetadata.removeTag', { name: tag.name })}
        >
          <X style={{ width: '10px', height: '10px' }} />
        </button>
      )}
    </span>
  );
};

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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Common Tags (shared by all files) */}
      {commonTags.length > 0 && (
        <div>
          <SectionHeader label={t('dialogs.batchMetadata.commonTags')} />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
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
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '8px' }}>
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
          {PRESET_COLORS.map((c) => (
            <button
              key={c.value}
              onClick={() => setSelectedColor(c.value)}
              style={{
                width: '18px',
                height: '18px',
                borderRadius: '50%',
                border: selectedColor === c.value ? '2px solid white' : '2px solid transparent',
                backgroundColor: c.value,
                boxShadow: selectedColor === c.value ? `0 0 0 1px ${c.value}` : 'none',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0,
              }}
              title={c.label}
              aria-label={t('dialogs.batchMetadata.selectColor', { color: c.label })}
            >
              {selectedColor === c.value && (
                <Check
                  style={{
                    width: '10px',
                    height: '10px',
                    color: 'white',
                    filter: 'drop-shadow(0 0 1px rgba(0,0,0,0.5))',
                  }}
                />
              )}
            </button>
          ))}
        </div>

        {/* Tag input */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <span
              style={{
                position: 'absolute',
                left: '8px',
                top: '50%',
                transform: 'translateY(-50%)',
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: selectedColor,
              }}
            />
            <input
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
              style={{
                width: '100%',
                backgroundColor: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: '6px',
                padding: '5px 10px 5px 22px',
                fontSize: '12px',
                color: 'var(--color-foreground)',
                outline: 'none',
              }}
            />
          </div>
          <button
            onClick={handleAddNewTag}
            disabled={!newTagName.trim()}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              padding: '5px 10px',
              fontSize: '12px',
              fontWeight: 500,
              color: 'var(--color-primary-foreground)',
              backgroundColor: newTagName.trim()
                ? 'var(--color-foreground)'
                : 'var(--color-text-dim)',
              border: 'none',
              borderRadius: '6px',
              cursor: newTagName.trim() ? 'pointer' : 'not-allowed',
              opacity: newTagName.trim() ? 1 : 0.4,
            }}
          >
            <Plus style={{ width: '12px', height: '12px' }} />
            {t('common.add')}
          </button>
        </div>
      </div>

      {/* Remove from All */}
      {removableTags.length > 0 && (
        <div>
          <SectionHeader label={t('dialogs.batchMetadata.removeFromAll')} />
          <p style={{ fontSize: '11px', color: 'var(--color-text-dim)', margin: '0 0 6px 0' }}>
            {t('dialogs.batchMetadata.clickToRemove')}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
            {removableTags.map((tag) => (
              <button
                key={tag.name}
                onClick={() => handleAddToRemoveList(tag.name)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '2px 8px',
                  borderRadius: '999px',
                  fontSize: '11px',
                  fontWeight: 500,
                  color: 'var(--color-primary-foreground)',
                  backgroundColor: tag.color,
                  border: 'none',
                  cursor: 'pointer',
                  opacity: 0.85,
                }}
                title={t('dialogs.batchMetadata.removeTagFromAll', { name: tag.name })}
              >
                {tag.name}
                <X style={{ width: '10px', height: '10px' }} />
              </button>
            ))}
          </div>

          {/* Show pending removes with undo */}
          {pendingTagsToRemove.length > 0 && (
            <div style={{ marginTop: '6px', display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
              {pendingTagsToRemove.map((name) => (
                <span
                  key={name}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '2px 8px',
                    borderRadius: '999px',
                    fontSize: '11px',
                    fontWeight: 500,
                    color: 'var(--color-text-dim)',
                    backgroundColor: 'color-mix(in srgb, var(--color-bad) 15%, transparent)',
                    border: '1px solid color-mix(in srgb, var(--color-bad) 30%, transparent)',
                    textDecoration: 'line-through',
                  }}
                >
                  {name}
                  <button
                    onClick={() => handleUndoRemove(name)}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      color: 'var(--color-text-dim)',
                      cursor: 'pointer',
                      fontSize: '10px',
                    }}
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
          <p style={{ fontSize: '11px', color: 'var(--color-text-dim)', margin: '0 0 6px 0' }}>
            {t('dialogs.batchMetadata.clickToAddToAll')}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
            {availableSystemTags.map((tag) => (
              <button
                key={tag.name}
                onClick={() => handleQuickAddSystemTag(tag)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '2px 8px',
                  borderRadius: '999px',
                  fontSize: '11px',
                  fontWeight: 500,
                  color: 'var(--color-primary-foreground)',
                  backgroundColor: tag.color,
                  border: 'none',
                  cursor: 'pointer',
                  opacity: 0.7,
                }}
                title={t('dialogs.batchMetadata.addTagToAll', { name: tag.name })}
              >
                <Plus style={{ width: '10px', height: '10px' }} />
                {tag.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <p
          style={{
            fontSize: '11px',
            color: 'var(--color-bad)',
            backgroundColor: 'color-mix(in srgb, var(--color-bad) 10%, transparent)',
            border: '1px solid color-mix(in srgb, var(--color-bad) 30%, transparent)',
            borderRadius: '4px',
            padding: '4px 8px',
            margin: 0,
          }}
        >
          {error}
        </p>
      )}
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Mode toggle */}
      <div>
        <SectionHeader label={t('dialogs.batchMetadata.noteMode')} />
        <div style={{ display: 'flex', gap: '4px' }}>
          {(['append', 'replace'] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setNoteMode(mode)}
              style={{
                padding: '4px 12px',
                fontSize: '11px',
                fontWeight: noteMode === mode ? 600 : 400,
                color:
                  noteMode === mode ? 'var(--color-primary-foreground)' : 'var(--color-text-dim)',
                backgroundColor:
                  noteMode === mode ? 'var(--color-foreground)' : 'var(--color-surface)',
                border: `1px solid ${noteMode === mode ? 'var(--color-foreground)' : 'var(--color-border)'}`,
                borderRadius: '6px',
                cursor: 'pointer',
              }}
            >
              {mode === 'append'
                ? t('dialogs.batchMetadata.noteModeAppend')
                : t('dialogs.batchMetadata.noteModeReplace')}
            </button>
          ))}
        </div>
        <p style={{ fontSize: '10px', color: 'var(--color-text-dim)', margin: '4px 0 0 0' }}>
          {noteMode === 'append'
            ? t('dialogs.batchMetadata.noteModeAppendDesc')
            : t('dialogs.batchMetadata.noteModeReplaceDesc')}
        </p>
      </div>

      {/* Note title */}
      <div>
        <SectionHeader label={t('dialogs.batchMetadata.noteTitleLabel')} />
        <input
          type="text"
          value={noteTitle}
          onChange={(e) => setNoteTitle(e.target.value)}
          placeholder={t('dialogs.batchMetadata.noteTitlePlaceholder')}
          style={{
            width: '100%',
            backgroundColor: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: '6px',
            padding: '5px 10px',
            fontSize: '12px',
            color: 'var(--color-foreground)',
            outline: 'none',
          }}
        />
      </div>

      {/* Note content */}
      <div>
        <SectionHeader label={t('dialogs.batchMetadata.noteContentLabel')} />
        <textarea
          value={noteContent}
          onChange={(e) => setNoteContent(e.target.value)}
          placeholder={t('dialogs.batchMetadata.noteContentPlaceholder')}
          rows={5}
          style={{
            width: '100%',
            backgroundColor: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: '6px',
            padding: '8px 10px',
            fontSize: '12px',
            color: 'var(--color-foreground)',
            outline: 'none',
            resize: 'vertical',
            fontFamily: 'inherit',
            lineHeight: '1.5',
          }}
        />
      </div>

      {/* Existing notes preview */}
      <div>
        <SectionHeader label={t('dialogs.batchMetadata.currentNotesPerFile')} />
        <div
          style={{
            maxHeight: '140px',
            overflowY: 'auto',
            borderRadius: '6px',
            border: '1px solid var(--color-border)',
            backgroundColor: 'var(--color-surface)',
          }}
        >
          {files.map((file) => {
            const notes = fileNotes[file.path] || [];
            return (
              <div
                key={file.path}
                style={{
                  padding: '6px 10px',
                  borderBottom: '1px solid var(--color-border)',
                  fontSize: '11px',
                }}
              >
                <div
                  style={{
                    fontWeight: 500,
                    color: 'var(--color-foreground)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <FileText
                    style={{
                      width: '10px',
                      height: '10px',
                      color: 'var(--color-text-dim)',
                      flexShrink: 0,
                    }}
                  />
                  {file.name}
                  <span style={{ color: 'var(--color-text-dim)', fontWeight: 400 }}>
                    {t('dialogs.batchMetadata.noteCount', { count: notes.length })}
                  </span>
                </div>
                {notes.length > 0 && (
                  <div
                    style={{
                      color: 'var(--color-text-dim)',
                      marginTop: '2px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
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
