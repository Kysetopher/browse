import React, { useState, useMemo } from 'react';
import { FileEntry } from '@/lib/tauri-api';
import { COMMON_FILE_TYPES } from './types';
import { getUniqueExtensions, countByExtension } from './selection-utils';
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
  ScrollArea,
} from '@chris/ui';

interface SelectByExtensionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (extensions: string[]) => void;
  files: FileEntry[];
}

export const SelectByExtensionDialog = ({
  isOpen,
  onClose,
  onSelect,
  files,
}: SelectByExtensionDialogProps) => {
  const [selectedExtensions, setSelectedExtensions] = useState<Set<string>>(new Set());
  const [customExtension, setCustomExtension] = useState('');

  // Get extensions present in current directory
  const availableExtensions = useMemo(() => getUniqueExtensions(files), [files]);
  const extensionCounts = useMemo(() => countByExtension(files), [files]);

  // Filter common file types to only show those with files present
  const relevantFileTypes = useMemo(() => {
    return COMMON_FILE_TYPES.filter((type) =>
      type.extensions.some((ext) => availableExtensions.includes(ext)),
    );
  }, [availableExtensions]);

  const toggleExtension = (ext: string) => {
    const newSet = new Set(selectedExtensions);
    if (newSet.has(ext)) {
      newSet.delete(ext);
    } else {
      newSet.add(ext);
    }
    setSelectedExtensions(newSet);
  };

  const selectCategory = (extensions: string[]) => {
    const newSet = new Set(selectedExtensions);
    const relevant = extensions.filter((ext) => availableExtensions.includes(ext));
    relevant.forEach((ext) => newSet.add(ext));
    setSelectedExtensions(newSet);
  };

  const addCustomExtension = () => {
    if (customExtension.trim()) {
      const ext = customExtension.trim().replace(/^\./, '').toLowerCase();
      const newSet = new Set(selectedExtensions);
      newSet.add(ext);
      setSelectedExtensions(newSet);
      setCustomExtension('');
    }
  };

  const handleSelect = () => {
    if (selectedExtensions.size > 0) {
      onSelect(Array.from(selectedExtensions));
    }
    onClose();
  };

  const clearSelection = () => {
    setSelectedExtensions(new Set());
  };

  return (
    // Escape / Close / outside click cancel (nothing is lost: it is only a picker).
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[80dvh] max-w-lg overflow-hidden">
        {/* Header */}
        <DialogHeader>
          <DialogTitle>Select by File Type</DialogTitle>
          <DialogDescription className="sr-only">
            Select the files with the chosen extensions.
          </DialogDescription>
        </DialogHeader>

        {/* Content */}
        <DialogBody>
          <div className="space-y-4">
            {/* Quick Categories */}
            {relevantFileTypes.length > 0 && (
              <div>
                <h3 className="text-muted-foreground mb-2 text-sm font-medium">Quick Select</h3>
                <div className="flex flex-wrap gap-2">
                  {relevantFileTypes.map((type) => (
                    <Button key={type.label} onClick={() => selectCategory(type.extensions)}>
                      {type.label}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Available Extensions */}
            <div>
              <h3 className="text-muted-foreground mb-2 text-sm font-medium">
                Extensions in this folder ({availableExtensions.length})
              </h3>
              <ScrollArea className="max-h-48">
                <div className="grid min-h-full grid-cols-3 gap-2">
                  {availableExtensions.map((ext) => (
                    <label
                      key={ext}
                      className={`flex cursor-pointer items-center gap-2 border p-2 transition-colors ${
                        selectedExtensions.has(ext)
                          ? 'bg-selection border-foreground/40'
                          : 'bg-surface hover:bg-hover active:bg-pressed border-transparent active:transition-none'
                      }`}
                    >
                      <Checkbox
                        checked={selectedExtensions.has(ext)}
                        onCheckedChange={() => toggleExtension(ext)}
                      />
                      <span className="text-sm">.{ext}</span>
                      <span className="text-muted-foreground ml-auto text-xs">
                        ({extensionCounts.get(ext) || 0})
                      </span>
                    </label>
                  ))}
                </div>
              </ScrollArea>
            </div>

            {/* Custom Extension */}
            <div>
              <h3 className="text-muted-foreground mb-2 text-sm font-medium">Custom Extension</h3>
              <div className="flex gap-2">
                <Input
                  type="text"
                  value={customExtension}
                  onChange={(e) => setCustomExtension(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addCustomExtension()}
                  placeholder="e.g., txt or .md"
                  aria-label="Custom extension"
                  className="flex-1"
                />
                <Button
                  variant="primary"
                  onClick={addCustomExtension}
                  disabled={!customExtension.trim()}
                >
                  Add
                </Button>
              </div>
            </div>

            {/* Selected Extensions */}
            {selectedExtensions.size > 0 && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-muted-foreground text-sm font-medium">
                    Selected ({selectedExtensions.size})
                  </h3>
                  <Button variant="ghost" className="h-6 px-2 text-xs" onClick={clearSelection}>
                    Clear all
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {Array.from(selectedExtensions).map((ext) => (
                    <Badge
                      key={ext}
                      onRemove={() => toggleExtension(ext)}
                      removeLabel={`Remove .${ext}`}
                    >
                      .{ext}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        </DialogBody>

        {/* Footer */}
        <DialogFooter>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={handleSelect} disabled={selectedExtensions.size === 0}>
            Select Files
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
