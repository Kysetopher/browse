import React, { useState, useEffect, useCallback } from 'react';
import { Badge, Button, ScrollArea, ToastCard } from '@chris/ui';
import type { FileChangeSet } from '@/hooks/use-focus-change-tracker';

const AUTO_DISMISS_MS = 30_000; // 30 seconds
const DOT = { good: 'bg-good', bad: 'bg-bad', warn: 'bg-warn' } as const;

interface ChangeSummaryToastProps {
  changes: FileChangeSet;
  onDismiss: () => void;
  onReview: () => void;
}

/** "N files changed while you were away": the shared toast card, above the status bar, with Review / Details /
 * Dismiss. It closes itself after 30 s unless you touch it. */
const ChangeSummaryToast = React.memo(
  ({ changes, onDismiss, onReview }: ChangeSummaryToastProps) => {
    const [expanded, setExpanded] = useState(false);
    const [interacted, setInteracted] = useState(false);

    useEffect(() => {
      if (interacted) return;
      const timer = setTimeout(onDismiss, AUTO_DISMISS_MS);
      return () => clearTimeout(timer);
    }, [interacted, onDismiss]);

    const handleExpand = useCallback(() => {
      setInteracted(true);
      setExpanded((prev) => !prev);
    }, []);

    const allChanges = [
      ...changes.added.map((c) => ({ ...c, tone: 'good' as const })),
      ...changes.removed.map((c) => ({ ...c, tone: 'bad' as const })),
      ...changes.modified.map((c) => ({ ...c, tone: 'warn' as const })),
    ];

    return (
      // placed above the status bar (the shared toast stack sits in the corner, over it)
      <div className="pointer-events-none fixed right-4 bottom-10 z-[80] w-96 max-w-[calc(100vw-2rem)]">
        <ToastCard
          title={`${changes.totalCount} file${changes.totalCount !== 1 ? 's' : ''} changed while you were away`}
          onClose={onDismiss}
          body={
            <div className="flex flex-col gap-2 pt-1">
              <div className="flex flex-wrap gap-1.5">
                {changes.added.length > 0 && <Badge tone="good">+{changes.added.length} new</Badge>}
                {changes.removed.length > 0 && (
                  <Badge tone="bad">-{changes.removed.length} deleted</Badge>
                )}
                {changes.modified.length > 0 && (
                  <Badge tone="warn">~{changes.modified.length} modified</Badge>
                )}
              </div>
              <div className="flex gap-1.5">
                <Button variant="primary" onClick={onReview}>
                  Review
                </Button>
                <Button variant="ghost" onClick={handleExpand}>
                  {expanded ? 'Collapse' : 'Details'}
                </Button>
              </div>
              {expanded && (
                <ScrollArea className="border-border max-h-44 border-t pt-1">
                  {allChanges.map((change) => (
                    <div
                      key={change.path}
                      className="text-foreground flex items-center gap-1.5 py-0.5"
                    >
                      <span
                        aria-hidden="true"
                        className={`size-1.5 shrink-0 ${DOT[change.tone]}`}
                      />
                      <span className="min-w-0 flex-1 truncate">{change.name}</span>
                      <span className="text-muted-foreground text-[10px]">{change.type}</span>
                    </div>
                  ))}
                </ScrollArea>
              )}
            </div>
          }
        />
      </div>
    );
  },
);
ChangeSummaryToast.displayName = 'ChangeSummaryToast';

export default ChangeSummaryToast;
