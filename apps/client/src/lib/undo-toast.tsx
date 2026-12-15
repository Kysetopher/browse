import React from 'react';
import { Button } from '@chris/ui';
import { TauriAPI, type FileActionResult } from '@/lib/tauri-api';
import { toast as rawToast } from '@/hooks/use-toast';
import { formatError } from '@/lib/file-operation-helpers';

type ToastFn = (opts: {
  title?: string;
  description?: string;
  variant?: 'default' | 'destructive';
  action?: React.ReactElement;
}) => unknown;

/**
 * After a file action (fileop): its summary ("Moved 3 items to trash") with an Undo button that takes back exactly
 * this action, by its history id. Items that couldn't be done are listed.
 */
export const showUndoToast = (
  result: FileActionResult,
  onChanged: () => void,
  toast: ToastFn = rawToast as ToastFn,
): void => {
  const undo = async () => {
    try {
      const r = await TauriAPI.undoFileAction(result.id);
      onChanged();
      toast(
        r.success
          ? { title: r.message }
          : { title: 'Couldn’t undo', description: r.message, variant: 'destructive' },
      );
    } catch (err) {
      toast({ title: 'Couldn’t undo', description: formatError(err), variant: 'destructive' });
    }
  };
  toast({
    title: result.summary,
    description: result.errors.length
      ? `Not done: ${result.errors.slice(0, 3).join('; ')}${result.errors.length > 3 ? '…' : ''}`
      : undefined,
    variant: result.errors.length ? 'destructive' : 'default',
    action: result.id ? (
      <Button size="md" variant="ghost" onClick={() => void undo()}>
        Undo
      </Button>
    ) : undefined,
  });
};
