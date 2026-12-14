import React from 'react';
import { FileEntry, FileTag } from '@/lib/tauri-api';
import { Icon } from '@chris/ui';

export const IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'gif',
  'webp',
  'bmp',
  'ico',
  'svg',
  'avif',
  'tiff',
  'tif',
]);

export const isImageFile = (file: FileEntry): boolean => {
  if (file.is_dir) return false;
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return IMAGE_EXTENSIONS.has(ext);
};

// ─── Tag dots displayed under / beside a file name ───────────────────────────

export const TagDots = ({ tags }: { tags: FileTag[] }) => {
  if (!tags || tags.length === 0) return null;

  return (
    <div className="mt-0.5 flex flex-wrap items-center gap-0.5">
      {tags.map((tag) => (
        <span
          key={tag.name}
          className="border-opacity-20 border-background h-2 w-2 flex-shrink-0 rounded-full border"
          style={{ backgroundColor: tag.color }}
          title={tag.name}
        />
      ))}
    </div>
  );
};

// ─── Git status dot displayed next to a file name ────────────────────────────

export const GitStatusDot = ({ status }: { status: string | null }) => {
  if (!status) return null;

  const colorMap: Record<string, string> = {
    new: 'var(--color-good)', // green
    untracked: 'var(--color-good)', // green
    modified: 'var(--color-warn)', // orange
    renamed: 'var(--color-warn)', // orange
    deleted: 'var(--color-bad)', // red
    conflict: 'var(--color-bad)', // red
    ignored: 'var(--color-muted-foreground)', // gray
  };

  const color = colorMap[status] || 'var(--color-muted-foreground)';
  const label = status.charAt(0).toUpperCase() + status.slice(1);

  return (
    <span
      className="ml-1 inline-block h-2 w-2 flex-shrink-0 rounded-full"
      style={{ backgroundColor: color }}
      title={`Git: ${label}`}
    />
  );
};

// ─── Lock badge displayed on read-only files ──────────────────────────────────

export const LockBadge = ({ isReadonly }: { isReadonly: boolean }) => {
  if (!isReadonly) return null;

  return (
    <span
      className="ml-1 inline-flex flex-shrink-0 items-center"
      title="Read-only"
      aria-label="Read-only"
    >
      <Icon name="lock" size="sm" className="text-muted-foreground opacity-70" />
    </span>
  );
};
