import React, { useMemo } from 'react';
import type { SideBySideLine } from '@/lib/file-comparison';
import { tokenizeLine, type DiffSegment } from '@/pages/file-comparison-helpers';
import { Icon } from '@chris/ui';

// ─── Side-by-side view ───────────────────────────────────────────────────
interface SideBySideViewProps {
  segments: DiffSegment[];
  language: string;
  leftRef: React.RefObject<HTMLDivElement | null>;
  rightRef: React.RefObject<HTMLDivElement | null>;
  onScroll: (source: 'left' | 'right') => void;
  onToggleSection: (idx: number) => void;
}

export const SideBySideView = ({
  segments,
  language,
  leftRef,
  rightRef,
  onScroll,
  onToggleSection,
}: SideBySideViewProps) => {
  return (
    <div className="grid min-h-0 flex-1 overflow-hidden" style={{ gridTemplateColumns: '1fr 1fr' }}>
      {/* Left */}
      <div
        ref={leftRef as React.RefObject<HTMLDivElement>}
        className="border-border overflow-auto border-r"
        onScroll={() => onScroll('left')}
      >
        <div className="min-w-max font-mono text-sm leading-5">
          {segments.map((seg, segIdx) =>
            seg.kind === 'collapsed' ? (
              <CollapsedSection
                // eslint-disable-next-line react/no-array-index-key
                key={`c-${segIdx}`}
                count={seg.count}
                onExpand={() => onToggleSection(segIdx)}
              />
            ) : (
              seg.lines.map(({ line, originalIndex }) => (
                <DiffRowEnhanced
                  key={`l-${originalIndex}`}
                  row={line}
                  side="left"
                  language={language}
                  dataIdx={originalIndex}
                />
              ))
            ),
          )}
        </div>
      </div>
      {/* Right */}
      <div
        ref={rightRef as React.RefObject<HTMLDivElement>}
        className="overflow-auto"
        onScroll={() => onScroll('right')}
      >
        <div className="min-w-max font-mono text-sm leading-5">
          {segments.map((seg, segIdx) =>
            seg.kind === 'collapsed' ? (
              <CollapsedSection
                // eslint-disable-next-line react/no-array-index-key
                key={`c-${segIdx}`}
                count={seg.count}
                onExpand={() => onToggleSection(segIdx)}
              />
            ) : (
              seg.lines.map(({ line, originalIndex }) => (
                <DiffRowEnhanced
                  key={`r-${originalIndex}`}
                  row={line}
                  side="right"
                  language={language}
                  dataIdx={originalIndex}
                />
              ))
            ),
          )}
        </div>
      </div>
    </div>
  );
};

// ─── Unified view ────────────────────────────────────────────────────────
interface UnifiedViewProps {
  segments: DiffSegment[];
  language: string;
  unifiedRef: React.RefObject<HTMLDivElement | null>;
  onToggleSection: (idx: number) => void;
}

export const UnifiedView = ({
  segments,
  language,
  unifiedRef,
  onToggleSection,
}: UnifiedViewProps) => {
  return (
    <div
      ref={unifiedRef as React.RefObject<HTMLDivElement>}
      className="min-h-0 flex-1 overflow-auto"
    >
      <div className="min-w-max font-mono text-sm leading-5">
        {segments.map((seg, segIdx) =>
          seg.kind === 'collapsed' ? (
            <CollapsedSection
              // eslint-disable-next-line react/no-array-index-key
              key={`c-${segIdx}`}
              count={seg.count}
              onExpand={() => onToggleSection(segIdx)}
            />
          ) : (
            seg.lines.map(({ line, originalIndex }) => (
              <UnifiedDiffRow
                key={`u-${originalIndex}`}
                row={line}
                language={language}
                dataIdx={originalIndex}
              />
            ))
          ),
        )}
      </div>
    </div>
  );
};

// ─── Enhanced diff row (side-by-side) ────────────────────────────────────
const DiffRowEnhanced = ({
  row,
  side,
  language,
  dataIdx,
}: {
  row: SideBySideLine;
  side: 'left' | 'right';
  language: string;
  dataIdx: number;
}) => {
  const lineNum = side === 'left' ? row.lineLeft : row.lineRight;
  const content = side === 'left' ? row.contentLeft : row.contentRight;
  const isPadding = lineNum === undefined;

  // Background color
  let bgColor = 'transparent';
  let gutterBg = 'transparent';
  let gutterMarker = ' ';
  let gutterColor = 'var(--color-muted-foreground)';

  if (row.type === 'removed') {
    if (side === 'left') {
      bgColor = 'color-mix(in srgb, var(--color-bad) 8%, transparent)';
      gutterBg = 'color-mix(in srgb, var(--color-bad) 15%, transparent)';
      gutterMarker = '-';
      gutterColor = 'var(--color-bad)';
    } else {
      bgColor = 'color-mix(in srgb, var(--color-primary-foreground) 2%, transparent)';
    }
  } else if (row.type === 'added') {
    if (side === 'right') {
      bgColor = 'color-mix(in srgb, var(--color-good) 8%, transparent)';
      gutterBg = 'color-mix(in srgb, var(--color-good) 15%, transparent)';
      gutterMarker = '+';
      gutterColor = 'var(--color-muted-foreground)';
    } else {
      bgColor = 'color-mix(in srgb, var(--color-primary-foreground) 2%, transparent)';
    }
  }

  // Syntax highlighting tokens
  const tokens = useMemo(() => {
    if (isPadding || !content) return [{ text: content || '', color: 'var(--color-foreground)' }];
    return tokenizeLine(content, language);
  }, [content, language, isPadding]);

  return (
    <div
      data-diff-idx={dataIdx}
      className="flex min-h-5"
      style={{ backgroundColor: bgColor }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLElement).style.filter = 'brightness(1.15)';
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.filter = '';
      }}
    >
      {/* Line number gutter */}
      <span
        className="w-12 shrink-0 pr-2 text-right text-xs select-none"
        style={{ color: gutterColor, backgroundColor: gutterBg, opacity: isPadding ? 0 : 1 }}
      >
        {isPadding ? '' : lineNum}
      </span>
      {/* Marker gutter */}
      <span
        className="w-4.5 shrink-0 text-center font-bold select-none"
        style={{ color: gutterColor, backgroundColor: gutterBg }}
      >
        {isPadding ? '' : gutterMarker}
      </span>
      {/* Content with syntax highlighting */}
      <span className="flex-1 pr-4 whitespace-pre">
        {tokens.map((t, i) => (
          // eslint-disable-next-line react/no-array-index-key
          <span key={i} style={{ color: t.color }}>
            {t.text}
          </span>
        ))}
      </span>
    </div>
  );
};

// ─── Unified diff row ────────────────────────────────────────────────────
const UnifiedDiffRow = ({
  row,
  language,
  dataIdx,
}: {
  row: SideBySideLine;
  language: string;
  dataIdx: number;
}) => {
  let bgColor = 'transparent';
  let gutterBg = 'transparent';
  let marker = ' ';
  let markerColor = 'var(--color-muted-foreground)';
  let content = '';

  if (row.type === 'removed') {
    bgColor = 'color-mix(in srgb, var(--color-bad) 8%, transparent)';
    gutterBg = 'color-mix(in srgb, var(--color-bad) 15%, transparent)';
    marker = '-';
    markerColor = 'var(--color-bad)';
    content = row.contentLeft;
  } else if (row.type === 'added') {
    bgColor = 'color-mix(in srgb, var(--color-good) 8%, transparent)';
    gutterBg = 'color-mix(in srgb, var(--color-good) 15%, transparent)';
    marker = '+';
    markerColor = 'var(--color-muted-foreground)';
    content = row.contentRight;
  } else {
    content = row.contentLeft || row.contentRight;
  }

  const tokens = useMemo(() => tokenizeLine(content, language), [content, language]);

  return (
    <div
      data-diff-idx={dataIdx}
      className="flex min-h-5"
      style={{ backgroundColor: bgColor }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLElement).style.filter = 'brightness(1.15)';
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.filter = '';
      }}
    >
      {/* Left line number */}
      <span
        className="text-muted-foreground w-12 shrink-0 pr-1 text-right text-xs select-none"
        style={{ backgroundColor: gutterBg, opacity: row.lineLeft != null ? 1 : 0.3 }}
      >
        {row.lineLeft ?? ''}
      </span>
      {/* Right line number */}
      <span
        className="text-muted-foreground w-12 shrink-0 pr-2 text-right text-xs select-none"
        style={{ backgroundColor: gutterBg, opacity: row.lineRight != null ? 1 : 0.3 }}
      >
        {row.lineRight ?? ''}
      </span>
      {/* Marker */}
      <span
        className="w-4.5 shrink-0 text-center font-bold select-none"
        style={{ color: markerColor, backgroundColor: gutterBg }}
      >
        {marker}
      </span>
      {/* Content */}
      <span className="flex-1 pr-4 whitespace-pre">
        {tokens.map((t, i) => (
          // eslint-disable-next-line react/no-array-index-key
          <span key={i} style={{ color: t.color }}>
            {t.text}
          </span>
        ))}
      </span>
    </div>
  );
};

// ─── Collapsed section ───────────────────────────────────────────────────
const CollapsedSection = ({ count, onExpand }: { count: number; onExpand: () => void }) => {
  return (
    <div
      className="flex min-h-6 cursor-pointer items-center justify-center px-0 py-0.5"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--color-primary) 6%, transparent)',
        borderTop: '1px solid color-mix(in srgb, var(--color-primary) 15%, transparent)',
        borderBottom: '1px solid color-mix(in srgb, var(--color-primary) 15%, transparent)',
        transition: 'background-color 0.15s',
      }}
      onClick={onExpand}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLElement).style.backgroundColor =
          'color-mix(in srgb, var(--color-primary) 12%, transparent)';
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.backgroundColor =
          'color-mix(in srgb, var(--color-primary) 6%, transparent)';
      }}
      title={`Click to expand ${count} unchanged lines`}
    >
      <Icon name="chevron-down" className="text-foreground mr-1.5 h-3 w-3" />
      <span className="text-foreground text-xs select-none">
        Show {count} unchanged line{count !== 1 ? 's' : ''}
      </span>
    </div>
  );
};
