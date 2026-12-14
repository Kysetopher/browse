import React, { useState, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Move } from 'lucide-react';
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
  Input,
  Label,
  ProgressBar,
} from '@chris/ui';
import type { CrossTabSelection } from '@/hooks/use-cross-tab-selection';

// ── Types ────────────────────────────────────────────────────────────────────

interface CrossTabOperationsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  selections: Map<string, CrossTabSelection>;
  totalSelectedCount: number;
  selectedTabCount: number;
  onMoveAll: (destination: string) => Promise<void>;
  onCopyAll: (destination: string) => Promise<void>;
  onCompressAll: (destination: string) => Promise<void>;
  onDeleteAll: () => Promise<void>;
  onPickFolder: () => Promise<string | null>;
}

// ── Component ────────────────────────────────────────────────────────────────

const CrossTabOperationsDialog = ({
  isOpen,
  onClose,
  selections,
  totalSelectedCount,
  selectedTabCount,
  onMoveAll,
  onCopyAll,
  onCompressAll,
  onDeleteAll,
  onPickFolder,
}: CrossTabOperationsDialogProps) => {
  const { t } = useTranslation();
  const [destination, setDestination] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');

  const selectionEntries = useMemo(() => Array.from(selections.values()), [selections]);

  const handleBrowse = useCallback(async () => {
    const folder = await onPickFolder();
    if (folder) {
      setDestination(folder);
    }
  }, [onPickFolder]);

  const runOperation = useCallback(
    async (op: (dest: string) => Promise<void>, requiresDest: boolean) => {
      if (requiresDest && !destination.trim()) return;
      setIsProcessing(true);
      setProgress(0);
      setStatusMessage(t('dialogs.crossTab.statusStarting'));
      try {
        // Simulate progress updates (actual progress comes from operation)
        const progressInterval = setInterval(() => {
          setProgress((p) => Math.min(p + 5, 90));
        }, 200);

        await op(destination.trim());

        clearInterval(progressInterval);
        setProgress(100);
        setStatusMessage(t('dialogs.crossTab.statusDone'));
        setTimeout(() => {
          setIsProcessing(false);
          setProgress(0);
          setStatusMessage('');
          onClose();
        }, 800);
      } catch (err) {
        setIsProcessing(false);
        setProgress(0);
        setStatusMessage(
          t('dialogs.crossTab.statusError', {
            message: err instanceof Error ? err.message : String(err),
          }),
        );
      }
    },
    [destination, onClose],
  );

  const handleMoveAll = useCallback(() => runOperation(onMoveAll, true), [runOperation, onMoveAll]);
  const handleCopyAll = useCallback(() => runOperation(onCopyAll, true), [runOperation, onCopyAll]);
  const handleCompressAll = useCallback(
    () => runOperation(onCompressAll, true),
    [runOperation, onCompressAll],
  );
  const handleDeleteAll = useCallback(async () => {
    setIsProcessing(true);
    setProgress(0);
    setStatusMessage(t('dialogs.crossTab.statusDeleting'));
    try {
      const progressInterval = setInterval(() => {
        setProgress((p) => Math.min(p + 5, 90));
      }, 200);
      await onDeleteAll();
      clearInterval(progressInterval);
      setProgress(100);
      setStatusMessage(t('dialogs.crossTab.statusDeleted'));
      setTimeout(() => {
        setIsProcessing(false);
        setProgress(0);
        setStatusMessage('');
        onClose();
      }, 800);
    } catch (err) {
      setIsProcessing(false);
      setProgress(0);
      setStatusMessage(
        t('dialogs.crossTab.statusError', {
          message: err instanceof Error ? err.message : String(err),
        }),
      );
    }
  }, [onDeleteAll, onClose]);

  /** Close unless an operation is running. */
  const handleClose = useCallback(() => {
    if (isProcessing) return;
    onClose();
  }, [isProcessing, onClose]);

  const hasDestination = destination.trim().length > 0;
  const destDisabled = !hasDestination || isProcessing;

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <DialogContent
        className="max-h-[80dvh] max-w-xl"
        // A stray click shouldn't drop a typed destination.
        onFocusOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="text-base">{t('dialogs.crossTab.title')}</DialogTitle>
          <DialogDescription className="text-muted-foreground text-xs">
            {t('dialogs.crossTab.subtitle', {
              fileCount: totalSelectedCount,
              tabCount: selectedTabCount,
            })}
          </DialogDescription>
        </DialogHeader>

        {/* Body: file list grouped by tab */}
        <DialogBody>
          {selectionEntries.map((sel) => (
            <div key={sel.tabId} className="mb-3">
              <div className="text-muted-foreground flex items-center gap-1.5 py-1.5 text-xs font-semibold">
                <Icon name="folder" size="sm" />
                <span>{sel.tabPath}</span>
                <span className="text-muted-foreground font-normal">
                  ({t('dialogs.crossTab.fileCount', { count: sel.files.length })})
                </span>
              </div>
              {sel.files.map((file) => (
                <div
                  key={file.path}
                  className="text-foreground flex items-center gap-1.5 py-0.5 pl-5 text-xs"
                >
                  <Icon
                    name={file.is_dir ? 'folder' : 'file'}
                    size="sm"
                    className={file.is_dir ? 'text-muted-foreground' : 'text-muted-foreground'}
                  />
                  <span className="truncate">{file.name}</span>
                  {!file.is_dir && file.size > 0 && (
                    <span className="text-muted-foreground ml-auto shrink-0 text-xs">
                      {formatSize(file.size)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          ))}
        </DialogBody>

        {/* Destination input */}
        <div className="border-border flex flex-col gap-1.5 border-t pt-3">
          <Label
            htmlFor="cross-tab-destination"
            className="text-muted-foreground text-xs font-normal"
          >
            {t('dialogs.crossTab.destinationLabel')}
          </Label>
          <div className="flex items-center gap-2">
            <Input
              id="cross-tab-destination"
              className="flex-1"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder={t('dialogs.crossTab.destinationPlaceholder')}
              disabled={isProcessing}
            />
            <Button onClick={handleBrowse} disabled={isProcessing}>
              {t('dialogs.crossTab.browse')}
            </Button>
          </div>

          {/* Progress indicator */}
          {isProcessing && (
            <>
              <ProgressBar thin value={progress} max={100} className="mt-2" />
              {statusMessage && (
                <div className="text-muted-foreground text-xs">{statusMessage}</div>
              )}
            </>
          )}
          {/* An error leaves processing off but keeps its message visible. */}
          {!isProcessing && statusMessage && (
            <div className="text-bad text-xs">{statusMessage}</div>
          )}
        </div>

        {/* Footer with operation buttons */}
        <DialogFooter className="flex-wrap justify-start">
          <Button variant="primary" onClick={handleMoveAll} disabled={destDisabled}>
            {/* "move" is not in @chris/ui's icon set. */}
            <Move className="size-icon" aria-hidden />
            {t('dialogs.crossTab.moveAll')}
          </Button>
          <Button icon="copy" onClick={handleCopyAll} disabled={destDisabled}>
            {t('dialogs.crossTab.copyAll')}
          </Button>
          <Button icon="archive" onClick={handleCompressAll} disabled={destDisabled}>
            {t('dialogs.crossTab.compressAll')}
          </Button>
          <Button variant="danger" icon="trash-2" onClick={handleDeleteAll} disabled={isProcessing}>
            {t('dialogs.crossTab.deleteAll')}
          </Button>

          <div className="flex-1" />
          <Button variant="ghost" onClick={handleClose} disabled={isProcessing}>
            {t('common.cancel')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default React.memo(CrossTabOperationsDialog);

// ── Helpers ──────────────────────────────────────────────────────────────────

const formatSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};
