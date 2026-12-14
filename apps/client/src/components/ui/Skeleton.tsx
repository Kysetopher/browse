import React from 'react';
import { Skeleton } from '@chris/ui';

// The placeholder blocks are the shared pulsing Skeleton from @chris/ui; the layouts below
// (file grid, list, preview, sidebar) are browse-specific compositions of them.
const px = (v: string | number) => (typeof v === 'number' ? `${v}px` : v);

interface SkeletonLineProps {
  width?: string | number;
  height?: string | number;
  style?: React.CSSProperties;
  className?: string;
}

export const SkeletonLine = ({
  width = '100%',
  height = 12,
  style,
  className,
}: SkeletonLineProps) => (
  <Skeleton className={className} style={{ width: px(width), height: px(height), ...style }} />
);

interface SkeletonBlockProps {
  width?: string | number;
  height?: string | number;
  borderRadius?: string | number;
  style?: React.CSSProperties;
}

export const SkeletonBlock = ({
  width = '100%',
  height = 80,
  borderRadius,
  style,
}: SkeletonBlockProps) => (
  <Skeleton
    style={{
      width: px(width),
      height: px(height),
      ...(borderRadius !== undefined && { borderRadius: px(borderRadius) }),
      ...style,
    }}
  />
);

interface SkeletonCircleProps {
  size?: number;
  style?: React.CSSProperties;
}

export const SkeletonCircle = ({ size = 40, style }: SkeletonCircleProps) => (
  <Skeleton style={{ width: size, height: size, borderRadius: '50%', ...style }} />
);

// ─── FileGridSkeleton ────────────────────────────────────────────────────────
// Matches the FileGrid layout: a grid of file-item-shaped placeholders.
// Default count = 12 to fill a typical viewport.

interface FileGridSkeletonProps {
  count?: number;
  viewMode?: string;
}

export const FileGridSkeleton = ({ count = 12, viewMode = 'medium' }: FileGridSkeletonProps) => {
  const isListView = viewMode === 'list';

  if (isListView) {
    return <FileListSkeleton count={count} />;
  }

  // Grid view: cards with icon placeholder + text lines
  return (
    <div
      role="status"
      aria-label="Loading files"
      aria-live="polite"
      className="grid gap-2 p-2"
      style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))' }}
    >
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className="border-border flex flex-col items-center gap-2 border p-4"
          style={{ backgroundColor: 'transparent' }}
        >
          {/* Icon placeholder */}
          <SkeletonBlock width={40} height={40} borderRadius={6} />
          {/* Filename placeholder */}
          <SkeletonLine width="80%" height={10} />
        </div>
      ))}
    </div>
  );
};

// ─── FileListSkeleton ────────────────────────────────────────────────────────
// Matches the list/details view: rows with icon + text.

interface FileListSkeletonProps {
  count?: number;
}

export const FileListSkeleton = ({ count = 10 }: FileListSkeletonProps) => {
  return (
    <div
      role="status"
      aria-label="Loading files"
      aria-live="polite"
      className="flex flex-col gap-1 p-2"
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-center gap-2.5 px-2 py-1.5">
          {/* Icon */}
          <SkeletonBlock width={20} height={20} borderRadius={4} />
          {/* Filename */}
          <SkeletonLine width={`${55 + (i % 4) * 10}%`} height={10} />
          {/* Size column */}
          <SkeletonLine width={48} height={10} className="ml-auto shrink-0" />
        </div>
      ))}
    </div>
  );
};

// ─── PreviewSkeleton ─────────────────────────────────────────────────────────
// Placeholder for the preview panel while content is loading.

export const PreviewSkeleton = () => {
  return (
    <div
      role="status"
      aria-label="Loading preview"
      aria-live="polite"
      className="flex h-full flex-col items-center justify-center gap-4 p-6"
    >
      {/* Large preview area placeholder */}
      <SkeletonBlock width="100%" height={160} borderRadius={8} />
      {/* Title line */}
      <SkeletonLine width="60%" height={14} />
      {/* Subtitle / metadata lines */}
      <div className="flex w-full flex-col gap-2">
        <SkeletonLine width="80%" height={10} />
        <SkeletonLine width="45%" height={10} />
      </div>
    </div>
  );
};

// ─── SidebarSkeleton ─────────────────────────────────────────────────────────
// Placeholder for the sidebar tree while it loads (quick links, drives, etc.).

interface SidebarSkeletonProps {
  sections?: number;
  itemsPerSection?: number;
}

export const SidebarSkeleton = ({ sections = 3, itemsPerSection = 4 }: SidebarSkeletonProps) => {
  return (
    <div
      role="status"
      aria-label="Loading sidebar"
      aria-live="polite"
      className="flex flex-col gap-4 px-2 py-3"
    >
      {Array.from({ length: sections }, (_, s) => (
        <div key={s} className="flex flex-col gap-1.5">
          {/* Section header */}
          <SkeletonLine width={80} height={10} className="mb-1" />
          {/* Items */}
          {Array.from({ length: itemsPerSection }, (_, i) => (
            <div key={i} className="flex items-center gap-2 pl-2">
              <SkeletonBlock width={16} height={16} borderRadius={3} />
              <SkeletonLine width={`${50 + (i % 3) * 15}%`} height={10} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
};
