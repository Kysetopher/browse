import React from 'react';
import { diffStrings, DiffText, WarningIcon, CheckIcon } from '../bulk-rename-helpers';
import type { BulkRenameResult } from '@/lib/tauri-api';

interface DisplayItem {
  original_name: string;
  new_name: string;
  success?: boolean;
  error?: string | null;
}

interface RenamePreviewListProps {
  displayData: DisplayItem[];
  conflictSet: Set<string>;
  hasConflicts: boolean;
  changedCount: number;
  results: BulkRenameResult[] | null;
}

const RenamePreviewList = ({
  displayData,
  conflictSet,
  hasConflicts,
  changedCount,
  results,
}: RenamePreviewListProps) => {
  if (displayData.length === 0) return null;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <label
          className="text-muted-foreground text-sm font-medium uppercase"
          style={{ letterSpacing: '0.05em' }}
        >
          {results ? 'Results' : 'Preview'}
        </label>
        <div className="text-muted-foreground flex items-center gap-3 text-xs">
          {hasConflicts && (
            <span className="text-muted-foreground flex items-center gap-1">
              <WarningIcon /> {conflictSet.size} conflict
              {conflictSet.size !== 1 ? 's' : ''}
            </span>
          )}
          <span>{changedCount} changed</span>
          <span>{displayData.length - changedCount} unchanged</span>
        </div>
      </div>
      <div className="bg-surface border-border overflow-hidden border">
        <div className="max-h-70 overflow-y-auto">
          <table className="w-full text-sm" style={{ borderCollapse: 'collapse' }}>
            <thead>
              <tr className="bg-surface-dim sticky top-0 z-[1]">
                <th
                  className="text-muted-foreground border-border border-b px-2.5 py-2 text-left text-xs font-medium"
                  style={{ width: '42%' }}
                >
                  Current Name
                </th>
                <th className="text-muted-foreground border-border w-7.5 border-b px-1 py-2 text-center text-xs font-medium" />
                <th
                  className="text-muted-foreground border-border border-b px-2.5 py-2 text-left text-xs font-medium"
                  style={{ width: '42%' }}
                >
                  New Name
                </th>
                <th className="text-muted-foreground border-border w-10 border-b px-2.5 py-2 text-center text-xs font-medium">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {displayData.map((item, index) => (
                <PreviewRow
                  key={item.original_name}
                  item={item}
                  index={index}
                  totalCount={displayData.length}
                  isConflict={
                    conflictSet.has(item.new_name) && item.original_name !== item.new_name
                  }
                  isResult={results !== null}
                />
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Conflict warning */}
      {hasConflicts && !results && (
        <div
          className="text-muted-foreground mt-2 flex items-center gap-2 px-3 py-2 text-sm"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-warn) 10%, transparent)',
            border: '1px solid color-mix(in srgb, var(--color-warn) 30%, transparent)',
          }}
        >
          <WarningIcon />
          <span>
            {conflictSet.size} naming conflict{conflictSet.size !== 1 ? 's' : ''} detected. Multiple
            files would end up with the same name. Adjust the pattern to avoid data loss.
          </span>
        </div>
      )}

      {/* Error details for results */}
      {results && results.some((r) => !r.success) && (
        <div className="mt-2 flex flex-col gap-1">
          {results
            .filter((r) => !r.success)
            .map((r) => (
              <div
                key={r.original_name}
                className="text-bad px-2.5 py-1 text-xs"
                style={{ backgroundColor: 'color-mix(in srgb, var(--color-bad) 8%, transparent)' }}
              >
                <span className="font-semibold">{r.original_name}:</span> {r.error}
              </div>
            ))}
        </div>
      )}
    </div>
  );
};

// ── Row Sub-component ───────────────────────────────────────────────────────

interface PreviewRowProps {
  item: DisplayItem;
  index: number;
  totalCount: number;
  isConflict: boolean;
  isResult: boolean;
}

const PreviewRow = ({ item, index, totalCount, isConflict, isResult }: PreviewRowProps) => {
  const nameChanged = item.original_name !== item.new_name;
  const diff = nameChanged ? diffStrings(item.original_name, item.new_name) : null;

  const rowBg =
    isResult && item.success === false
      ? 'color-mix(in srgb, var(--color-bad) 8%, transparent)'
      : isConflict
        ? 'color-mix(in srgb, var(--color-warn) 6%, transparent)'
        : 'transparent';

  let statusCell: React.ReactNode;
  if (isResult) {
    statusCell = item.success ? (
      <span className="text-muted-foreground text-xs font-semibold" title="Success">
        OK
      </span>
    ) : (
      <span
        className="text-bad text-xs font-semibold"
        style={{ cursor: 'help' }}
        title={item.error || 'Failed'}
      >
        ERR
      </span>
    );
  } else if (isConflict) {
    statusCell = (
      <span title="Name conflict - multiple files would have the same name">
        <WarningIcon />
      </span>
    );
  } else if (nameChanged) {
    statusCell = <span className="bg-foreground inline-block h-2 w-2" title="Will be renamed" />;
  } else {
    statusCell = (
      <span title="No change">
        <CheckIcon />
      </span>
    );
  }

  return (
    <tr
      style={{
        borderBottom: index < totalCount - 1 ? '1px solid var(--color-border)' : 'none',
        backgroundColor: rowBg,
        transition: 'background-color 0.15s',
      }}
      onMouseEnter={(e) => {
        if (!(isResult && item.success === false) && !isConflict) {
          (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--color-hover)';
        }
      }}
      onMouseLeave={(e) => {
        if (isResult && item.success === false) {
          (e.currentTarget as HTMLElement).style.backgroundColor =
            'color-mix(in srgb, var(--color-bad) 8%, transparent)';
        } else if (isConflict) {
          (e.currentTarget as HTMLElement).style.backgroundColor =
            'color-mix(in srgb, var(--color-warn) 6%, transparent)';
        } else {
          (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent';
        }
      }}
    >
      {/* Current Name */}
      <td
        className="text-foreground max-w-0 overflow-hidden px-2.5 py-1.5 font-mono text-sm text-ellipsis whitespace-nowrap"
        title={item.original_name}
      >
        {diff ? <DiffText spans={diff.oldSpans} /> : item.original_name}
      </td>

      {/* Arrow */}
      <td
        className="px-1 py-1.5 text-center text-base"
        style={{ color: nameChanged ? 'var(--color-foreground)' : 'var(--color-muted-foreground)' }}
      >
        {nameChanged ? '\u2192' : '='}
      </td>

      {/* New Name */}
      <td
        className="max-w-0 overflow-hidden px-2.5 py-1.5 font-mono text-sm text-ellipsis whitespace-nowrap"
        style={{ color: nameChanged ? 'var(--color-foreground)' : 'var(--color-muted-foreground)' }}
        title={item.new_name}
      >
        {diff ? (
          <DiffText spans={diff.newSpans} />
        ) : (
          <span className="italic">{item.original_name}</span>
        )}
      </td>

      {/* Status */}
      <td className="px-2.5 py-1.5 text-center">{statusCell}</td>
    </tr>
  );
};

export default RenamePreviewList;
