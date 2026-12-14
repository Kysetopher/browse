import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '@/hooks/use-toast';
import { TauriAPI, type FileEntry } from '@/lib/tauri-api';
import { ShieldAlert } from 'lucide-react';
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Icon,
  Label,
  ProgressBar,
  SelectField,
  Spinner,
} from '@chris/ui';

interface SecureDeleteProgress {
  file: string;
  pass: number;
  total_passes: number;
  pass_label: string;
  bytes_written: number;
  file_size: number;
}

interface SecureDeleteDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete?: () => void;
  files: FileEntry[];
}

const SecureDeleteDialog = ({ isOpen, onClose, onComplete, files }: SecureDeleteDialogProps) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [passes, setPasses] = useState(3);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<SecureDeleteProgress | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const unlistenRef = useRef<(() => void) | null>(null);

  const fileCount = files.length;
  const fileNames = files.map((f) => f.name);
  const displayNames =
    fileNames.length <= 3
      ? fileNames.join(', ')
      : `${fileNames.slice(0, 3).join(', ')} ${t('dialogs.secureDelete.andMore', { count: fileNames.length - 3 })}`;

  useEffect(() => {
    if (isOpen) {
      setPasses(3);
      setProcessing(false);
      setError(null);
      setProgress(null);
      setConfirmed(false);
    }
    return () => {
      if (unlistenRef.current) {
        unlistenRef.current();
        unlistenRef.current = null;
      }
    };
  }, [isOpen]);

  const handleSubmit = async () => {
    if (!confirmed) return;

    setProcessing(true);
    setError(null);
    setProgress(null);

    try {
      const { listenToEvent } = await import('@/lib/transport');
      const unlisten = await listenToEvent<SecureDeleteProgress>(
        'secure-delete-progress',
        (event) => {
          setProgress(event);
        },
      );
      unlistenRef.current = unlisten;

      const paths = files.map((f) => f.path);
      const result = await TauriAPI.secureDelete(paths, passes);

      if (unlistenRef.current) {
        unlistenRef.current();
        unlistenRef.current = null;
      }

      if (result.errors.length > 0 && result.files_deleted === 0) {
        setError(result.errors.join('\n'));
        toast({
          title: t('dialogs.secureDelete.toastFailedTitle'),
          description: result.errors[0],
          variant: 'destructive',
        });
      } else {
        const errSuffix =
          result.errors.length > 0
            ? ` (${t('dialogs.secureDelete.toastErrorCount', { count: result.errors.length })})`
            : '';
        toast({
          title: t('dialogs.secureDelete.toastSuccessTitle'),
          description:
            t('dialogs.secureDelete.toastSuccessDesc', {
              fileCount: result.files_deleted,
              passes: result.passes,
            }) + errSuffix,
        });
        onComplete?.();
        onClose();
      }
    } catch (err) {
      const message = (err as Error).message || String(err);
      setError(message);
      toast({
        title: t('dialogs.secureDelete.toastFailedTitle'),
        description: message,
        variant: 'destructive',
      });
    } finally {
      setProcessing(false);
      if (unlistenRef.current) {
        unlistenRef.current();
        unlistenRef.current = null;
      }
    }
  };

  const handleClose = () => {
    if (processing) return;
    onClose();
  };

  const progressPercentage = progress
    ? Math.round((progress.pass / progress.total_passes) * 100)
    : 0;

  return (
    // Escape, the close button and an outside click cancel (refused while wiping).
    <Dialog
      open={isOpen && files.length > 0}
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {/* "shield-alert" is not in @chris/ui's icon set. */}
            <ShieldAlert className="size-icon text-bad" />
            {t('dialogs.secureDelete.title')}
          </DialogTitle>
        </DialogHeader>

        {/* Warning banner */}
        <div className="border-bad/30 bg-bad/10 flex items-start gap-3 border p-3">
          <Icon name="triangle-alert" className="text-bad mt-0.5" />
          <div className="text-bad text-sm">
            <p className="mb-1 font-semibold">{t('dialogs.secureDelete.warningIrreversible')}</p>
            <DialogDescription className="text-bad">
              {t('dialogs.secureDelete.warningDescription')}
            </DialogDescription>
          </div>
        </div>

        {/* File info */}
        <div className="bg-surface p-3">
          <div className="text-muted-foreground mb-1 text-sm">
            {fileCount === 1
              ? t('dialogs.secureDelete.fileLabel')
              : t('dialogs.secureDelete.filesLabel', { count: fileCount })}
          </div>
          <div
            className="text-foreground truncate text-sm font-medium"
            title={files.map((f) => f.path).join('\n')}
          >
            {displayNames}
          </div>
        </div>

        {/* Passes selector */}
        <div className="flex flex-col gap-1">
          <Label>{t('dialogs.secureDelete.overwritePasses')}</Label>
          <div className="flex items-center gap-4">
            <SelectField
              value={String(passes)}
              onValueChange={(v) => setPasses(Number(v))}
              disabled={processing}
              aria-label={t('dialogs.secureDelete.overwritePasses')}
              className="w-56"
              options={[
                { value: '1', label: t('dialogs.secureDelete.passes1') },
                { value: '3', label: t('dialogs.secureDelete.passes3') },
                { value: '7', label: t('dialogs.secureDelete.passes7') },
              ]}
            />
            <span className="text-muted-foreground text-xs">
              {passes === 1 && t('dialogs.secureDelete.passesDesc1')}
              {passes === 3 && t('dialogs.secureDelete.passesDesc3')}
              {passes === 7 && t('dialogs.secureDelete.passesDesc7')}
            </span>
          </div>
        </div>

        {/* Overwrite method description */}
        <div className="text-muted-foreground bg-surface space-y-1 p-3 text-xs">
          <div className="text-foreground mb-1 font-medium">
            {t('dialogs.secureDelete.overwritePatternTitle')}
          </div>
          <div>{t('dialogs.secureDelete.pass1Desc')}</div>
          <div>{t('dialogs.secureDelete.pass2Desc')}</div>
          <div>{t('dialogs.secureDelete.pass3Desc')}</div>
          {passes > 3 && <div>{t('dialogs.secureDelete.passesNDesc', { n: passes })}</div>}
          <div className="mt-1">{t('dialogs.secureDelete.flushDesc')}</div>
        </div>

        {/* Confirmation checkbox (Enter on it, once ticked, wipes) */}
        <label className="flex cursor-pointer items-start gap-3 select-none">
          <Checkbox
            checked={confirmed}
            onCheckedChange={(c) => setConfirmed(c === true)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && confirmed && !processing) {
                e.preventDefault();
                void handleSubmit();
              }
            }}
            disabled={processing}
            className="mt-0.5"
          />
          <span className="text-foreground text-sm">
            {t('dialogs.secureDelete.confirmText', {
              fileRef:
                fileCount === 1
                  ? t('dialogs.secureDelete.confirmFile')
                  : t('dialogs.secureDelete.confirmFiles', { count: fileCount }),
            })}
          </span>
        </label>

        {/* Error message */}
        {error && (
          <div className="border-bad/30 bg-bad/10 flex items-start gap-2 border p-3" role="alert">
            <Icon name="triangle-alert" className="text-bad mt-0.5" />
            <span className="text-bad text-sm whitespace-pre-wrap">{error}</span>
          </div>
        )}

        {/* Progress indicator */}
        {processing && progress && (
          <div className="space-y-2">
            <div className="text-muted-foreground flex items-center justify-between text-sm">
              <span className="max-w-[260px] truncate" title={progress.file}>
                {progress.file}
              </span>
              <span>
                {t('dialogs.secureDelete.progressPass', {
                  pass: progress.pass,
                  total: progress.total_passes,
                  label: progress.pass_label,
                })}
              </span>
            </div>
            <ProgressBar value={progressPercentage} max={100} thin color="var(--color-bad)" />
          </div>
        )}

        {processing && !progress && (
          <div className="flex items-center justify-center gap-3 py-2">
            <Spinner />
            <span className="text-muted-foreground text-sm">
              {t('dialogs.secureDelete.preparing')}
            </span>
          </div>
        )}

        <DialogFooter>
          <Button onClick={handleClose} disabled={processing} aria-label={t('common.cancel')}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="danger"
            onClick={handleSubmit}
            loading={processing}
            disabled={!confirmed}
            aria-label={t('dialogs.secureDelete.deleteAriaLabel')}
          >
            {!processing && <Icon name="trash-2" />}
            {processing ? t('dialogs.secureDelete.wiping') : t('dialogs.secureDelete.title')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default SecureDeleteDialog;
