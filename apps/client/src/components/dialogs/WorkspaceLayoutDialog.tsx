/**
 * WorkspaceLayoutDialog -- save / load / manage workspace layouts.
 *
 * Built on @chris/ui's Dialog; colours and sizes come from token classes.
 */

import { useState, useEffect, useRef } from 'react';
import { PanelsTopLeft } from 'lucide-react';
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
  Input,
  Kbd,
} from '@chris/ui';
import {
  getLayouts,
  saveLayout,
  deleteLayout,
  renameLayout,
  countTabs,
  getDefaultLayout,
  type WorkspaceLayout,
  type WorkspaceLayoutUiState,
} from '@/lib/workspace-layouts';
import type { SplitLayoutState } from '@/types/split-view';

// ── Props ────────────────────────────────────────────────────────────────────

interface WorkspaceLayoutDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /** Current split layout state to save */
  currentLayout: SplitLayoutState;
  /** Current UI state to save alongside the layout */
  currentUiState: WorkspaceLayoutUiState;
  /** Called when the user wants to apply a layout */
  onApplyLayout: (layout: SplitLayoutState, uiState: WorkspaceLayoutUiState) => void;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const formatDate = (ts: number): string => {
  const d = new Date(ts);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
};

const countPanes = (layout: SplitLayoutState): number => {
  return Object.keys(layout.groups).length;
};

// ── Component ────────────────────────────────────────────────────────────────

const WorkspaceLayoutDialog = ({
  isOpen,
  onClose,
  currentLayout,
  currentUiState,
  onApplyLayout,
}: WorkspaceLayoutDialogProps) => {
  const [layouts, setLayouts] = useState<WorkspaceLayout[]>([]);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [saveInput, setSaveInput] = useState('');
  const saveInputRef = useRef<HTMLInputElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  // Refresh list when dialog opens
  useEffect(() => {
    if (isOpen) {
      setLayouts(getLayouts());
      setRenamingId(null);
      setSavingName(false);
      setSaveInput('');
    }
  }, [isOpen]);

  // Focus save input when entering save mode
  useEffect(() => {
    if (savingName) {
      const t = setTimeout(() => saveInputRef.current?.focus(), 50);
      return () => clearTimeout(t);
    }
  }, [savingName]);

  // Focus rename input
  useEffect(() => {
    if (renamingId) {
      const t = setTimeout(() => renameInputRef.current?.focus(), 50);
      return () => clearTimeout(t);
    }
  }, [renamingId]);

  // ── Actions ────────────────────────────────────────────────────────────────

  const handleSave = () => {
    const name = saveInput.trim();
    if (!name) return;
    saveLayout(name, currentLayout, currentUiState);
    setLayouts(getLayouts());
    setSavingName(false);
    setSaveInput('');
  };

  const handleDelete = (id: string) => {
    deleteLayout(id);
    setLayouts(getLayouts());
  };

  const handleRenameSubmit = () => {
    if (renamingId && renameValue.trim()) {
      renameLayout(renamingId, renameValue.trim());
      setLayouts(getLayouts());
    }
    setRenamingId(null);
  };

  const handleLoad = (wl: WorkspaceLayout) => {
    onApplyLayout(wl.layout, wl.uiState);
    onClose();
  };

  const handleResetDefault = () => {
    const defaultLayout = getDefaultLayout();
    const defaultUi: WorkspaceLayoutUiState = {
      viewMode: 'medium',
      theme: currentUiState.theme,
      leftSidebarCollapsed: false,
      rightSidebarCollapsed: false,
    };
    onApplyLayout(defaultLayout, defaultUi);
    onClose();
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        aria-label="Workspace Layouts"
        className="max-h-[75dvh] max-w-xl"
        onEscapeKeyDown={(e) => {
          // Escape backs out of a rename or the save form before it closes the dialog.
          if (renamingId) {
            e.preventDefault();
            setRenamingId(null);
          } else if (savingName) {
            e.preventDefault();
            setSavingName(false);
          }
        }}
        onInteractOutside={(e) => {
          // Don't drop a layout name that's being typed.
          if (savingName) e.preventDefault();
        }}
      >
        <DialogHeader>
          <div className="flex items-center gap-2">
            {/* "panels-top-left" is not in @chris/ui's icon set. */}
            <PanelsTopLeft className="size-icon" aria-hidden />
            <DialogTitle className="text-base">Workspace Layouts</DialogTitle>
            <Badge>{layouts.length} / 10</Badge>
          </div>
          <DialogDescription className="sr-only">
            Save, load, rename and delete workspace layouts.
          </DialogDescription>
        </DialogHeader>

        {/* Toolbar */}
        <div className="flex shrink-0 items-center gap-2">
          {savingName ? (
            <form
              className="flex flex-1 gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                handleSave();
              }}
            >
              <Input
                ref={saveInputRef}
                type="text"
                value={saveInput}
                onChange={(e) => setSaveInput(e.target.value)}
                placeholder="Layout name..."
                className="flex-1"
                maxLength={50}
              />
              <Button type="submit" variant="primary" disabled={!saveInput.trim()}>
                Save
              </Button>
              <Button type="button" variant="ghost" onClick={() => setSavingName(false)}>
                Cancel
              </Button>
            </form>
          ) : (
            <>
              <Button
                variant="primary"
                icon="save"
                onClick={() => {
                  setSavingName(true);
                  setSaveInput('');
                }}
                disabled={layouts.length >= 10}
                title={layouts.length >= 10 ? 'Maximum 10 layouts reached' : undefined}
              >
                Save Current
              </Button>
              <Button variant="ghost" icon="rotate-ccw" onClick={handleResetDefault}>
                Default Layout
              </Button>
            </>
          )}
        </div>

        <DialogBody>
          {layouts.length === 0 ? (
            <div className="text-muted-foreground py-10 text-center text-sm">
              No saved layouts yet.
              <br />
              Click "Save Current" to save your current workspace arrangement.
            </div>
          ) : (
            layouts.map((wl) => {
              const isRenaming = renamingId === wl.id;
              const tabCount = countTabs(wl.layout);
              const paneCount = countPanes(wl.layout);

              return (
                <div
                  key={wl.id}
                  className="group hover:bg-hover mb-1 flex items-center gap-3 px-3 py-2.5 transition-colors"
                >
                  {/* Info */}
                  <div className="min-w-0 flex-1 overflow-hidden">
                    {isRenaming ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleRenameSubmit();
                        }}
                      >
                        <Input
                          ref={renameInputRef}
                          type="text"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onBlur={handleRenameSubmit}
                          maxLength={50}
                        />
                      </form>
                    ) : (
                      <>
                        <div className="text-foreground truncate text-sm font-medium">
                          {wl.name}
                        </div>
                        <div className="text-muted-foreground mt-0.5 text-xs">
                          {paneCount} pane{paneCount !== 1 ? 's' : ''} &middot; {tabCount} tab
                          {tabCount !== 1 ? 's' : ''} &middot; {formatDate(wl.created)}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Action buttons (visible on hover or keyboard focus) */}
                  {!isRenaming && (
                    <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                      <Button
                        variant="ghost"
                        size="icon"
                        icon="play"
                        title="Load layout"
                        aria-label={`Load ${wl.name}`}
                        onClick={() => handleLoad(wl)}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        icon="pencil"
                        title="Rename"
                        aria-label={`Rename ${wl.name}`}
                        onClick={() => {
                          setRenamingId(wl.id);
                          setRenameValue(wl.name);
                        }}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        icon="trash-2"
                        title="Delete"
                        aria-label={`Delete ${wl.name}`}
                        className="hover:text-bad"
                        onClick={() => handleDelete(wl.id)}
                      />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </DialogBody>

        <DialogFooter className="text-muted-foreground items-center justify-between text-xs">
          <span className="flex items-center gap-1">
            Press <Kbd>Esc</Kbd> to close
          </span>
          <span>Ctrl+Shift+L to toggle</span>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default WorkspaceLayoutDialog;
