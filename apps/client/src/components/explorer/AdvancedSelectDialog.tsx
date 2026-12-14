import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { FileEntry } from '@/lib/tauri-api';
import { Funnel } from 'lucide-react';
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Segmented,
  SelectField,
} from '@chris/ui';
import {
  selectByExtension,
  selectByDateRange,
  selectBySizeRange,
  selectByPattern,
  invertSelection,
  getUniqueExtensions,
  countByExtension,
} from '@/extensions/advanced-selection/selection-utils';
import { COMMON_FILE_TYPES, DATE_RANGE_PRESETS } from '@/extensions/advanced-selection/types';

// ----- Types -----

type SelectionMode = 'select' | 'deselect' | 'invert';
type PatternMode = 'glob' | 'regex';
type SizeUnit = 'KB' | 'MB' | 'GB';
type HiddenFileMode = 'include' | 'only' | 'exclude';

const SIZE_UNIT_BYTES: Record<SizeUnit, number> = {
  KB: 1024,
  MB: 1024 * 1024,
  GB: 1024 * 1024 * 1024,
};

// ----- Props -----

interface AdvancedSelectDialogProps {
  isOpen: boolean;
  onClose: () => void;
  files: FileEntry[];
  selectedFiles: Set<string>;
  setSelectedFiles: (files: Set<string>) => void;
  showToast: (options: {
    title: string;
    description: string;
    variant?: 'default' | 'destructive';
  }) => void;
}

// ----- Component -----

const AdvancedSelectDialog = ({
  isOpen,
  onClose,
  files,
  selectedFiles,
  setSelectedFiles,
  showToast,
}: AdvancedSelectDialogProps) => {
  const { t } = useTranslation();

  // Selection mode
  const [selectionMode, setSelectionMode] = useState<SelectionMode>('select');

  // Filter enable toggles
  const [extensionEnabled, setExtensionEnabled] = useState(false);
  const [sizeEnabled, setSizeEnabled] = useState(false);
  const [dateEnabled, setDateEnabled] = useState(false);
  const [patternEnabled, setPatternEnabled] = useState(false);
  const [hiddenEnabled, setHiddenEnabled] = useState(false);

  // Extension filter state
  const [extensionInput, setExtensionInput] = useState('');
  const [selectedExtensions, setSelectedExtensions] = useState<Set<string>>(new Set());

  // Size filter state
  const [minSizeValue, setMinSizeValue] = useState('');
  const [minSizeUnit, setMinSizeUnit] = useState<SizeUnit>('KB');
  const [maxSizeValue, setMaxSizeValue] = useState('');
  const [maxSizeUnit, setMaxSizeUnit] = useState<SizeUnit>('MB');

  // Date filter state
  const [dateAfter, setDateAfter] = useState('');
  const [dateBefore, setDateBefore] = useState('');

  // Pattern filter state
  const [namePattern, setNamePattern] = useState('');
  const [patternMode, setPatternMode] = useState<PatternMode>('glob');

  // Hidden files filter state
  const [hiddenFileMode, setHiddenFileMode] = useState<HiddenFileMode>('include');

  // Directory info
  const _availableExtensions = useMemo(() => getUniqueExtensions(files), [files]);
  const extensionCounts = useMemo(() => countByExtension(files), [files]);

  // Reset state when dialog opens
  useEffect(() => {
    if (isOpen) {
      setSelectionMode('select');
      setExtensionEnabled(false);
      setSizeEnabled(false);
      setDateEnabled(false);
      setPatternEnabled(false);
      setHiddenEnabled(false);
      setExtensionInput('');
      setSelectedExtensions(new Set());
      setMinSizeValue('');
      setMinSizeUnit('KB');
      setMaxSizeValue('');
      setMaxSizeUnit('MB');
      setDateAfter('');
      setDateBefore('');
      setNamePattern('');
      setPatternMode('glob');
      setHiddenFileMode('include');
    }
  }, [isOpen]);

  // ----- Matching logic -----

  const getMatchingPaths = useCallback((): Set<string> => {
    if (selectionMode === 'invert') {
      return new Set(invertSelection(files, selectedFiles));
    }

    // Start with all file paths, then intersect with each enabled filter
    let candidates = new Set(files.map((f) => f.path));

    // Hidden files filter
    if (hiddenEnabled) {
      const hiddenPaths = new Set<string>();
      files.forEach((f) => {
        const isHidden = f.name.startsWith('.');
        if (hiddenFileMode === 'only' && isHidden) {
          hiddenPaths.add(f.path);
        } else if (hiddenFileMode === 'include') {
          hiddenPaths.add(f.path); // includes everything
        } else if (hiddenFileMode === 'exclude' && !isHidden) {
          hiddenPaths.add(f.path);
        }
      });
      candidates = intersect(candidates, hiddenPaths);
    }

    // Extension filter
    if (extensionEnabled && selectedExtensions.size > 0) {
      const extPaths = new Set(selectByExtension(files, Array.from(selectedExtensions)));
      candidates = intersect(candidates, extPaths);
    }

    // Size filter
    if (sizeEnabled) {
      const minBytes = minSizeValue
        ? parseFloat(minSizeValue) * SIZE_UNIT_BYTES[minSizeUnit]
        : undefined;
      const maxBytes = maxSizeValue
        ? parseFloat(maxSizeValue) * SIZE_UNIT_BYTES[maxSizeUnit]
        : undefined;
      if (minBytes !== undefined || maxBytes !== undefined) {
        const sizePaths = new Set(selectBySizeRange(files, minBytes, maxBytes));
        candidates = intersect(candidates, sizePaths);
      }
    }

    // Date filter
    if (dateEnabled && (dateAfter || dateBefore)) {
      const from = dateAfter
        ? (() => {
            const d = new Date(dateAfter);
            d.setHours(0, 0, 0, 0);
            return d;
          })()
        : undefined;
      const to = dateBefore
        ? (() => {
            const d = new Date(dateBefore);
            d.setHours(23, 59, 59, 999);
            return d;
          })()
        : undefined;
      const datePaths = new Set(selectByDateRange(files, from, to));
      candidates = intersect(candidates, datePaths);
    }

    // Pattern filter
    if (patternEnabled && namePattern.trim()) {
      let patternPaths: Set<string>;
      if (patternMode === 'regex') {
        try {
          const regex = new RegExp(namePattern, 'i');
          patternPaths = new Set(files.filter((f) => regex.test(f.name)).map((f) => f.path));
        } catch {
          patternPaths = new Set(); // invalid regex
        }
      } else {
        patternPaths = new Set(selectByPattern(files, namePattern));
      }
      candidates = intersect(candidates, patternPaths);
    }

    // If no filters are enabled, nothing matches (don't accidentally select all)
    const anyFilterEnabled =
      extensionEnabled || sizeEnabled || dateEnabled || patternEnabled || hiddenEnabled;
    if (!anyFilterEnabled) {
      return new Set();
    }

    return candidates;
  }, [
    files,
    selectedFiles,
    selectionMode,
    extensionEnabled,
    selectedExtensions,
    sizeEnabled,
    minSizeValue,
    minSizeUnit,
    maxSizeValue,
    maxSizeUnit,
    dateEnabled,
    dateAfter,
    dateBefore,
    patternEnabled,
    namePattern,
    patternMode,
    hiddenEnabled,
    hiddenFileMode,
  ]);

  const matchingPaths = useMemo(() => getMatchingPaths(), [getMatchingPaths]);
  const matchCount = matchingPaths.size;

  // ----- Quick type buttons -----

  const selectQuickType = (extensions: string[]) => {
    setExtensionEnabled(true);
    const newSet = new Set(selectedExtensions);
    extensions.forEach((ext) => newSet.add(ext));
    setSelectedExtensions(newSet);
  };

  const addExtensionsFromInput = () => {
    if (!extensionInput.trim()) return;
    const exts = extensionInput
      .split(',')
      .map((e) => e.trim().replace(/^\./, '').toLowerCase())
      .filter(Boolean);
    if (exts.length > 0) {
      setExtensionEnabled(true);
      const newSet = new Set(selectedExtensions);
      exts.forEach((ext) => newSet.add(ext));
      setSelectedExtensions(newSet);
      setExtensionInput('');
    }
  };

  const removeExtension = (ext: string) => {
    const newSet = new Set(selectedExtensions);
    newSet.delete(ext);
    setSelectedExtensions(newSet);
  };

  // Quick date presets
  const applyDatePreset = (preset: (typeof DATE_RANGE_PRESETS)[number]) => {
    const range = preset.getRange();
    setDateEnabled(true);
    setDateAfter(formatDateForInput(range.from));
    setDateBefore(formatDateForInput(range.to));
  };

  // ----- Apply -----

  const handleApply = () => {
    if (selectionMode === 'invert') {
      const inverted = new Set(invertSelection(files, selectedFiles));
      setSelectedFiles(inverted);
      showToast({
        title: t('explorer.advancedSelect.toastInvertedTitle'),
        description: t('explorer.advancedSelect.toastInvertedDesc', {
          selected: inverted.size,
          total: files.length,
        }),
      });
    } else if (selectionMode === 'select') {
      setSelectedFiles(matchingPaths);
      showToast({
        title: t('explorer.advancedSelect.toastUpdatedTitle'),
        description: t('explorer.advancedSelect.toastSelectedDesc', {
          selected: matchingPaths.size,
          total: files.length,
        }),
      });
    } else {
      // deselect mode: remove matching from current selection
      const remaining = new Set(selectedFiles);
      matchingPaths.forEach((p) => remaining.delete(p));
      setSelectedFiles(remaining);
      showToast({
        title: t('explorer.advancedSelect.toastUpdatedTitle'),
        description: t('explorer.advancedSelect.toastDeselectedDesc', {
          deselected: matchingPaths.size,
          remaining: remaining.size,
        }),
      });
    }
    onClose();
  };

  const unitOptions = [{ value: 'KB' }, { value: 'MB' }, { value: 'GB' }];
  const quickButton = 'h-6 px-2 text-xs';

  return (
    // Escape / Close / Cancel close it; an outside click does nothing (it would throw away the filters).
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className="max-h-[85dvh] max-w-xl overflow-hidden"
        onFocusOutside={(e) => e.preventDefault()}
      >
        {/* Header */}
        <DialogHeader className="flex-row items-center gap-2">
          {/* "funnel" is not in @chris/ui's icon set; size-icon keeps it at the token size. */}
          <Funnel className="text-foreground size-icon shrink-0" aria-hidden />
          <DialogTitle>{t('explorer.advancedSelect.title')}</DialogTitle>
          <DialogDescription className="sr-only">
            {t('explorer.advancedSelect.selectionMode')}
          </DialogDescription>
        </DialogHeader>

        {/* Scrollable content */}
        <DialogBody>
          <div className="space-y-5">
            {/* Selection Mode */}
            <div>
              <h3 className="text-muted-foreground mb-2 text-sm font-medium">
                {t('explorer.advancedSelect.selectionMode')}
              </h3>
              <Segmented
                className="flex w-full [&>button]:flex-1 [&>button]:justify-center"
                value={selectionMode}
                onChange={setSelectionMode}
                options={[
                  { value: 'select', label: t('explorer.advancedSelect.selectMatching') },
                  { value: 'deselect', label: t('explorer.advancedSelect.deselectMatching') },
                  { value: 'invert', label: t('explorer.advancedSelect.invertSelection') },
                ]}
              />
            </div>

            {/* Only show filters when not in invert mode */}
            {selectionMode !== 'invert' && (
              <>
                {/* ---- By Extension ---- */}
                <FilterSection
                  title={t('explorer.advancedSelect.byExtension')}
                  enabled={extensionEnabled}
                  onToggle={setExtensionEnabled}
                >
                  {/* Extension text input */}
                  <div className="mb-3 flex gap-2">
                    <Input
                      type="text"
                      value={extensionInput}
                      onChange={(e) => setExtensionInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && addExtensionsFromInput()}
                      placeholder="jpg, png, gif"
                      aria-label={t('explorer.advancedSelect.byExtension')}
                      className="flex-1"
                    />
                    <Button
                      variant="primary"
                      onClick={addExtensionsFromInput}
                      disabled={!extensionInput.trim()}
                      aria-label={t('explorer.advancedSelect.addExtensionsAria')}
                    >
                      {t('common.add')}
                    </Button>
                  </div>

                  {/* Quick type buttons */}
                  <div className="mb-3 flex flex-wrap gap-1.5">
                    {COMMON_FILE_TYPES.map((type) => (
                      <Button
                        key={type.label}
                        className={quickButton}
                        onClick={() => selectQuickType(type.extensions)}
                      >
                        {type.label}
                      </Button>
                    ))}
                  </div>

                  {/* Selected extensions chips */}
                  {selectedExtensions.size > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      {Array.from(selectedExtensions).map((ext) => (
                        <Badge
                          key={ext}
                          onRemove={() => removeExtension(ext)}
                          removeLabel={`Remove .${ext}`}
                        >
                          .{ext}
                          {extensionCounts.get(ext) !== undefined && (
                            <span className="text-muted-foreground">
                              ({extensionCounts.get(ext)})
                            </span>
                          )}
                        </Badge>
                      ))}
                      <Button
                        variant="ghost"
                        className={quickButton}
                        onClick={() => setSelectedExtensions(new Set())}
                      >
                        {t('common.clear')}
                      </Button>
                    </div>
                  )}
                </FilterSection>

                {/* ---- By Size Range ---- */}
                <FilterSection
                  title={t('explorer.advancedSelect.bySizeRange')}
                  enabled={sizeEnabled}
                  onToggle={setSizeEnabled}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground w-8 text-xs">
                      {t('explorer.advancedSelect.min')}
                    </span>
                    <Input
                      type="number"
                      value={minSizeValue}
                      onChange={(e) => setMinSizeValue(e.target.value)}
                      min="0"
                      placeholder="0"
                      aria-label={t('explorer.advancedSelect.min')}
                      className="flex-1"
                    />
                    <SelectField
                      className="w-20"
                      value={minSizeUnit}
                      onValueChange={(v) => setMinSizeUnit(v as SizeUnit)}
                      options={unitOptions}
                      aria-label={`${t('explorer.advancedSelect.min')} unit`}
                    />
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-muted-foreground w-8 text-xs">
                      {t('explorer.advancedSelect.max')}
                    </span>
                    <Input
                      type="number"
                      value={maxSizeValue}
                      onChange={(e) => setMaxSizeValue(e.target.value)}
                      min="0"
                      placeholder={t('explorer.advancedSelect.noLimit')}
                      aria-label={t('explorer.advancedSelect.max')}
                      className="flex-1"
                    />
                    <SelectField
                      className="w-20"
                      value={maxSizeUnit}
                      onValueChange={(v) => setMaxSizeUnit(v as SizeUnit)}
                      options={unitOptions}
                      aria-label={`${t('explorer.advancedSelect.max')} unit`}
                    />
                  </div>
                </FilterSection>

                {/* ---- By Date Range ---- */}
                <FilterSection
                  title={t('explorer.advancedSelect.byDateRange')}
                  enabled={dateEnabled}
                  onToggle={setDateEnabled}
                >
                  <div className="mb-3 grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <Label
                        htmlFor="advanced-select-after"
                        className="text-muted-foreground text-xs"
                      >
                        {t('explorer.advancedSelect.modifiedAfter')}
                      </Label>
                      <Input
                        id="advanced-select-after"
                        type="date"
                        value={dateAfter}
                        onChange={(e) => setDateAfter(e.target.value)}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <Label
                        htmlFor="advanced-select-before"
                        className="text-muted-foreground text-xs"
                      >
                        {t('explorer.advancedSelect.modifiedBefore')}
                      </Label>
                      <Input
                        id="advanced-select-before"
                        type="date"
                        value={dateBefore}
                        onChange={(e) => setDateBefore(e.target.value)}
                      />
                    </div>
                  </div>
                  {/* Quick date buttons */}
                  <div className="flex flex-wrap gap-1.5">
                    {DATE_RANGE_PRESETS.filter((p) =>
                      ['Today', 'Last 7 days', 'Last 30 days', 'This year'].includes(p.label),
                    ).map((preset) => (
                      <Button
                        key={preset.label}
                        className={quickButton}
                        onClick={() => applyDatePreset(preset)}
                      >
                        {preset.label}
                      </Button>
                    ))}
                  </div>
                </FilterSection>

                {/* ---- By Name Pattern ---- */}
                <FilterSection
                  title={t('explorer.advancedSelect.byNamePattern')}
                  enabled={patternEnabled}
                  onToggle={setPatternEnabled}
                >
                  <div className="flex items-center gap-2">
                    <Input
                      type="text"
                      value={namePattern}
                      onChange={(e) => setNamePattern(e.target.value)}
                      placeholder={patternMode === 'glob' ? '*.txt' : '.*\\.txt$'}
                      aria-label={t('explorer.advancedSelect.byNamePattern')}
                      className="flex-1 font-mono"
                    />
                    <Segmented
                      value={patternMode}
                      onChange={setPatternMode}
                      options={[
                        { value: 'glob', label: 'Glob' },
                        { value: 'regex', label: 'Regex' },
                      ]}
                    />
                  </div>
                </FilterSection>

                {/* ---- Hidden Files ---- */}
                <FilterSection
                  title={t('explorer.advancedSelect.hiddenFiles')}
                  enabled={hiddenEnabled}
                  onToggle={setHiddenEnabled}
                >
                  <Segmented
                    className="flex w-full [&>button]:flex-1 [&>button]:justify-center"
                    value={hiddenFileMode}
                    onChange={setHiddenFileMode}
                    options={[
                      { value: 'include', label: t('explorer.advancedSelect.includeHidden') },
                      { value: 'only', label: t('explorer.advancedSelect.onlyHidden') },
                      { value: 'exclude', label: t('explorer.advancedSelect.excludeHidden') },
                    ]}
                  />
                </FilterSection>
              </>
            )}
          </div>
        </DialogBody>

        {/* Match preview */}
        <div className="bg-hover border-border flex items-center justify-between border px-3 py-2">
          <span className="text-foreground text-sm">
            {selectionMode === 'invert'
              ? t('explorer.advancedSelect.filesAfterInvert')
              : t('explorer.advancedSelect.filesMatching')}
          </span>
          <span className="text-foreground text-lg font-semibold">
            {matchCount}{' '}
            <span className="text-muted-foreground text-sm font-normal">
              {t('explorer.advancedSelect.ofTotal', { total: files.length })}
            </span>
          </span>
        </div>

        {/* Buttons */}
        <DialogFooter>
          <Button onClick={onClose} aria-label={t('explorer.advancedSelect.cancelAria')}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="primary"
            onClick={handleApply}
            disabled={matchCount === 0 && selectionMode !== 'deselect'}
            aria-label={t('explorer.advancedSelect.applyAria')}
          >
            {t('explorer.advancedSelect.applySelection')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

// ----- Helper: Filter Section Component -----

interface FilterSectionProps {
  title: string;
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  children: React.ReactNode;
}

const FilterSection = ({ title, enabled, onToggle, children }: FilterSectionProps) => {
  return (
    <div
      className={`border transition-colors ${enabled ? 'border-foreground/40 bg-hover' : 'border-border'}`}
    >
      <label className="flex cursor-pointer items-center gap-2 p-3 select-none">
        <Checkbox checked={enabled} onCheckedChange={(c) => onToggle(c === true)} />
        <span className={`text-sm font-medium ${enabled ? 'text-foreground' : 'text-text-dim'}`}>
          {title}
        </span>
      </label>
      {enabled && <div className="px-3 pb-3">{children}</div>}
    </div>
  );
};

// ----- Utility -----

const intersect = (a: Set<string>, b: Set<string>): Set<string> => {
  const result = new Set<string>();
  for (const item of a) {
    if (b.has(item)) {
      result.add(item);
    }
  }
  return result;
};

const formatDateForInput = (date: Date): string => {
  return date.toISOString().split('T')[0];
};

export default AdvancedSelectDialog;
