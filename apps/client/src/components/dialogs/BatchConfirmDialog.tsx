import { useTranslation } from 'react-i18next';
import { FolderInput, ShieldAlert } from 'lucide-react';
import type { FileEntry } from '@/lib/tauri-api';
import { formatFileSize } from '@/lib/utils';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Icon,
  ScrollArea,
  type IconName,
} from '@chris/ui';

// ── Types ────────────────────────────────────────────────────────────────────

export type BatchOperationType = 'delete' | 'move' | 'rename' | 'secure-delete' | string;

export interface BatchConfirmDialogProps {
  isOpen: boolean;
  operation: BatchOperationType;
  files: FileEntry[];
  /** Optional destination path for move operations */
  destination?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const getExtension = (name: string): string => {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toUpperCase() : '';
};

/** An operation's icon: from @chris/ui's set, or (folder-input, shield-alert) a lucide component. */
type OpIcon = IconName | 'folder-input' | 'shield-alert';

const OpIconView = ({ icon, className }: { icon: OpIcon; className?: string }) => {
  // "folder-input" and "shield-alert" are not in @chris/ui's icon set.
  if (icon === 'folder-input') return <FolderInput className={`size-icon ${className ?? ''}`} />;
  if (icon === 'shield-alert') return <ShieldAlert className={`size-icon ${className ?? ''}`} />;
  return <Icon name={icon} className={className} />;
};

// ── Component ────────────────────────────────────────────────────────────────

const BatchConfirmDialog = ({
  isOpen,
  operation,
  files,
  destination,
  onConfirm,
  onCancel,
}: BatchConfirmDialogProps) => {
  const { t } = useTranslation();

  const OPERATION_META: Record<
    string,
    {
      label: string;
      icon: OpIcon;
      tone: string;
      destructive: boolean;
      warning?: string;
      confirmLabel: string;
    }
  > = {
    delete: {
      label: t('dialogs.batchConfirm.operationDelete'),
      icon: 'trash-2',
      tone: 'text-bad',
      destructive: true,
      warning: t('dialogs.batchConfirm.warningDelete'),
      confirmLabel: t('dialogs.batchConfirm.confirmDelete'),
    },
    move: {
      label: t('dialogs.batchConfirm.operationMove'),
      icon: 'folder-input',
      tone: 'text-foreground',
      destructive: false,
      confirmLabel: t('dialogs.batchConfirm.confirmMove'),
    },
    rename: {
      label: t('dialogs.batchConfirm.operationRename'),
      icon: 'file-pen',
      tone: 'text-muted-foreground',
      destructive: false,
      confirmLabel: t('dialogs.batchConfirm.confirmRename'),
    },
    'secure-delete': {
      label: t('dialogs.batchConfirm.operationSecureDelete'),
      icon: 'shield-alert',
      tone: 'text-bad',
      destructive: true,
      warning: t('dialogs.batchConfirm.warningSecureDelete'),
      confirmLabel: t('dialogs.batchConfirm.confirmSecureDelete'),
    },
  };

  const meta = OPERATION_META[operation] ?? {
    label: operation.charAt(0).toUpperCase() + operation.slice(1),
    icon: 'triangle-alert' as const,
    tone: 'text-muted-foreground',
    destructive: false,
    confirmLabel: t('dialogs.batchConfirm.confirmGeneric', { operation }),
  };

  const totalSize = files.reduce((sum, f) => sum + (f.is_dir ? 0 : f.size), 0);
  const dirCount = files.filter((f) => f.is_dir).length;
  const fileCount = files.length - dirCount;

  // Build summary text
  const parts: string[] = [];
  if (fileCount > 0) parts.push(t('dialogs.batchConfirm.fileCount', { count: fileCount }));
  if (dirCount > 0) parts.push(t('dialogs.batchConfirm.folderCount', { count: dirCount }));
  const summaryText = parts.join(', ');
  const sizeText = totalSize > 0 ? formatFileSize(totalSize) : null;

  return (
    // Escape, the close button and a click outside all cancel (nothing is lost).
    <Dialog
      open={isOpen && files.length > 0}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <OpIconView icon={meta.icon} className={meta.tone} />
            {t('dialogs.batchConfirm.title', { label: meta.label, count: files.length })}
          </DialogTitle>
          <DialogDescription>
            {summaryText}
            {sizeText ? t('dialogs.batchConfirm.sizeTotal', { size: sizeText }) : ''}
          </DialogDescription>
        </DialogHeader>

        {/* Warning Banner (destructive ops only) */}
        {meta.destructive && meta.warning && (
          <div className="border-bad/30 bg-bad/10 flex shrink-0 items-start gap-3 border p-3">
            <Icon name="triangle-alert" className="text-bad mt-0.5" />
            <p className="text-bad text-sm">{meta.warning}</p>
          </div>
        )}

        {/* Destination (move operations) */}
        {operation === 'move' && destination && (
          <div className="bg-secondary border-border flex shrink-0 items-center gap-2 border p-3">
            <Icon name="arrow-right" className="text-foreground" />
            <div className="min-w-0">
              <div className="text-muted-foreground text-xs">
                {t('dialogs.batchConfirm.destination')}
              </div>
              <div className="text-foreground truncate text-sm" title={destination}>
                {destination}
              </div>
            </div>
          </div>
        )}

        {/* File list */}
        <div className="min-h-0">
          <div className="text-muted-foreground mb-2 text-xs font-medium tracking-wide uppercase">
            {t('dialogs.batchConfirm.affectedItems')}
          </div>
          <ScrollArea className="border-border bg-surface max-h-[280px] border">
            {files.map((file, index) => (
              <div
                key={file.path}
                className={`flex items-center gap-3 px-3 py-2 text-sm ${
                  index < files.length - 1 ? 'border-border/50 border-b' : ''
                }`}
              >
                {/* Icon */}
                {file.is_dir ? (
                  <Icon name="folder" className="text-foreground" />
                ) : (
                  <Icon name="file" className="text-muted-foreground" />
                )}

                {/* Name + path */}
                <div className="min-w-0 flex-1">
                  <div className="text-foreground truncate" title={file.name}>
                    {file.name}
                  </div>
                  <div className="text-muted-foreground truncate text-xs" title={file.path}>
                    {file.path}
                  </div>
                </div>

                {/* Type */}
                <div className="text-muted-foreground w-12 shrink-0 text-right text-xs">
                  {file.is_dir ? t('common.folder') : getExtension(file.name) || t('common.file')}
                </div>

                {/* Size */}
                <div className="text-muted-foreground w-16 shrink-0 text-right text-xs">
                  {file.is_dir ? '--' : formatFileSize(file.size)}
                </div>
              </div>
            ))}
          </ScrollArea>
        </div>

        <DialogFooter>
          <Button onClick={onCancel} aria-label={t('common.cancel')}>
            {t('common.cancel')}
          </Button>
          {/* Focused on open, so Enter confirms (as before). */}
          <Button
            variant={meta.destructive ? 'danger' : 'primary'}
            onClick={onConfirm}
            aria-label={meta.confirmLabel}
            autoFocus
          >
            <OpIconView icon={meta.icon} />
            <span>{meta.confirmLabel}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default BatchConfirmDialog;
