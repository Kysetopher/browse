/**
 * MoveTreePreviewDialog — shows a split-panel preview of the resulting
 * directory structure before executing a move or copy operation.
 *
 * Left panel:  source tree (files being moved/copied, with current locations)
 * Right panel: destination tree (result after merge, with conflict markers)
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { FolderInput, FolderOpen } from 'lucide-react';
import {
  Badge,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Icon,
  SelectField,
  Spinner,
} from '@chris/ui';
import { TauriAPI, type FileEntry } from '@/lib/tauri-api';
import { formatFileSize } from '@/lib/utils';
import { detectSep } from '@/lib/constants';
import {
  computeMoveTree,
  unresolvedConflictCount,
  type TreeNode,
  type ConflictResolutionType,
  type MoveTreeResult,
} from '@/lib/move-tree-preview';

// ── Types ────────────────────────────────────────────────────────────────────

export interface MoveTreePreviewData {
  sourceFiles: FileEntry[];
  destPath: string;
  operation: 'move' | 'copy';
}

export interface MoveTreePreviewDialogProps {
  isOpen: boolean;
  data: MoveTreePreviewData | null;
  onConfirm: (resolutions: Map<string, ConflictResolutionType>) => void;
  onCancel: () => void;
}

// ── Status classes ───────────────────────────────────────────────────────────

const STATUS_TEXT: Record<TreeNode['status'], string> = {
  incoming: 'text-muted-foreground',
  conflict: 'text-bad',
  existing: 'text-foreground',
};

const STATUS_BG: Record<TreeNode['status'], string> = {
  incoming: 'bg-good/10',
  conflict: 'bg-bad/10',
  existing: '',
};

const RESOLUTION_OPTIONS = [
  { value: '', label: 'Resolve...' },
  { value: 'skip', label: 'Skip' },
  { value: 'overwrite', label: 'Overwrite' },
  { value: 'rename', label: 'Rename' },
];

const ROW = 'flex min-h-7 items-center gap-1 px-2 py-0.5 text-sm';

// ── SourceTreeNode (memoized) ────────────────────────────────────────────────

interface SourceNodeProps {
  file: FileEntry;
}

const SourceTreeNode = React.memo(({ file }: SourceNodeProps) => {
  const parentPath = useMemo(() => {
    const sep = detectSep(file.path);
    const parts = file.path.split(sep);
    parts.pop();
    return parts.join(sep);
  }, [file.path]);

  return (
    <div className={ROW}>
      {file.is_dir ? (
        <Icon name="folder" className="text-foreground" />
      ) : (
        <Icon name="file" className="text-muted-foreground" />
      )}
      <div className="text-foreground min-w-0 flex-1 truncate" title={file.name}>
        {file.name}
      </div>
      <span className="text-muted-foreground ml-auto shrink-0 text-xs whitespace-nowrap">
        {file.is_dir ? '--' : formatFileSize(file.size)}
      </span>
      <div className="text-muted-foreground ml-1 max-w-36 truncate text-xs" title={parentPath}>
        {parentPath}
      </div>
    </div>
  );
});
SourceTreeNode.displayName = 'SourceTreeNode';

// ── DestTreeNode (memoized) ──────────────────────────────────────────────────

interface DestNodeProps {
  node: TreeNode;
  depth: number;
  expanded: Set<string>;
  onToggle: (id: string) => void;
  onResolutionChange: (path: string, resolution: ConflictResolutionType) => void;
}

const DestTreeNode = React.memo(
  ({ node, depth, expanded, onToggle, onResolutionChange }: DestNodeProps) => {
    const isExpanded = expanded.has(node.path);
    const statusText = STATUS_TEXT[node.status] ?? STATUS_TEXT.existing;

    return (
      <>
        <div className={`${ROW} hover:bg-hover ${STATUS_BG[node.status] ?? ''}`}>
          {/* Indent guides */}
          {Array.from({ length: depth }, (_, i) => (
            <div key={i} className="bg-border mx-2 h-7 w-px shrink-0" />
          ))}

          {/* Chevron */}
          {node.isDir && node.children.length > 0 ? (
            <button
              type="button"
              className="text-muted-foreground flex shrink-0 items-center justify-center"
              onClick={() => onToggle(node.path)}
              aria-label={isExpanded ? 'Collapse' : 'Expand'}
            >
              <Icon name={isExpanded ? 'chevron-down' : 'chevron-right'} size="sm" />
            </button>
          ) : (
            <div className="size-icon-sm shrink-0" />
          )}

          {/* Icon */}
          {/* eslint-disable-next-line no-nested-ternary */}
          {node.isDir ? (
            isExpanded ? (
              // "folder-open" is not in @chris/ui's icon set; size-icon keeps it at the token size.
              <FolderOpen className="text-foreground size-icon shrink-0" aria-hidden />
            ) : (
              <Icon name="folder" className="text-foreground" />
            )
          ) : (
            <Icon name="file" className={statusText} />
          )}

          {/* Name */}
          <div className={`min-w-0 flex-1 truncate ${statusText}`} title={node.name}>
            {node.name}
          </div>

          {/* Right slot */}
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            {node.status === 'incoming' && <Badge tone="good">NEW</Badge>}
            {node.status === 'conflict' && (
              <>
                <Badge tone="bad" icon="triangle-alert">
                  CONFLICT
                </Badge>
                <SelectField
                  className="h-5 w-28 text-xs"
                  aria-label={`Resolve conflict for ${node.name}`}
                  value={node.conflictResolution ?? ''}
                  onValueChange={(v) => onResolutionChange(node.path, v as ConflictResolutionType)}
                  options={RESOLUTION_OPTIONS}
                />
              </>
            )}

            {/* Size */}
            <span className="text-muted-foreground text-xs whitespace-nowrap">
              {node.isDir ? '' : formatFileSize(node.size)}
            </span>
          </div>
        </div>

        {/* Children */}
        {node.isDir &&
          isExpanded &&
          node.children.map((child) => (
            <DestTreeNode
              key={child.path}
              node={child}
              depth={depth + 1}
              expanded={expanded}
              onToggle={onToggle}
              onResolutionChange={onResolutionChange}
            />
          ))}
      </>
    );
  },
);
DestTreeNode.displayName = 'DestTreeNode';

// ── Main Dialog Component ────────────────────────────────────────────────────

const MoveTreePreviewDialog = ({
  isOpen,
  data,
  onConfirm,
  onCancel,
}: MoveTreePreviewDialogProps) => {
  const [loading, setLoading] = useState(false);
  const [treeResult, setTreeResult] = useState<MoveTreeResult | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  // Compute the tree when data changes
  useEffect(() => {
    if (!isOpen || !data) {
      setTreeResult(null);
      return;
    }

    let cancelled = false;
    setLoading(true);

    (async () => {
      try {
        // Read existing destination directory contents
        const destFiles = await TauriAPI.readDirectory(data.destPath);
        if (cancelled) return;

        const result = computeMoveTree(data.sourceFiles, data.destPath, destFiles);
        setTreeResult(result);

        // Auto-expand all directories in the destination tree
        const allDirs = new Set<string>();
        for (const node of result.tree) {
          if (node.isDir) allDirs.add(node.path);
        }
        setExpanded(allDirs);
      } catch (err) {
        console.error('Failed to compute move tree preview:', err);
        // Still show dialog even if dest read fails (empty dest)
        if (!cancelled) {
          const result = computeMoveTree(data.sourceFiles, data.destPath, []);
          setTreeResult(result);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, data]);

  const toggleExpand = useCallback((id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleResolutionChange = useCallback((path: string, resolution: ConflictResolutionType) => {
    setTreeResult((prev) => {
      if (!prev) return prev;
      // Mutate the conflict node in place and return a shallow copy to trigger re-render
      for (const node of prev.tree) {
        if (node.path === path && node.status === 'conflict') {
          node.conflictResolution = resolution;
        }
      }
      for (const node of prev.conflicts) {
        if (node.path === path) {
          node.conflictResolution = resolution;
        }
      }
      return { ...prev };
    });
  }, []);

  const handleConfirm = useCallback(() => {
    if (!treeResult) return;
    const resolutions = new Map<string, ConflictResolutionType>();
    for (const conflict of treeResult.conflicts) {
      if (conflict.conflictResolution) {
        resolutions.set(conflict.sourcePath ?? conflict.path, conflict.conflictResolution);
      }
    }
    onConfirm(resolutions);
  }, [treeResult, onConfirm]);

  // Derived values
  const conflictsCount = treeResult ? treeResult.conflicts.length : 0;
  const unresolvedCount = treeResult ? unresolvedConflictCount(treeResult.conflicts) : 0;
  const canConfirm = treeResult && unresolvedCount === 0 && !loading;

  if (!data) return null;

  const isCopy = data.operation === 'copy';
  const verb = isCopy ? 'Copy' : 'Move';
  const destName = data.destPath.split(/[/\\]/).filter(Boolean).pop() || data.destPath;
  // "folder-input" is not in @chris/ui's icon set; size-icon keeps it at the token size.
  const opIcon = isCopy ? (
    <Icon name="copy" />
  ) : (
    <FolderInput className="size-icon shrink-0" aria-hidden />
  );

  return (
    // Escape / Close cancel; an outside click does nothing (it would throw away chosen conflict resolutions).
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <DialogContent
        className="max-h-[85dvh] max-w-4xl overflow-hidden"
        onInteractOutside={(e) => e.preventDefault()}
      >
        {/* ── Header ─────────────────────────────────────────────────────── */}
        <DialogHeader className="flex-row items-center gap-3">
          <span className={isCopy ? 'text-foreground' : 'text-muted-foreground'}>{opIcon}</span>
          <div className="flex flex-col gap-1">
            <DialogTitle className="text-base">
              {verb} {data.sourceFiles.length} file{data.sourceFiles.length > 1 ? 's' : ''} to{' '}
              {destName}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Preview the resulting directory structure before {verb.toLowerCase()}ing
            </DialogDescription>
          </div>
        </DialogHeader>

        {/* ── Body ───────────────────────────────────────────────────────── */}
        <div className="border-border flex min-h-0 flex-1 border">
          {/* Left panel: Source tree */}
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="border-border text-muted-foreground shrink-0 border-b px-4 py-2 text-xs font-semibold tracking-wide uppercase">
              Source ({data.sourceFiles.length} items)
            </div>
            <DialogBody className="py-2">
              {data.sourceFiles.map((file) => (
                <SourceTreeNode key={file.path} file={file} />
              ))}
            </DialogBody>
          </div>

          {/* Divider */}
          <div className="bg-border w-px shrink-0" />

          {/* Right panel: Destination tree */}
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="border-border text-muted-foreground shrink-0 border-b px-4 py-2 text-xs font-semibold tracking-wide uppercase">
              Destination: {destName}
            </div>
            <DialogBody className="py-2">
              {/* eslint-disable-next-line no-nested-ternary */}
              {loading ? (
                <div className="text-muted-foreground flex items-center justify-center gap-2 py-12 text-sm">
                  <Spinner />
                  Loading destination contents...
                </div>
              ) : treeResult ? (
                treeResult.tree.map((node) => (
                  <DestTreeNode
                    key={node.path}
                    node={node}
                    depth={0}
                    expanded={expanded}
                    onToggle={toggleExpand}
                    onResolutionChange={handleResolutionChange}
                  />
                ))
              ) : (
                <div className="text-muted-foreground flex items-center justify-center py-12 text-sm">
                  No data available
                </div>
              )}
            </DialogBody>
          </div>
        </div>

        {/* ── Footer ─────────────────────────────────────────────────────── */}
        <DialogFooter className="items-center justify-between">
          <div className="text-muted-foreground flex items-center gap-4 text-xs">
            {treeResult && (
              <>
                <span>
                  {verb}ing {formatFileSize(treeResult.totalIncomingSize)} into{' '}
                  {formatFileSize(treeResult.totalExistingSize)} folder
                </span>
                {conflictsCount > 0 && (
                  <span
                    className={`flex items-center gap-1 ${unresolvedCount > 0 ? 'text-bad' : 'text-muted-foreground'}`}
                  >
                    <Icon name="triangle-alert" size="sm" />
                    {unresolvedCount > 0
                      ? `${unresolvedCount} unresolved conflict${unresolvedCount > 1 ? 's' : ''}`
                      : `${conflictsCount} conflict${conflictsCount > 1 ? 's' : ''} resolved`}
                  </span>
                )}
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={onCancel}>Cancel</Button>
            <Button variant="primary" onClick={handleConfirm} disabled={!canConfirm}>
              {opIcon}
              {verb}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default MoveTreePreviewDialog;
