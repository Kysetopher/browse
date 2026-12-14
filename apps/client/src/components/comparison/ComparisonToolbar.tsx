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
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        padding: '6px 16px',
        borderBottom: '1px solid var(--color-border)',
        fontSize: 11,
        backgroundColor: 'var(--color-hover)',
        flexShrink: 0,
        flexWrap: 'wrap',
      }}
    >
      {/* Change counts */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ color: 'var(--color-muted-foreground)', fontWeight: 600 }}>
          +{metadata.linesAdded} {t('comparison.additions', { count: metadata.linesAdded })}
        </span>
        <span style={{ color: 'var(--color-bad)', fontWeight: 600 }}>
          -{metadata.linesRemoved} {t('comparison.deletions', { count: metadata.linesRemoved })}
        </span>
        {metadata.linesModified > 0 && (
          <span style={{ color: 'var(--color-muted-foreground)', fontWeight: 600 }}>
            ~{metadata.linesModified}{' '}
            {t('comparison.modifications', { count: metadata.linesModified })}
          </span>
        )}
      </div>

      {/* Separator */}
      <span style={{ color: 'var(--color-border)', userSelect: 'none' }}>|</span>

      {/* File sizes */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          color: 'var(--color-muted-foreground)',
        }}
      >
        <span>{formatSize(file1.size)}</span>
        <span style={{ color: 'var(--color-muted-foreground)' }}>{t('comparison.vs')}</span>
        <span>{formatSize(file2.size)}</span>
        <span
          style={{
            fontSize: 10,
            padding: '1px 5px',
            borderRadius: 3,
            backgroundColor: sizeBgColor,
            color: sizeTextColor,
          }}
        >
          {sizeDiffStr}
        </span>
      </div>

      {/* Separator */}
      <span style={{ color: 'var(--color-border)', userSelect: 'none' }}>|</span>

      {/* Similarity */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <span style={{ color: 'var(--color-muted-foreground)' }}>{t('comparison.similarity')}</span>
        <span
          style={{
            fontWeight: 600,
            color: similarityColor,
          }}
        >
          {(similarity * 100).toFixed(1)}%
        </span>
      </div>

      {/* Encoding (both are UTF-8 text in this comparison) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          color: 'var(--color-muted-foreground)',
          marginLeft: 'auto',
        }}
      >
        <span>UTF-8</span>
        <span style={{ color: 'var(--color-border)' }}>|</span>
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
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '4px 16px',
        borderBottom: '1px solid var(--color-border)',
        fontSize: 11,
        flexShrink: 0,
      }}
    >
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
      <div style={{ flex: 1 }} />

      {/* Change navigation */}
      {hunks.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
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
            style={{
              padding: '2px 8px',
              fontSize: 10,
              color: 'var(--color-muted-foreground)',
              backgroundColor: 'color-mix(in srgb, var(--color-foreground) 4%, transparent)',
              borderRadius: 3,
              fontVariantNumeric: 'tabular-nums',
              minWidth: 60,
              textAlign: 'center',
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
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '5px 16px',
          borderBottom: '1px solid var(--color-border)',
          fontSize: 12,
          flexShrink: 0,
        }}
      >
        <Icon
          name="file"
          style={{ width: 14, height: 14, color: 'var(--color-bad)', flexShrink: 0 }}
        />
        <span style={{ color: 'var(--color-foreground)', fontWeight: 500 }} title={file1.path}>
          {file1.name}
        </span>
        <span style={{ color: 'var(--color-muted-foreground)' }}>{formatSize(file1.size)}</span>
        <span style={{ color: 'var(--color-muted-foreground)', margin: '0 4px' }}>
          {t('comparison.vs')}
        </span>
        <Icon
          name="file"
          style={{ width: 14, height: 14, color: 'var(--color-muted-foreground)', flexShrink: 0 }}
        />
        <span style={{ color: 'var(--color-foreground)', fontWeight: 500 }} title={file2.path}>
          {file2.name}
        </span>
        <span style={{ color: 'var(--color-muted-foreground)' }}>{formatSize(file2.size)}</span>
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        borderBottom: '1px solid var(--color-border)',
        fontSize: 12,
        flexShrink: 0,
      }}
    >
      {/* Left file */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '5px 16px',
          borderRight: '1px solid var(--color-border)',
          minWidth: 0,
        }}
      >
        <Icon
          name="file"
          style={{ width: 14, height: 14, color: 'var(--color-bad)', flexShrink: 0 }}
        />
        <span
          style={{
            color: 'var(--color-foreground)',
            fontWeight: 500,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
          title={file1.path}
        >
          {file1.name}
        </span>
        <span style={{ color: 'var(--color-muted-foreground)', flexShrink: 0, fontSize: 11 }}>
          {formatSize(file1.size)}
        </span>
      </div>
      {/* Right file */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '5px 16px',
          minWidth: 0,
        }}
      >
        <Icon
          name="file"
          style={{ width: 14, height: 14, color: 'var(--color-muted-foreground)', flexShrink: 0 }}
        />
        <span
          style={{
            color: 'var(--color-foreground)',
            fontWeight: 500,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
          title={file2.path}
        >
          {file2.name}
        </span>
        <span style={{ color: 'var(--color-muted-foreground)', flexShrink: 0, fontSize: 11 }}>
          {formatSize(file2.size)}
        </span>
      </div>
    </div>
  );
};
