import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { TauriAPI, type FileTag } from '@/lib/tauri-api';
import { Tag, X, Plus, Check } from 'lucide-react';

const PRESET_COLORS: { label: string; value: string }[] = [
  { label: 'Blue', value: 'var(--color-primary)' },
  { label: 'Green', value: 'var(--color-good)' },
  { label: 'Red', value: 'var(--color-bad)' },
  { label: 'Orange', value: 'var(--color-warn)' },
  { label: 'Purple', value: 'var(--color-primary)' },
  { label: 'Yellow', value: 'var(--color-warn)' },
];

interface FileTagsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  filePath: string;
  /** Optional callback fired after tags have been saved successfully. */
  onSaved?: (tags: FileTag[]) => void;
}

const FileTagsDialog = ({ isOpen, onClose, filePath, onSaved }: FileTagsDialogProps) => {
  const { t } = useTranslation();
  const [tags, setTags] = useState<FileTag[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [selectedColor, setSelectedColor] = useState(PRESET_COLORS[0].value);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Load existing tags when dialog opens
  useEffect(() => {
    if (!isOpen || !filePath) return;
    setError(null);
    setNewTagName('');
    setSelectedColor(PRESET_COLORS[0].value);

    setLoading(true);
    TauriAPI.getFileTags(filePath)
      .then(setTags)
      .catch((err) => setError(String(err)))
      .finally(() => setLoading(false));
  }, [isOpen, filePath]);

  // Focus input on open
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  const handleAddTag = () => {
    const name = newTagName.trim();
    if (!name) return;

    // Prevent duplicate names
    if (tags.some((tag) => tag.name.toLowerCase() === name.toLowerCase())) {
      setError(t('dialogs.tags.duplicateError', { name }));
      return;
    }

    setTags((prev) => [...prev, { name, color: selectedColor }]);
    setNewTagName('');
    setError(null);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddTag();
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  const handleRemoveTag = (index: number) => {
    setTags((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await TauriAPI.setFileTags(filePath, tags);
      onSaved?.(tags);
      onClose();
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  const fileName = filePath.split(/[\\/]/).pop() ?? filePath;

  return (
    /* Backdrop */
    <div
      className="bg-opacity-60 fixed inset-0 z-50 flex items-center justify-center bg-black"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Dialog */}
      <div className="bg-surface-dim border-border mx-4 flex w-full max-w-md flex-col overflow-hidden rounded-lg border shadow-2xl">
        {/* Header */}
        <div className="border-border flex items-center justify-between border-b px-4 py-3">
          <div className="flex items-center space-x-2">
            <Tag className="text-text-dim h-4 w-4" />
            <div>
              <h2 className="text-foreground text-sm font-semibold">{t('dialogs.tags.title')}</h2>
              <p className="text-text-dim max-w-xs truncate text-xs" title={filePath}>
                {fileName}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="hover:bg-hover text-text-dim hover:text-foreground rounded p-1 transition-colors"
            aria-label={t('dialogs.tags.closeAria')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 px-4 py-3">
          {/* Current tags */}
          <div>
            <p className="text-text-dim mb-2 text-xs font-medium tracking-wide uppercase">
              {t('dialogs.tags.currentTags')}
            </p>
            {(() => {
              if (loading) {
                return <p className="text-text-dim text-sm">{t('common.loading')}</p>;
              }
              if (tags.length === 0) {
                return <p className="text-text-dim text-sm italic">{t('dialogs.tags.empty')}</p>;
              }
              return (
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((tag, idx) => (
                    <span
                      // eslint-disable-next-line react/no-array-index-key
                      key={idx}
                      className="text-primary-foreground inline-flex items-center space-x-1 rounded-full py-0.5 pr-1 pl-2 text-xs font-medium"
                      style={{ backgroundColor: tag.color }}
                    >
                      <span>{tag.name}</span>
                      <button
                        onClick={() => handleRemoveTag(idx)}
                        className="hover:bg-opacity-20 ml-0.5 rounded-full p-0.5 transition-colors hover:bg-black"
                        title={t('dialogs.tags.removeTag', { name: tag.name })}
                        aria-label={t('dialogs.tags.removeTagAria', { name: tag.name })}
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </span>
                  ))}
                </div>
              );
            })()}
          </div>

          {/* Divider */}
          <div className="border-border border-t" />

          {/* Add new tag */}
          <div>
            <p className="text-text-dim mb-2 text-xs font-medium tracking-wide uppercase">
              {t('dialogs.tags.addTag')}
            </p>

            {/* Color picker */}
            <div className="mb-2 flex items-center space-x-1.5">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c.value}
                  onClick={() => setSelectedColor(c.value)}
                  className="flex h-5 w-5 items-center justify-center rounded-full border-2 transition-all"
                  style={{
                    backgroundColor: c.value,
                    borderColor: selectedColor === c.value ? 'white' : 'transparent',
                    boxShadow: selectedColor === c.value ? `0 0 0 1px ${c.value}` : 'none',
                  }}
                  title={c.label}
                  aria-label={t('dialogs.tags.selectColor', { color: c.label })}
                >
                  {selectedColor === c.value && (
                    <Check className="text-primary-foreground h-2.5 w-2.5 drop-shadow" />
                  )}
                </button>
              ))}
            </div>

            {/* Tag name input */}
            <div className="flex items-center space-x-2">
              <div className="relative flex-1">
                <span
                  className="absolute top-1/2 left-2 h-2.5 w-2.5 -translate-y-1/2 rounded-full"
                  style={{ backgroundColor: selectedColor }}
                />
                <input
                  ref={inputRef}
                  type="text"
                  value={newTagName}
                  onChange={(e) => {
                    setNewTagName(e.target.value);
                    setError(null);
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder={t('dialogs.tags.tagNamePlaceholder')}
                  maxLength={32}
                  className="bg-surface border-border text-foreground placeholder-text-dim focus:ring-foreground focus:border-foreground w-full rounded border py-1.5 pr-3 pl-7 text-sm transition-colors focus:ring-2 focus:outline-none"
                />
              </div>
              <button
                onClick={handleAddTag}
                disabled={!newTagName.trim()}
                className="bg-selection text-foreground hover:bg-opacity-90 flex items-center space-x-1 rounded px-2.5 py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                aria-label={t('dialogs.tags.addTagAria')}
              >
                <Plus className="h-3.5 w-3.5" />
                {/* add tag button */}
                <span>{t('common.add')}</span>
              </button>
            </div>
          </div>

          {/* Error */}
          {error && (
            <p className="border-opacity-30 bg-opacity-10 border-bad bg-bad text-bad rounded border px-2 py-1 text-xs">
              {error}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="border-border flex items-center justify-end space-x-2 border-t px-4 py-3">
          <button
            onClick={onClose}
            className="text-text-dim hover:text-foreground hover:bg-hover rounded px-3 py-1.5 text-sm transition-colors"
            aria-label={t('dialogs.tags.cancelAria')}
          >
            {t('common.cancel')}
          </button>
          <button
            onClick={handleSave}
            disabled={saving || loading}
            className="bg-selection text-foreground hover:bg-opacity-90 flex items-center space-x-1.5 rounded px-3 py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50"
            aria-label={t('dialogs.tags.saveAria')}
          >
            {saving ? (
              <>
                <span className="border-border h-3.5 w-3.5 animate-spin rounded-full border-2 border-t-transparent" />
                <span>{t('dialogs.tags.saving')}</span>
              </>
            ) : (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>{t('dialogs.tags.saveTags')}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default FileTagsDialog;
