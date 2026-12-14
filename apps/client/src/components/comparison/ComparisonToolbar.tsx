import React from 'react';
import { useTranslation } from 'react-i18next';
import type { DiffHunk, ViewMode } from '@/pages/file-comparison-helpers';
import { Button, Icon, Segmented } from '@chris/ui';

// ─── Statistics header ───────────────────────────────────────────────────
interface StatsHeaderProps {
  file1: { name: string; path: string; size: number };
  file2: { name: string; path: string; size: number };
  metadata: {
    linesAdded: number;
    linesRemoved: number;
    linesModified: number;
    totalLines1: number;
    totalLines2: number;
    processingTime: number;
    algorithm: string;
  };
  identical: boolean;
  similarity: number;
  formatSize: (b: number) => string;
}

export const StatsHeader = ({
  file1,
  file2,
  metadata,
  identical,
  similarity,
  formatSize,
}: StatsHeaderProps) => {
  const { t } = useTranslation();
  const sizeDiff = file2.size - file1.size;
  let sizeDiffStr: string;
  if (sizeDiff > 0) {
    sizeDiffStr = `+${formatSize(sizeDiff)}`;
  } else if (sizeDiff < 0) {
    sizeDiffStr = `-${formatSize(Math.abs(sizeDiff))}`;
  } else {
    sizeDiffStr = t('comparison.sizeSame');
  }

  let sizeBgColor: string;
  if (sizeDiff === 0) {
    sizeBgColor = 'color-mix(in srgb, var(--color-primary-foreground) 5%, transparent)';
  } else if (sizeDiff > 0) {
    sizeBgColor = 'color-mix(in srgb, var(--color-good) 12%, transparent)';
  } else {
    sizeBgColor = 'color-mix(in srgb, var(--color-bad) 12%, transparent)';
  }

  let sizeTextColor: string;
  if (sizeDiff === 0) {
    sizeTextColor = 'var(--color-muted-foreground)';
  } else if (sizeDiff > 0) {
    sizeTextColor = 'var(--color-muted-foreground)';
  } else {
    sizeTextColor = 'var(--color-bad)';
  }

  let similarityColor: string;
  if (identical) {
    similarityColor = 'var(--color-muted-foreground)';
  } else if (similarity > 0.8) {
    similarityColor = 'var(--color-muted-foreground)';
  } else {
    similarityColor = 'var(--color-bad)';
  }

  return (
    <div className="border-border bg-hover flex shrink-0 flex-wrap items-center gap-4 border-b px-4 py-1.5 text-xs">
      {/* Change counts */}
      <div className="flex items-center gap-2">
        <span className="text-muted-foreground font-semibold">
          +{metadata.linesAdded} {t('comparison.additions', { count: metadata.linesAdded })}
        </span>
        <span className="text-bad font-semibold">
          -{metadata.linesRemoved} {t('comparison.deletions', { count: metadata.linesRemoved })}
        </span>
        {metadata.linesModified > 0 && (
          <span className="text-muted-foreground font-semibold">
            ~{metadata.linesModified}{' '}
            {t('comparison.modifications', { count: metadata.linesModified })}
          </span>
        )}
      </div>

      {/* Separator */}
      <span className="text-border select-none">|</span>

      {/* File sizes */}
      <div className="text-muted-foreground flex items-center gap-1.5">
        <span>{formatSize(file1.size)}</span>
        <span className="text-muted-foreground">{t('comparison.vs')}</span>
        <span>{formatSize(file2.size)}</span>
        <span
          className="px-1.5 py-0.5 text-[10px]"
          style={{ backgroundColor: sizeBgColor, color: sizeTextColor }}
        >
          {sizeDiffStr}
        </span>
      </div>

      {/* Separator */}
      <span className="text-border select-none">|</span>

      {/* Similarity */}
      <div className="flex items-center gap-1">
        <span className="text-muted-foreground">{t('comparison.similarity')}</span>
        <span className="font-semibold" style={{ color: similarityColor }}>
          {(similarity * 100).toFixed(1)}%
        </span>
      </div>

      {/* Encoding (both are UTF-8 text in this comparison) */}
      <div className="text-muted-foreground ml-auto flex items-center gap-1">
        <span>UTF-8</span>
        <span className="text-border">|</span>
        <span>{metadata.algorithm}</span>
      </div>
    </div>
  );
};

// ─── Diff toolbar with navigation and view toggle ────────────────────────
interface DiffToolbarProps {
  viewMode: ViewMode;
  onViewModeChange: (m: ViewMode) => void;
  hunks: DiffHunk[];
  currentHunkIdx: number;
  onNext: () => void;
  onPrev: () => void;
  onRefresh: () => void;
}

export const DiffToolbar = ({
  viewMode,
  onViewModeChange,
  hunks,
  currentHunkIdx,
  onNext,
  onPrev,
  onRefresh,
}: DiffToolbarProps) => {
  const { t } = useTranslation();

  return (
    <div className="border-border flex shrink-0 items-center gap-2 border-b px-4 py-1 text-xs">
      {/* View mode toggle */}
      <Segmented
        value={viewMode}
        onChange={onViewModeChange}
        options={[
          { value: 'side-by-side', label: t('comparison.sideBySide') },
          { value: 'unified', label: t('comparison.unified') },
        ]}
      />

      {/* Spacer */}
      <div className="flex-1" />

      {/* Change navigation */}
      {hunks.length > 0 && (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            icon="chevrons-up"
            onClick={onPrev}
            disabled={currentHunkIdx <= 0}
            title={t('comparison.prevChangeTitle')}
            aria-label={t('comparison.prevChangeTitle')}
          />
          <span
            className="text-muted-foreground min-w-15 px-2 py-0.5 text-center text-[10px]"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-foreground) 4%, transparent)',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {t('comparison.changeOf', {
              current: hunks.length > 0 ? currentHunkIdx + 1 : 0,
              total: hunks.length,
            })}
          </span>
          <Button
            variant="ghost"
            size="icon"
            icon="chevrons-down"
            onClick={onNext}
            disabled={currentHunkIdx >= hunks.length - 1}
            title={t('comparison.nextChangeTitle')}
            aria-label={t('comparison.nextChangeTitle')}
          />
        </div>
      )}

      {/* Refresh */}
      <Button
        variant="ghost"
        size="icon"
        icon="refresh-cw"
        onClick={onRefresh}
        title={t('comparison.refreshTitle')}
        aria-label={t('comparison.refreshTitle')}
      />
    </div>
  );
};

// ─── File name bar ───────────────────────────────────────────────────────
interface FileNameBarProps {
  file1: { name: string; path: string; size: number };
  file2: { name: string; path: string; size: number };
  similarity: number;
  identical: boolean;
  onRefresh: () => void;
  formatSize: (b: number) => string;
  viewMode?: ViewMode;
}

export const FileNameBar = ({
  file1,
  file2,
  similarity: _similarity,
  identical: _identical,
  onRefresh: _onRefresh,
  formatSize,
  viewMode,
}: FileNameBarProps) => {
  const { t } = useTranslation();
  if (viewMode === 'unified') {
    return (
      <div className="border-border flex shrink-0 items-center gap-3 border-b px-4 py-1.5 text-sm">
        <Icon name="file" className="text-bad h-3.5 w-3.5 shrink-0" />
        <span className="text-foreground font-medium" title={file1.path}>
          {file1.name}
        </span>
        <span className="text-muted-foreground">{formatSize(file1.size)}</span>
        <span className="text-muted-foreground mx-1 my-0">{t('comparison.vs')}</span>
        <Icon name="file" className="text-muted-foreground h-3.5 w-3.5 shrink-0" />
        <span className="text-foreground font-medium" title={file2.path}>
          {file2.name}
        </span>
        <span className="text-muted-foreground">{formatSize(file2.size)}</span>
      </div>
    );
  }

  return (
    <div className="border-border flex shrink-0 items-center border-b text-sm">
      {/* Left file */}
      <div className="border-border flex min-w-0 flex-1 items-center gap-2 border-r px-4 py-1.5">
        <Icon name="file" className="text-bad h-3.5 w-3.5 shrink-0" />
        <span
          className="text-foreground overflow-hidden font-medium text-ellipsis whitespace-nowrap"
          title={file1.path}
        >
          {file1.name}
        </span>
        <span className="text-muted-foreground shrink-0 text-xs">{formatSize(file1.size)}</span>
      </div>
      {/* Right file */}
      <div className="flex min-w-0 flex-1 items-center gap-2 px-4 py-1.5">
        <Icon name="file" className="text-muted-foreground h-3.5 w-3.5 shrink-0" />
        <span
          className="text-foreground overflow-hidden font-medium text-ellipsis whitespace-nowrap"
          title={file2.path}
        >
          {file2.name}
        </span>
        <span className="text-muted-foreground shrink-0 text-xs">{formatSize(file2.size)}</span>
      </div>
    </div>
  );
};
