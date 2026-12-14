import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '@/hooks/use-toast';
import { TauriAPI } from '@/lib/tauri-api';
import { Link2 } from 'lucide-react';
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
  Label,
  Spinner,
} from '@chris/ui';
import { PATH_SEPARATOR, detectSep } from '@/lib/constants';

interface CreateSymlinkDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete?: () => void;
  targetPath: string;
}

const CreateSymlinkDialog = ({
  isOpen,
  onClose,
  onComplete,
  targetPath,
}: CreateSymlinkDialogProps) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [linkPath, setLinkPath] = useState('');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const targetName = targetPath.split(/[/\\]/).pop() || targetPath;
  const sep = detectSep(targetPath) || PATH_SEPARATOR;
  const isWindows = sep === '\\' || targetPath.match(/^[A-Z]:\\/i);

  useEffect(() => {
    if (isOpen && targetPath) {
      // Default link path: same directory with " - Link" suffix
      const parts = targetPath.split(/[/\\]/);
      const fileName = parts.pop() || '';
      const parentDir = parts.join(sep);
      const dotIdx = fileName.lastIndexOf('.');
      let linkName: string;
      if (dotIdx > 0) {
        linkName = `${fileName.slice(0, dotIdx)} - Link${fileName.slice(dotIdx)}`;
      } else {
        linkName = `${fileName} - Link`;
      }
      setLinkPath(parentDir + sep + linkName);
      setError(null);
      setProcessing(false);
    }
  }, [isOpen, targetPath, sep]);

  const handleSubmit = async () => {
    if (!linkPath.trim()) {
      setError(t('dialogs.symlink.errorLinkPathRequired'));
      return;
    }

    setProcessing(true);
    setError(null);

    try {
      await TauriAPI.createSymlink(targetPath, linkPath.trim());

      const linkName = linkPath.split(/[/\\]/).pop() || linkPath;
      toast({
        title: t('dialogs.symlink.toastCreatedTitle'),
        description: t('dialogs.symlink.toastCreatedDesc', { name: linkName }),
      });

      onComplete?.();
      onClose();
    } catch (err) {
      const message = (err as Error).message || String(err);
      setError(message);
      toast({
        title: t('dialogs.symlink.toastCreateFailedTitle'),
        description: message,
        variant: 'destructive',
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleClose = () => {
    if (processing) return;
    onClose();
  };

  return (
    // Escape and the close button cancel (not while creating); an outside click does nothing
    // (it would throw away the edited link path).
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <DialogContent
        className="max-w-md"
        onFocusOutside={(e) => e.preventDefault()}
        onOpenAutoFocus={(e) => {
          // Focus the link path with its text selected, ready to overwrite.
          e.preventDefault();
          requestAnimationFrame(() => {
            inputRef.current?.focus();
            inputRef.current?.select();
          });
        }}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {/* "link-2" is not in @chris/ui's icon set. */}
            <Link2 className="size-icon text-foreground" />
            {t('dialogs.symlink.title')}
          </DialogTitle>
          <DialogDescription className="truncate text-xs" title={targetPath}>
            {targetPath}
          </DialogDescription>
        </DialogHeader>

        {/* Target file info */}
        <div className="bg-surface p-3">
          <div className="text-muted-foreground mb-1 text-xs tracking-wide uppercase">
            {t('dialogs.symlink.targetLabel')}
          </div>
          <div className="text-foreground truncate text-sm font-medium" title={targetPath}>
            {targetName}
          </div>
        </div>

        {/* Link path input (Enter creates the link) */}
        <div className="flex flex-col gap-1">
          <Label htmlFor="symlink-link-path">{t('dialogs.symlink.linkLocationLabel')}</Label>
          <Input
            id="symlink-link-path"
            ref={inputRef}
            type="text"
            value={linkPath}
            onChange={(e) => {
              setLinkPath(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !processing) {
                e.preventDefault();
                void handleSubmit();
              }
            }}
            disabled={processing}
            placeholder={t('dialogs.symlink.linkLocationPlaceholder')}
          />
        </div>

        {/* Windows admin warning */}
        {isWindows && (
          <div className="border-warn/30 bg-warn/10 flex items-start gap-2 border p-3">
            <Icon name="triangle-alert" className="text-warn mt-0.5" />
            <span className="text-warn text-xs leading-normal">
              {t('dialogs.symlink.windowsAdminWarning')}
            </span>
          </div>
        )}

        {/* Error message */}
        {error && (
          <div className="border-bad/30 bg-bad/10 flex items-start gap-2 border p-3" role="alert">
            <Icon name="triangle-alert" className="text-bad mt-0.5" />
            <span className="text-bad text-xs">{error}</span>
          </div>
        )}

        {/* Processing indicator */}
        {processing && (
          <div className="flex items-center justify-center gap-3 py-2">
            <Spinner />
            <span className="text-muted-foreground text-sm">{t('dialogs.symlink.creating')}</span>
          </div>
        )}

        <DialogFooter>
          <Button onClick={handleClose} disabled={processing} aria-label={t('common.cancel')}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            loading={processing}
            disabled={!linkPath.trim()}
            aria-label={t('dialogs.symlink.createAriaLabel')}
          >
            {processing ? t('dialogs.symlink.creating') : t('dialogs.symlink.create')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default CreateSymlinkDialog;
