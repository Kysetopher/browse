import React from 'react';
import { formatFileSize, getFileIcon } from '@/lib/utils';
import type { FileEntry, SearchResult } from '@/lib/tauri-api';
import type { LiveSearchResult } from '@/hooks/use-live-search';

// ── Highlight helper ─────────────────────────────────────────────────────────

export const highlightMatch = (text: string, query: string): React.ReactNode => {
  if (!query.trim()) return text;

  const parts = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return text;

  // Build a regex that matches any of the query parts
  const escaped = parts.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');

  const segments = text.split(regex);
  if (segments.length <= 1) return text;

  return segments.map((seg, i) => {
    const isMatch = parts.some((p) => seg.toLowerCase() === p);
    if (isMatch) {
      return (
        // eslint-disable-next-line react/no-array-index-key
        <span key={i} className="text-foreground font-bold">
          {seg}
        </span>
      );
    }
    // eslint-disable-next-line react/no-array-index-key
    return <span key={i}>{seg}</span>;
  });
};

// ── Result row component (local mode) ────────────────────────────────────────

interface ResultRowProps {
  item: LiveSearchResult;
  query: string;
  onNavigate: (parentDir: string, file: FileEntry) => void;
  onDoubleClick: (file: FileEntry) => void;
}

export const ResultRow = React.memo(
  ({ item, query, onNavigate, onDoubleClick }: ResultRowProps) => {
    const { file } = item;

    return (
      <div
        role="option"
        tabIndex={0}
        style={{ transition: 'background 0.1s' }}
        className="hover:bg-hover text-foreground active:bg-pressed flex cursor-pointer items-center gap-1.5 pt-1 pr-2 pb-1 pl-6 text-sm leading-5 active:transition-none"
        onClick={() => onNavigate(item.parentDir, file)}
        onDoubleClick={() => onDoubleClick(file)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onNavigate(item.parentDir, file);
          }
        }}
        title={file.path}
      >
        <span className="flex shrink-0 items-center">{getFileIcon(file)}</span>
        <span className="min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap">
          {highlightMatch(file.name, query)}
        </span>
        {!file.is_dir && (
          <span className="text-muted-foreground ml-1 shrink-0 text-[10px]">
            {formatFileSize(file.size)}
          </span>
        )}
      </div>
    );
  },
);
ResultRow.displayName = 'ResultRow';

// ── AI result row component ──────────────────────────────────────────────────

interface AIResultRowProps {
  result: SearchResult;
  query: string;
  onSelect: (result: SearchResult) => void;
}

export const AIResultRow = React.memo(({ result, query, onSelect }: AIResultRowProps) => {
  const relevanceBadge = (() => {
    switch (result.relevance_type) {
      case 'exact':
        return { label: 'Exact', color: 'var(--color-good)' };
      case 'semantic':
        return { label: 'Semantic', color: 'var(--color-primary)' };
      case 'fuzzy':
        return { label: 'Fuzzy', color: 'var(--color-warn)' };
      case 'metadata':
        return { label: 'Meta', color: 'var(--color-good)' };
      case 'ai_description':
        return { label: 'AI', color: 'var(--color-primary)' };
      case 'ai_reranked':
        return { label: 'AI Ranked', color: 'var(--color-primary)' };
      default:
        return { label: result.relevance_type, color: 'var(--color-primary)' };
    }
  })();

  return (
    <div
      role="option"
      tabIndex={0}
      style={{ transition: 'background 0.1s' }}
      className="hover:bg-hover text-foreground active:bg-pressed border-border cursor-pointer border-b px-2 py-1.5 text-sm leading-4.5 active:transition-none"
      onClick={() => onSelect(result)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          onSelect(result);
        }
      }}
      title={result.path}
    >
      <div className="mb-0.5 flex items-center gap-1.5">
        <span className="min-w-0 flex-1 overflow-hidden font-medium text-ellipsis whitespace-nowrap">
          {highlightMatch(result.filename, query)}
        </span>
        <span
          className="shrink-0 px-1.5 py-0.5 text-[10px] font-semibold"
          style={{ backgroundColor: `${relevanceBadge.color}20`, color: relevanceBadge.color }}
        >
          {relevanceBadge.label}
        </span>
        <span
          className="text-foreground shrink-0 px-1.5 py-0.5 text-[10px] font-semibold"
          style={{ backgroundColor: 'color-mix(in srgb, var(--color-primary) 15%, transparent)' }}
        >
          {(result.score ?? 0).toFixed(1)}
        </span>
      </div>
      <div className="text-muted-foreground overflow-hidden text-[10px] text-ellipsis whitespace-nowrap">
        {result.path}
      </div>
      {result.snippet && (
        <div className="text-muted-foreground mt-0.5 overflow-hidden text-[10px] text-ellipsis whitespace-nowrap italic opacity-80">
          {result.snippet}
        </div>
      )}
      {result.matches && result.matches.length > 0 && (
        <div className="mt-0.5 flex flex-wrap gap-1">
          {result.matches.slice(0, 3).map((match) => (
            <span
              key={match.token}
              className="text-muted-foreground px-1 py-0 text-[10px]"
              style={{ backgroundColor: 'color-mix(in srgb, var(--color-warn) 15%, transparent)' }}
            >
              {match.token}
              {match.context && match.context !== 'Filename match' ? ` - ${match.context}` : ''}
            </span>
          ))}
          {result.matches.length > 3 && (
            <span className="text-muted-foreground text-[10px]">+{result.matches.length - 3}</span>
          )}
        </div>
      )}
    </div>
  );
});
AIResultRow.displayName = 'AIResultRow';

// ── Group header component ───────────────────────────────────────────────────

interface GroupHeaderProps {
  parentDir: string;
  basePath: string;
}

export const GroupHeader = React.memo(({ parentDir, basePath }: GroupHeaderProps) => {
  // Show relative path from basePath
  let display = parentDir;
  if (display.startsWith(basePath)) {
    display = display.slice(basePath.length);
    if (display.startsWith('/') || display.startsWith('\\')) {
      display = display.slice(1);
    }
  }
  if (!display) display = '.';

  return (
    <div
      className="text-muted-foreground mt-1 flex items-center gap-1 px-2 py-1 text-[10px] font-semibold"
      style={{ letterSpacing: '0.03em' }}
    >
      {/* Folder icon inline SVG */}
      <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="shrink-0 opacity-70"
      >
        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
      </svg>
      <span className="overflow-hidden text-ellipsis whitespace-nowrap">{display}</span>
    </div>
  );
});
GroupHeader.displayName = 'GroupHeader';

// ── Spinner subcomponent ─────────────────────────────────────────────────────

export const Spinner = () => {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
      style={{ animation: 'spin 1s linear infinite' }}
    >
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  );
};
