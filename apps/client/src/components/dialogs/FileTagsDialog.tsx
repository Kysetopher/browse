import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Tag } from 'lucide-react';
import { TauriAPI, type FileTag } from '@/lib/tauri-api';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Icon,
  Input,
} from '@chris/ui';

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

  const fileName = filePath.split(/[\\/]/).pop() ?? filePath;

  return (
    // Escape and the close button cancel; an outside click does nothing (it would drop unsaved tag edits).
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-md" onFocusOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            {/* "tag" is not in @chris/ui's icon set. */}
            <Tag className="size-icon text-muted-foreground" />
            {t('dialogs.tags.title')}
          </DialogTitle>
          <DialogDescription className="truncate text-xs" title={filePath}>
            {fileName}
          </DialogDescription>
        </DialogHeader>

        {/* Current tags */}
        <div>
          <p className="text-muted-foreground mb-2 text-xs font-medium tracking-wide uppercase">
            {t('dialogs.tags.currentTags')}
          </p>
          {(() => {
            if (loading) {
              return <p className="text-muted-foreground text-sm">{t('common.loading')}</p>;
            }
            if (tags.length === 0) {
              return (
                <p className="text-muted-foreground text-sm italic">{t('dialogs.tags.empty')}</p>
              );
            }
            return (
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag, idx) => (
                  <span
                    // eslint-disable-next-line react/no-array-index-key
                    key={idx}
                    className="bg-secondary text-foreground inline-flex items-center gap-1.5 py-0.5 pr-0.5 pl-2 text-xs font-medium"
                  >
                    {/* The tag's own colour (user data) shows as a swatch. */}
                    <span className="size-2 shrink-0" style={{ backgroundColor: tag.color }} />
                    <span>{tag.name}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(idx)}
                      className="hover:bg-hover text-muted-foreground hover:text-foreground flex items-center p-0.5 transition-colors"
                      title={t('dialogs.tags.removeTag', { name: tag.name })}
                      aria-label={t('dialogs.tags.removeTagAria', { name: tag.name })}
                    >
                      <Icon name="x" size="sm" />
                    </button>
                  </span>
                ))}
              </div>
            );
          })()}
        </div>

        {/* Add new tag */}
        <div className="border-border border-t pt-4">
          <p className="text-muted-foreground mb-2 text-xs font-medium tracking-wide uppercase">
            {t('dialogs.tags.addTag')}
          </p>

          {/* Color picker */}
          <div className="mb-2 flex items-center gap-1.5">
            {PRESET_COLORS.map((c) => (
              <button
                key={c.label}
                type="button"
                onClick={() => setSelectedColor(c.value)}
                className={`flex size-5 items-center justify-center transition-colors ${
                  selectedColor === c.value
                    ? 'ring-foreground ring-offset-card ring-1 ring-offset-1'
                    : ''
                }`}
                style={{ backgroundColor: c.value }}
                title={c.label}
                aria-label={t('dialogs.tags.selectColor', { color: c.label })}
                aria-pressed={selectedColor === c.value}
              >
                {selectedColor === c.value && (
                  <Icon name="check" size="sm" className="text-primary-foreground" />
                )}
              </button>
            ))}
          </div>

          {/* Tag name input (Enter adds the tag) */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <span
                className="pointer-events-none absolute top-1/2 left-2 z-10 size-2 -translate-y-1/2"
                style={{ backgroundColor: selectedColor }}
              />
              <Input
                ref={inputRef}
                type="text"
                value={newTagName}
                onChange={(e) => {
                  setNewTagName(e.target.value);
                  setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                placeholder={t('dialogs.tags.tagNamePlaceholder')}
                maxLength={32}
                autoFocus
                className="[&_input]:pl-6"
              />
            </div>
            <Button
              icon="plus"
              onClick={handleAddTag}
              disabled={!newTagName.trim()}
              aria-label={t('dialogs.tags.addTagAria')}
            >
              {t('common.add')}
            </Button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <p className="border-bad/30 bg-bad/10 text-bad border px-2 py-1 text-xs" role="alert">
            {error}
          </p>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} aria-label={t('dialogs.tags.cancelAria')}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="primary"
            icon="check"
            onClick={handleSave}
            loading={saving}
            disabled={loading}
            aria-label={t('dialogs.tags.saveAria')}
          >
            {saving ? t('dialogs.tags.saving') : t('dialogs.tags.saveTags')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default FileTagsDialog;
