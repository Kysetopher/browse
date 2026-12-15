import React from 'react';
import { FileEntry, FileTag, TauriAPI } from '@/lib/tauri-api';
import type { GitLastCommit } from '@/lib/tauri-api-types';
import { Badge, CommitChip, Icon, type BadgeTone } from '@chris/ui';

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
          className="border-opacity-20 border-background h-2 w-2 flex-shrink-0 border"
          style={{ backgroundColor: tag.color }}
          title={tag.name}
        />
      ))}
    </div>
  );
};

// ─── Git status dot displayed next to a file name ────────────────────────────

// git status: a letter badge (the shared Badge, status tones); hovering a tracked file's badge opens the card of the
// last commit that touched it (the shared CommitChip card), looked up only then
const GIT: Record<string, { letter: string; tone: BadgeTone; label: string }> = {
  modified: { letter: 'M', tone: 'warn', label: 'Modified' },
  renamed: { letter: 'R', tone: 'warn', label: 'Renamed' },
  new: { letter: 'A', tone: 'good', label: 'Added, not committed yet' },
  untracked: { letter: 'U', tone: 'good', label: 'Untracked: not in git yet' },
  deleted: { letter: 'D', tone: 'bad', label: 'Deleted' },
  conflict: { letter: '!', tone: 'bad', label: 'Conflict' },
};

export const GitBadge = ({ status, path }: { status: string | null; path: string }) => {
  const [commit, setCommit] = React.useState<GitLastCommit | null | undefined>(undefined);
  if (!status || status === 'ignored') return null;
  const g = GIT[status] ?? GIT.modified;
  const label = `Git: ${g.label}`;
  const cls = 'ml-1 h-4 px-1 font-mono text-[10px]';
  // nothing committed to show for a new file: just say what it is
  if (status === 'untracked' || status === 'new') {
    return (
      <Badge tone={g.tone} className={cls} description={label} aria-label={label}>
        {g.letter}
      </Badge>
    );
  }
  const load = () => {
    if (commit === undefined) TauriAPI.gitLastCommit(path).then(setCommit, () => setCommit(null));
  };
  return (
    <CommitChip
      commit={
        commit
          ? {
              sha: commit.sha,
              repo: `${commit.repo} · ${g.label.toLowerCase()} now`,
              subject: commit.subject,
              date: commit.date,
              href: commit.href ?? undefined,
            }
          : {
              sha: commit === null ? 'none' : '…',
              repo: g.label,
              subject: commit === null ? 'No commit yet' : 'Looking up the last commit…',
            }
      }
    >
      <Badge
        tone={g.tone}
        interactive
        className={cls}
        aria-label={label}
        onMouseEnter={load}
        onFocus={load}
      >
        {g.letter}
      </Badge>
    </CommitChip>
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
