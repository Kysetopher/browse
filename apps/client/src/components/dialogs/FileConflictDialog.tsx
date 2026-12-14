import type { ReactNode } from 'react';
import { Replace } from 'lucide-react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Icon,
} from '@chris/ui';
import type { ConflictFileInfo } from '@/lib/tauri-api';

export type ConflictResolution = 'replace' | 'keep-both' | 'skip';
export type ConflictApplyTo = 'single' | 'all';

interface FileConflictDialogProps {
  isOpen: boolean;
  fileName: string;
  isDir: boolean;
  destination: string;
  remaining: number;
  sourceInfo?: ConflictFileInfo | null;
  destInfo?: ConflictFileInfo | null;
  onResolve: (resolution: ConflictResolution, applyToAll: boolean) => void;
}

const formatSize = (bytes: number): string => {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const val = bytes / Math.pow(1024, i);
  return `${val.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
};

const formatDate = (epoch: number): string => {
  if (!epoch) return 'Unknown';
  const d = new Date(epoch * 1000);
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const MetadataRow = ({
  label,
  sourceVal,
  destVal,
  highlight,
}: {
  label: string;
  sourceVal: string;
  destVal: string;
  highlight?: 'source' | 'dest' | null;
}) => {
  return (
    <div className="grid grid-cols-[80px_1fr_20px_1fr] items-center gap-1 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span
        className={`truncate ${highlight === 'source' ? 'text-muted-foreground font-medium' : 'text-foreground'}`}
      >
        {sourceVal}
      </span>
      <Icon name="arrow-right" size="sm" className="text-muted-foreground mx-auto" />
      <span
        className={`truncate ${highlight === 'dest' ? 'text-muted-foreground font-medium' : 'text-foreground'}`}
      >
        {destVal}
      </span>
    </div>
  );
};

/** One of the three big choices: icon, title, one-line explanation. */
const ResolutionOption = ({
  icon,
  title,
  detail,
  className,
  ...props
}: {
  icon: ReactNode;
  title: string;
  detail: ReactNode;
  className: string;
  onClick: () => void;
  'aria-label': string;
}) => (
  <button
    type="button"
    className={`bg-hover border-border focus-visible:ring-ring flex w-full items-center gap-3 border px-4 py-2.5 text-left text-sm transition-colors focus-visible:ring-1 focus-visible:outline-none ${className}`}
    {...props}
  >
    {icon}
    <div>
      <div className="text-foreground font-medium">{title}</div>
      <div className="text-muted-foreground text-xs">{detail}</div>
    </div>
  </button>
);

export const FileConflictDialog = ({
  isOpen,
  fileName,
  isDir,
  destination: _destination,
  remaining,
  sourceInfo,
  destInfo,
  onResolve,
}: FileConflictDialogProps) => {
  const hasMetadata = sourceInfo && destInfo;
  let sizeHighlight: 'source' | 'dest' | null = null;
  let dateHighlight: 'source' | 'dest' | null = null;

  if (hasMetadata) {
    if (sourceInfo.size > destInfo.size) sizeHighlight = 'source';
    else if (destInfo.size > sourceInfo.size) sizeHighlight = 'dest';

    if (sourceInfo.modified > destInfo.modified) dateHighlight = 'source';
    else if (destInfo.modified > sourceInfo.modified) dateHighlight = 'dest';
  }

  const kind = isDir ? 'folder' : 'file';

  return (
    // Escape and the close button skip this file; an outside click does nothing (it would silently skip).
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onResolve('skip', false);
      }}
    >
      <DialogContent onFocusOutside={(e) => e.preventDefault()}>
        <DialogHeader className="flex-row items-start gap-3">
          <Icon name="triangle-alert" className="text-muted-foreground mt-0.5" />
          <div className="flex flex-col gap-1">
            <DialogTitle className="text-base">File Conflict</DialogTitle>
            <DialogDescription>The destination already has a {kind} named:</DialogDescription>
          </div>
        </DialogHeader>

        {/* File name */}
        <div className="bg-hover border-border flex items-center gap-2 border px-3 py-2.5">
          <Icon
            name={isDir ? 'folder' : 'file'}
            className={isDir ? 'text-foreground' : 'text-muted-foreground'}
          />
          <span className="text-foreground truncate text-sm font-medium">{fileName}</span>
        </div>

        {/* Metadata comparison */}
        {hasMetadata && (
          <div className="bg-hover border-border space-y-1.5 border px-3 py-2.5">
            <div className="text-muted-foreground mb-1 grid grid-cols-[80px_1fr_20px_1fr] items-center gap-1 text-xs font-medium">
              <span />
              <span>Source</span>
              <span />
              <span>Existing</span>
            </div>
            <MetadataRow
              label="Size"
              sourceVal={formatSize(sourceInfo.size)}
              destVal={formatSize(destInfo.size)}
              highlight={sizeHighlight}
            />
            <MetadataRow
              label="Modified"
              sourceVal={formatDate(sourceInfo.modified)}
              destVal={formatDate(destInfo.modified)}
              highlight={dateHighlight}
            />
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col gap-2">
          <ResolutionOption
            onClick={() => onResolve('replace', false)}
            className="hover:bg-bad/15 hover:border-bad/40 active:opacity-80 active:transition-none"
            aria-label="Replace existing file"
            // "replace" is not in @chris/ui's icon set; size-icon keeps it at the token size.
            icon={<Replace className="text-bad size-icon shrink-0" aria-hidden />}
            title="Replace"
            detail={`Overwrite the existing ${kind}`}
          />
          <ResolutionOption
            onClick={() => onResolve('keep-both', false)}
            className="hover:bg-selection/15 hover:border-foreground/40 active:opacity-80 active:transition-none"
            aria-label="Keep both files"
            icon={<Icon name="copy" className="text-foreground" />}
            title="Keep Both"
            detail={<>Save with a renamed copy (e.g. &quot;{getKeepBothName(fileName)}&quot;)</>}
          />
          <ResolutionOption
            onClick={() => onResolve('skip', false)}
            className="hover:bg-surface-dim active:bg-pressed active:transition-none"
            aria-label="Skip this file"
            icon={<Icon name="x" className="text-muted-foreground" />}
            title="Skip"
            detail={`Don't paste this ${kind}`}
          />
        </div>

        {/* Apply to all -- only show when there are more conflicts */}
        {remaining > 0 && (
          <DialogFooter className="flex-col items-stretch gap-2">
            <p className="text-muted-foreground text-xs">
              {remaining} more conflict{remaining > 1 ? 's' : ''} remaining
            </p>
            <div className="flex gap-2">
              <Button className="flex-1" onClick={() => onResolve('replace', true)}>
                Replace All
              </Button>
              <Button className="flex-1" onClick={() => onResolve('keep-both', true)}>
                Rename All
              </Button>
              <Button className="flex-1" onClick={() => onResolve('skip', true)}>
                Skip All
              </Button>
            </div>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
};

const getKeepBothName = (name: string): string => {
  const dot = name.lastIndexOf('.');
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';
  return `${base} (1)${ext}`;
};
