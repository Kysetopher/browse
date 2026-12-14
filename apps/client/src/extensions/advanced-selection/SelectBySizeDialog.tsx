import React, { useState, useMemo } from 'react';
import { FileEntry } from '@/lib/tauri-api';
import { SIZE_RANGE_PRESETS } from './types';
import { getFileSizeStats } from './selection-utils';
import {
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
  SelectField,
} from '@chris/ui';

interface SelectBySizeDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (minSize: number, maxSize: number) => void;
  files: FileEntry[];
}

type SizeUnit = 'B' | 'KB' | 'MB' | 'GB';

const UNIT_MULTIPLIERS: Record<SizeUnit, number> = {
  B: 1,
  KB: 1024,
  MB: 1024 * 1024,
  GB: 1024 * 1024 * 1024,
};

const UNIT_OPTIONS = (Object.keys(UNIT_MULTIPLIERS) as SizeUnit[]).map((value) => ({ value }));

const formatSize = (bytes: number): string => {
  if (bytes === 0) return '0 B';
  if (bytes === Infinity) return 'Unlimited';

  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(i > 0 ? 1 : 0)} ${units[i]}`;
};

export const SelectBySizeDialog = ({
  isOpen,
  onClose,
  onSelect,
  files,
}: SelectBySizeDialogProps) => {
  const sizeStats = useMemo(() => getFileSizeStats(files), [files]);

  const [minValue, setMinValue] = useState<string>('');
  const [minUnit, setMinUnit] = useState<SizeUnit>('KB');
  const [maxValue, setMaxValue] = useState<string>('');
  const [maxUnit, setMaxUnit] = useState<SizeUnit>('MB');
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [includeUnlimited, setIncludeUnlimited] = useState(false);

  const getMinBytes = (): number => {
    if (!minValue) return 0;
    return parseFloat(minValue) * UNIT_MULTIPLIERS[minUnit];
  };

  const getMaxBytes = (): number => {
    if (includeUnlimited || !maxValue) return Infinity;
    return parseFloat(maxValue) * UNIT_MULTIPLIERS[maxUnit];
  };

  const applyPreset = (preset: (typeof SIZE_RANGE_PRESETS)[0]) => {
    // Convert to appropriate units
    if (preset.min < 1024) {
      setMinValue(preset.min.toString());
      setMinUnit('B');
    } else if (preset.min < 1024 * 1024) {
      setMinValue((preset.min / 1024).toString());
      setMinUnit('KB');
    } else {
      setMinValue((preset.min / (1024 * 1024)).toString());
      setMinUnit('MB');
    }

    if (preset.max === Infinity) {
      setMaxValue('');
      setIncludeUnlimited(true);
    } else if (preset.max < 1024 * 1024) {
      setMaxValue((preset.max / 1024).toString());
      setMaxUnit('KB');
      setIncludeUnlimited(false);
    } else if (preset.max < 1024 * 1024 * 1024) {
      setMaxValue((preset.max / (1024 * 1024)).toString());
      setMaxUnit('MB');
      setIncludeUnlimited(false);
    } else {
      setMaxValue((preset.max / (1024 * 1024 * 1024)).toString());
      setMaxUnit('GB');
      setIncludeUnlimited(false);
    }

    setSelectedPreset(preset.label);
  };

  const handleSelect = () => {
    onSelect(getMinBytes(), getMaxBytes());
    onClose();
  };

  const clearValues = () => {
    setMinValue('');
    setMaxValue('');
    setSelectedPreset(null);
    setIncludeUnlimited(false);
  };

  // Count files in selected range
  const matchCount = useMemo(() => {
    const minBytes = !minValue ? 0 : parseFloat(minValue) * UNIT_MULTIPLIERS[minUnit];
    const maxBytes =
      includeUnlimited || !maxValue ? Infinity : parseFloat(maxValue) * UNIT_MULTIPLIERS[maxUnit];

    return files.filter((file) => {
      if (file.is_dir) return false;
      return file.size >= minBytes && (maxBytes === Infinity || file.size <= maxBytes);
    }).length;
  }, [files, minValue, minUnit, maxValue, maxUnit, includeUnlimited]);

  const totalFileCount = useMemo(() => files.filter((f) => !f.is_dir).length, [files]);

  return (
    // Escape / Close / outside click cancel (nothing is lost: it is only a picker).
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[80dvh] max-w-md overflow-hidden">
        {/* Header */}
        <DialogHeader>
          <DialogTitle>Select by Size</DialogTitle>
          <DialogDescription className="sr-only">
            Select the files within a size range.
          </DialogDescription>
        </DialogHeader>

        {/* Content */}
        <DialogBody>
          <div className="space-y-4">
            {/* File Size Info */}
            <div className="bg-surface text-muted-foreground space-y-1 p-3 text-sm">
              <div className="flex justify-between">
                <span>Total files:</span>
                <span>{totalFileCount}</span>
              </div>
              <div className="flex justify-between">
                <span>Smallest:</span>
                <span>{formatSize(sizeStats.min)}</span>
              </div>
              <div className="flex justify-between">
                <span>Largest:</span>
                <span>{formatSize(sizeStats.max)}</span>
              </div>
              <div className="flex justify-between">
                <span>Average:</span>
                <span>{formatSize(sizeStats.avg)}</span>
              </div>
            </div>

            {/* Presets */}
            <div>
              <h3 className="text-muted-foreground mb-2 text-sm font-medium">Quick Select</h3>
              <div className="grid grid-cols-2 gap-2">
                {SIZE_RANGE_PRESETS.map((preset) => (
                  <Button
                    key={preset.label}
                    variant={selectedPreset === preset.label ? 'primary' : 'default'}
                    aria-pressed={selectedPreset === preset.label}
                    className="justify-start"
                    onClick={() => applyPreset(preset)}
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
            </div>

            {/* Custom Size Range */}
            <div>
              <h3 className="text-muted-foreground mb-2 text-sm font-medium">Custom Range</h3>
              <div className="space-y-3">
                {/* Min Size */}
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground w-12 text-sm">Min:</span>
                  <Input
                    type="number"
                    value={minValue}
                    onChange={(e) => {
                      setMinValue(e.target.value);
                      setSelectedPreset(null);
                    }}
                    min="0"
                    placeholder="0"
                    aria-label="Minimum size"
                    className="flex-1"
                  />
                  <SelectField
                    className="w-20"
                    value={minUnit}
                    onValueChange={(v) => setMinUnit(v as SizeUnit)}
                    options={UNIT_OPTIONS}
                    aria-label="Minimum size unit"
                  />
                </div>

                {/* Max Size */}
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground w-12 text-sm">Max:</span>
                  <Input
                    type="number"
                    value={maxValue}
                    onChange={(e) => {
                      setMaxValue(e.target.value);
                      setSelectedPreset(null);
                      setIncludeUnlimited(false);
                    }}
                    min="0"
                    placeholder="No limit"
                    disabled={includeUnlimited}
                    aria-label="Maximum size"
                    className="flex-1"
                  />
                  <SelectField
                    className="w-20"
                    value={maxUnit}
                    onValueChange={(v) => setMaxUnit(v as SizeUnit)}
                    options={UNIT_OPTIONS}
                    disabled={includeUnlimited}
                    aria-label="Maximum size unit"
                  />
                </div>

                {/* No Limit Checkbox */}
                <label className="flex cursor-pointer items-center gap-2">
                  <Checkbox
                    checked={includeUnlimited}
                    onCheckedChange={(c) => {
                      setIncludeUnlimited(c === true);
                      if (c === true) {
                        setMaxValue('');
                      }
                    }}
                  />
                  <span className="text-muted-foreground text-sm">No maximum limit</span>
                </label>
              </div>
            </div>

            {/* Preview Count */}
            <div className="bg-hover border-border flex items-center justify-between border p-3">
              <span className="text-foreground text-sm">Files matching:</span>
              <span className="text-foreground text-lg font-semibold">{matchCount}</span>
            </div>
          </div>
        </DialogBody>

        {/* Footer */}
        <DialogFooter className="justify-between">
          <Button variant="ghost" onClick={clearValues}>
            Clear
          </Button>
          <div className="flex gap-2">
            <Button onClick={onClose}>Cancel</Button>
            <Button variant="primary" onClick={handleSelect} disabled={matchCount === 0}>
              Select {matchCount} Files
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
