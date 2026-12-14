import React, { useState, useMemo } from 'react';
import { FileEntry } from '@/lib/tauri-api';
import { DATE_RANGE_PRESETS } from './types';
import { getFileDateRange } from './selection-utils';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
} from '@chris/ui';

interface SelectByDateDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (dateFrom: Date, dateTo: Date) => void;
  files: FileEntry[];
}

export const SelectByDateDialog = ({
  isOpen,
  onClose,
  onSelect,
  files,
}: SelectByDateDialogProps) => {
  const dateRange = useMemo(() => getFileDateRange(files), [files]);

  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);

  const formatDateForInput = (date: Date): string => {
    return date.toISOString().split('T')[0];
  };

  const applyPreset = (preset: (typeof DATE_RANGE_PRESETS)[0]) => {
    const range = preset.getRange();
    setDateFrom(formatDateForInput(range.from));
    setDateTo(formatDateForInput(range.to));
    setSelectedPreset(preset.label);
  };

  const handleSelect = () => {
    if (dateFrom && dateTo) {
      const from = new Date(dateFrom);
      from.setHours(0, 0, 0, 0);
      const to = new Date(dateTo);
      to.setHours(23, 59, 59, 999);
      onSelect(from, to);
    }
    onClose();
  };

  const clearDates = () => {
    setDateFrom('');
    setDateTo('');
    setSelectedPreset(null);
  };

  // Count files in selected range
  const matchCount = useMemo(() => {
    if (!dateFrom || !dateTo) return 0;
    const from = new Date(dateFrom);
    from.setHours(0, 0, 0, 0);
    const to = new Date(dateTo);
    to.setHours(23, 59, 59, 999);

    return files.filter((file) => {
      const fileDate = new Date(file.modified * 1000);
      return fileDate >= from && fileDate <= to;
    }).length;
  }, [files, dateFrom, dateTo]);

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
          <DialogTitle>Select by Date</DialogTitle>
          <DialogDescription className="sr-only">
            Select the files modified within a date range.
          </DialogDescription>
        </DialogHeader>

        {/* Content */}
        <DialogBody>
          <div className="space-y-4">
            {/* File Date Info */}
            <div className="bg-surface text-muted-foreground p-3 text-sm">
              <div className="flex justify-between">
                <span>Oldest file:</span>
                <span>{dateRange.oldest.toLocaleDateString()}</span>
              </div>
              <div className="flex justify-between">
                <span>Newest file:</span>
                <span>{dateRange.newest.toLocaleDateString()}</span>
              </div>
            </div>

            {/* Presets */}
            <div>
              <h3 className="text-muted-foreground mb-2 text-sm font-medium">Quick Select</h3>
              <div className="grid grid-cols-2 gap-2">
                {DATE_RANGE_PRESETS.map((preset) => (
                  <Button
                    key={preset.label}
                    variant={selectedPreset === preset.label ? 'primary' : 'default'}
                    aria-pressed={selectedPreset === preset.label}
                    onClick={() => applyPreset(preset)}
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
            </div>

            {/* Custom Date Range */}
            <div>
              <h3 className="text-muted-foreground mb-2 text-sm font-medium">Custom Range</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1">
                  <Label htmlFor="select-by-date-from" className="text-muted-foreground text-xs">
                    From
                  </Label>
                  <Input
                    id="select-by-date-from"
                    type="date"
                    value={dateFrom}
                    onChange={(e) => {
                      setDateFrom(e.target.value);
                      setSelectedPreset(null);
                    }}
                    max={dateTo || undefined}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor="select-by-date-to" className="text-muted-foreground text-xs">
                    To
                  </Label>
                  <Input
                    id="select-by-date-to"
                    type="date"
                    value={dateTo}
                    onChange={(e) => {
                      setDateTo(e.target.value);
                      setSelectedPreset(null);
                    }}
                    min={dateFrom || undefined}
                  />
                </div>
              </div>
            </div>

            {/* Preview Count */}
            {dateFrom && dateTo && (
              <div className="bg-hover border-border flex items-center justify-between border p-3">
                <span className="text-foreground text-sm">Files matching:</span>
                <span className="text-foreground text-lg font-semibold">{matchCount}</span>
              </div>
            )}
          </div>
        </DialogBody>

        {/* Footer */}
        <DialogFooter className="justify-between">
          <Button variant="ghost" onClick={clearDates}>
            Clear
          </Button>
          <div className="flex gap-2">
            <Button onClick={onClose}>Cancel</Button>
            <Button
              variant="primary"
              onClick={handleSelect}
              disabled={!dateFrom || !dateTo || matchCount === 0}
            >
              Select {matchCount} Files
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
