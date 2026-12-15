import React from 'react';
import { Icon, ScrollArea, Spinner } from '@chris/ui';

// The shared layout of every preview in Quick Look (the right-side Sheet): the content fills the panel edge to edge,
// with no frame, title or decoration of its own. Real controls (page buttons, a format switch, sheet tabs) sit in one
// thin bar at the bottom; loading and "can't preview" are a quiet line in the middle.

/** A preview's root: fills the Sheet. */
export const PreviewRoot = ({ children }: { children: React.ReactNode }) => (
  <div className="flex min-h-0 flex-1 flex-col">{children}</div>
);

/** Scrolling text content (text, JSON, markdown, documents), with a small inset so text doesn't touch the edge. */
export const PreviewScroll = ({ children }: { children: React.ReactNode }) => (
  <ScrollArea className="min-h-0 flex-1">
    <div className="p-4">{children}</div>
  </ScrollArea>
);

/** The one bar for a preview's real controls and notes, at the bottom. */
export const PreviewBar = ({ children }: { children: React.ReactNode }) => (
  <div className="border-border text-muted-foreground flex shrink-0 items-center gap-2 border-t px-3 py-2 text-xs">
    {children}
  </div>
);

/** Loading, or why there is no preview: a quiet line in the middle of the panel. */
export const PreviewState = ({
  loading,
  title,
  detail,
}: {
  loading?: boolean;
  title: string;
  detail?: string | null;
}) => (
  <div
    className="text-muted-foreground m-auto flex flex-col items-center gap-2 p-4 text-center"
    // loading is announced to screen readers ("Loading preview"), as the old placeholder was
    {...(loading
      ? { role: 'status', 'aria-live': 'polite' as const, 'aria-label': 'Loading preview' }
      : {})}
  >
    {/* the state announces itself, so the spinner inside it stays quiet */}
    {loading ? (
      <Spinner role={undefined} aria-label={undefined} aria-hidden />
    ) : (
      <Icon name="circle-alert" />
    )}
    <p className="text-sm">{title}</p>
    {detail && <p className="text-text-dim text-xs">{detail}</p>}
  </div>
);
