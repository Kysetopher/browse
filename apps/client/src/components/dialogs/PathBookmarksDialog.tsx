import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Bookmark, Pin } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Icon,
  Input,
  Kbd,
  PointMenu,
  cn,
} from '@chris/ui';
import {
  getPathBookmarks,
  setPathBookmark,
  removePathBookmark,
  getFolderName,
  type PathBookmark,
} from '@/lib/path-bookmarks';

// ── Component ─────────────────────────────────────────────────────────────────

interface PathBookmarksDialogProps {
  isOpen: boolean;
  onClose: () => void;
  currentPath: string;
  onNavigate: (path: string) => void;
}

const PathBookmarksDialog = React.memo(
  ({ isOpen, onClose, currentPath, onNavigate }: PathBookmarksDialogProps) => {
    const [bookmarks, setBookmarks] = useState<PathBookmark[]>([]);
    const [contextMenu, setContextMenu] = useState<{ x: number; y: number; slot: number } | null>(
      null,
    );
    const [editingSlot, setEditingSlot] = useState<number | null>(null);
    const [editLabel, setEditLabel] = useState('');
    const editInputRef = useRef<HTMLInputElement>(null);

    // Load bookmarks when dialog opens and listen for changes
    useEffect(() => {
      if (!isOpen) return;
      setBookmarks(getPathBookmarks());
      setContextMenu(null);
      setEditingSlot(null);

      const handler = () => setBookmarks(getPathBookmarks());
      window.addEventListener('path-bookmarks-changed', handler);
      return () => window.removeEventListener('path-bookmarks-changed', handler);
    }, [isOpen]);

    // Focus edit input when editing
    useEffect(() => {
      if (editingSlot !== null) {
        const timer = setTimeout(() => editInputRef.current?.focus(), 50);
        return () => clearTimeout(timer);
      }
    }, [editingSlot]);

    const handleSlotClick = useCallback(
      (slot: number) => {
        const bm = bookmarks.find((b) => b.slot === slot);
        if (bm) {
          onNavigate(bm.path);
          onClose();
        } else {
          // Assign current path to this slot
          if (currentPath && !currentPath.startsWith('browse://')) {
            setPathBookmark(slot, currentPath);
          }
        }
      },
      [bookmarks, currentPath, onNavigate, onClose],
    );

    const handleSlotRightClick = useCallback((e: React.MouseEvent, slot: number) => {
      e.preventDefault();
      e.stopPropagation();
      setContextMenu({ x: e.clientX, y: e.clientY, slot });
    }, []);

    const handleAssignCurrent = useCallback(
      (slot: number) => {
        if (currentPath && !currentPath.startsWith('browse://')) {
          setPathBookmark(slot, currentPath);
        }
        setContextMenu(null);
      },
      [currentPath],
    );

    const handleEditLabel = useCallback(
      (slot: number) => {
        const bm = bookmarks.find((b) => b.slot === slot);
        setEditLabel(bm?.label || getFolderName(bm?.path || ''));
        setEditingSlot(slot);
        setContextMenu(null);
      },
      [bookmarks],
    );

    const handleSaveLabel = useCallback(() => {
      if (editingSlot === null) return;
      const bm = bookmarks.find((b) => b.slot === editingSlot);
      if (bm) {
        setPathBookmark(editingSlot, bm.path, editLabel.trim() || undefined, bm.icon);
      }
      setEditingSlot(null);
    }, [editingSlot, editLabel, bookmarks]);

    const handleClearSlot = useCallback((slot: number) => {
      removePathBookmark(slot);
      setContextMenu(null);
    }, []);

    const bookmarkMap = new Map(bookmarks.map((b) => [b.slot, b]));

    return (
      <Dialog
        open={isOpen}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <DialogContent
          aria-label="Path Bookmarks"
          className="max-h-[80dvh] max-w-xl"
          onEscapeKeyDown={(e) => {
            // Escape while renaming a slot cancels the rename, not the dialog.
            if (editingSlot !== null) {
              e.preventDefault();
              setEditingSlot(null);
            }
          }}
        >
          <DialogHeader>
            <div className="flex items-center gap-2">
              {/* "bookmark" is not in @chris/ui's icon set. */}
              <Bookmark className="size-icon text-muted-foreground" aria-hidden />
              <DialogTitle className="text-base">Path Bookmarks</DialogTitle>
            </div>
            <DialogDescription className="sr-only">
              Nine folder slots: click to open, right-click to assign, rename or clear.
            </DialogDescription>
          </DialogHeader>

          {/* 3x3 grid of slots */}
          <div className="grid grid-cols-3 gap-2">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((slot) => {
              const bm = bookmarkMap.get(slot);
              const isCurrentPath = bm ? bm.path === currentPath : false;
              const displayLabel = bm?.label || (bm ? getFolderName(bm.path) : null);

              return (
                <div
                  key={slot}
                  className={cn(
                    'bg-surface-dim hover:border-foreground hover:bg-hover active:bg-pressed relative flex min-h-[90px] cursor-pointer flex-col items-center justify-center gap-1.5 border px-2.5 py-3.5 text-center transition-colors active:transition-none',
                    isCurrentPath ? 'border-foreground' : 'border-border',
                  )}
                  onClick={() => handleSlotClick(slot)}
                  onContextMenu={(e) => handleSlotRightClick(e, slot)}
                  title={
                    bm ? `Ctrl+${slot}: ${bm.path}` : `Slot ${slot} — click to assign current path`
                  }
                >
                  {/* Number badge */}
                  <span
                    className={cn(
                      'absolute top-1.5 left-2 flex size-5 items-center justify-center border font-mono text-xs font-semibold',
                      bm
                        ? 'border-foreground bg-foreground text-primary-foreground'
                        : 'border-border bg-hover text-muted-foreground',
                    )}
                  >
                    {slot}
                  </span>

                  {/* Current path indicator */}
                  {isCurrentPath && (
                    <span className="bg-muted-foreground absolute top-1.5 right-2 size-1.5" />
                  )}

                  {bm ? (
                    <>
                      {/* Icon or folder icon */}
                      <span className="text-xl leading-none">
                        {bm.icon || <Icon name="folder" className="text-foreground" />}
                      </span>

                      {/* Label / path */}
                      {editingSlot === slot ? (
                        <Input
                          ref={editInputRef}
                          type="text"
                          value={editLabel}
                          onChange={(e) => setEditLabel(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveLabel();
                            e.stopPropagation();
                          }}
                          onBlur={handleSaveLabel}
                          onClick={(e) => e.stopPropagation()}
                          className="w-full"
                          placeholder="Label..."
                        />
                      ) : (
                        <>
                          <span className="text-foreground max-w-full truncate text-xs font-medium">
                            {displayLabel}
                          </span>
                          <span className="text-muted-foreground max-w-full truncate text-xs">
                            {bm.path}
                          </span>
                        </>
                      )}
                    </>
                  ) : (
                    <span className="text-muted-foreground text-xs">Empty</span>
                  )}
                </div>
              );
            })}
          </div>

          <DialogFooter className="text-muted-foreground items-center justify-between text-xs">
            <span className="flex flex-wrap items-center gap-1">
              <Kbd>Ctrl</Kbd>+<Kbd>1-9</Kbd>
              <span>navigate</span>
              <span className="text-muted-foreground mx-1">|</span>
              <Kbd>Ctrl</Kbd>+<Kbd>Shift</Kbd>+<Kbd>1-9</Kbd>
              <span>assign</span>
            </span>
            <span className="flex items-center gap-1">
              Press <Kbd>Esc</Kbd> to close
            </span>
          </DialogFooter>

          {contextMenu && (
            <PointMenu
              at={{ x: contextMenu.x, y: contextMenu.y }}
              onClose={() => setContextMenu(null)}
              items={[
                {
                  id: 'assign',
                  label: 'Assign Current Path',
                  // "pin" is not in @chris/ui's icon set.
                  icon: <Pin className="size-icon" aria-hidden />,
                  onSelect: () => handleAssignCurrent(contextMenu.slot),
                },
                {
                  id: 'edit',
                  label: 'Edit Label',
                  icon: 'pencil',
                  visible: bookmarkMap.has(contextMenu.slot),
                  onSelect: () => handleEditLabel(contextMenu.slot),
                },
                {
                  id: 'clear',
                  label: 'Clear',
                  icon: 'trash-2',
                  danger: true,
                  visible: bookmarkMap.has(contextMenu.slot),
                  onSelect: () => handleClearSlot(contextMenu.slot),
                },
              ]}
            />
          )}
        </DialogContent>
      </Dialog>
    );
  },
);
PathBookmarksDialog.displayName = 'PathBookmarksDialog';

export default PathBookmarksDialog;
