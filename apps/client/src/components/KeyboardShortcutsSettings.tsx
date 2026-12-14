import { Icon, type IconName, SearchField, Spinner } from '@chris/ui';
import { useState, useEffect, useCallback } from 'react';
import { TauriAPI, ShortcutBinding } from '@/lib/tauri-api';
import {
  getKeyString,
  formatKeyComboForDisplay,
  getCategoryForAction,
  getLabelForAction,
} from '@/lib/shortcut-utils';

interface CategoryDef {
  label: string;
  icon: IconName;
}

const CATEGORIES: Record<string, CategoryDef> = {
  'file-operations': { label: 'File Operations', icon: 'file-text' },
  navigation: { label: 'Navigation', icon: 'navigation' },
  selection: { label: 'Selection', icon: 'check-square' },
  search: { label: 'Search & Filter', icon: 'search' },
  view: { label: 'View & Layout', icon: 'layout-grid' },
  application: { label: 'Application', icon: 'settings-2' },
  terminal: { label: 'Terminal', icon: 'terminal' },
  extensions: { label: 'Extensions', icon: 'puzzle' },
};

const KeyboardShortcutsSettings = () => {
  const [shortcuts, setShortcuts] = useState<ShortcutBinding[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [capturedCombo, setCapturedCombo] = useState<string | null>(null);
  const [conflict, setConflict] = useState<ShortcutBinding | null>(null);
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const loadShortcuts = useCallback(async () => {
    try {
      const data = await TauriAPI.getShortcuts();
      setShortcuts(data);
    } catch (err) {
      console.error('Failed to load shortcuts:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadShortcuts();
  }, [loadShortcuts]);

  // Key capture handler
  useEffect(() => {
    if (!editingId) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const combo = getKeyString(e);
      // Ignore bare modifier presses
      if (!combo || combo === 'ctrl' || combo === 'alt' || combo === 'shift' || combo === 'meta') {
        return;
      }

      // Escape cancels editing
      if (e.key === 'Escape') {
        setEditingId(null);
        setCapturedCombo(null);
        setConflict(null);
        return;
      }

      setCapturedCombo(combo);

      // Check for conflicts
      const existing = shortcuts.find(
        (s) =>
          s.id !== editingId &&
          (typeof s.key_combination === 'string' ? s.key_combination : '') === combo &&
          s.enabled,
      );
      setConflict(existing || null);
    };

    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [editingId, shortcuts]);

  const handleConfirmEdit = async () => {
    if (!editingId || !capturedCombo) return;

    const binding = shortcuts.find((s) => s.id === editingId);
    if (!binding) return;

    const updated: ShortcutBinding = {
      ...binding,
      key_combination: capturedCombo,
      keys: capturedCombo.split('+'),
    };

    try {
      await TauriAPI.updateShortcut(updated);
      await loadShortcuts();
      window.dispatchEvent(new CustomEvent('shortcuts-changed'));
    } catch (err) {
      console.error('Failed to update shortcut:', err);
    }

    setEditingId(null);
    setCapturedCombo(null);
    setConflict(null);
  };

  const handleResetSingle = async (id: string) => {
    try {
      await TauriAPI.resetSingleShortcut(id);
      await loadShortcuts();
      window.dispatchEvent(new CustomEvent('shortcuts-changed'));
    } catch (err) {
      console.error('Failed to reset shortcut:', err);
    }
  };

  const handleResetAll = async () => {
    try {
      await TauriAPI.resetShortcuts();
      await loadShortcuts();
      window.dispatchEvent(new CustomEvent('shortcuts-changed'));
    } catch (err) {
      console.error('Failed to reset shortcuts:', err);
    }
  };

  const toggleCategory = (cat: string) => {
    setCollapsedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  // Group shortcuts by category
  const getKeyComboString = (s: ShortcutBinding): string =>
    typeof s.key_combination === 'string' ? s.key_combination : '';

  const query = searchQuery.toLowerCase();
  const filtered = shortcuts.filter((s) => {
    if (!query) return true;
    const desc = (s.description || '').toLowerCase();
    const id = s.id.toLowerCase();
    const combo = getKeyComboString(s).toLowerCase();
    const label = getLabelForAction(s.action).toLowerCase();
    return (
      desc.includes(query) || id.includes(query) || combo.includes(query) || label.includes(query)
    );
  });

  const grouped = new Map<string, ShortcutBinding[]>();
  for (const s of filtered) {
    const cat = s.id.includes('.') ? 'extensions' : getCategoryForAction(s.action);
    if (!grouped.has(cat)) grouped.set(cat, []);
    grouped.get(cat)!.push(s);
  }

  // Sort categories in defined order
  const categoryOrder = Object.keys(CATEGORIES);
  const sortedCategories = [...grouped.keys()].sort(
    (a, b) =>
      (categoryOrder.indexOf(a) === -1 ? 99 : categoryOrder.indexOf(a)) -
      (categoryOrder.indexOf(b) === -1 ? 99 : categoryOrder.indexOf(b)),
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Search */}
      <SearchField
        value={searchQuery}
        onChange={setSearchQuery}
        placeholder="Search shortcuts..."
      />

      {/* Shortcut count */}
      <div className="text-muted-foreground px-1 text-xs">
        {filtered.length} shortcut{filtered.length !== 1 ? 's' : ''}
        {searchQuery ? ` matching "${searchQuery}"` : ''}
      </div>

      {/* Category groups */}
      <div className="space-y-2">
        {sortedCategories.map((cat) => {
          const def: { label: string; icon: IconName } = CATEGORIES[cat] || {
            label: cat,
            icon: 'keyboard',
          };
          const items = grouped.get(cat)!;
          const isCollapsed = collapsedCategories.has(cat);

          return (
            <div key={cat} className="border-border/50 overflow-hidden rounded-lg border">
              {/* Category header */}
              <button
                onClick={() => toggleCategory(cat)}
                className="bg-surface-dim/50 hover:bg-surface-dim active:bg-pressed flex w-full items-center gap-2 px-4 py-2.5 text-left transition-colors active:transition-none"
              >
                {isCollapsed ? (
                  <Icon name="chevron-right" size="sm" />
                ) : (
                  <Icon name="chevron-down" size="sm" />
                )}
                <Icon name={def.icon} className="text-muted-foreground" />
                <span className="text-foreground text-sm font-medium">{def.label}</span>
                <span className="text-muted-foreground ml-auto text-xs">{items.length}</span>
              </button>

              {/* Shortcut rows */}
              {!isCollapsed && (
                <div className="divide-border/30 divide-y">
                  {items.map((shortcut) => {
                    const combo = getKeyComboString(shortcut);
                    const isEditing = editingId === shortcut.id;
                    const isExtension = shortcut.id.includes('.');
                    const extensionName = isExtension ? shortcut.id.split('.')[0] : null;

                    return (
                      <div
                        key={shortcut.id}
                        className={`flex items-center gap-3 px-4 py-2.5 transition-colors ${
                          isEditing
                            ? 'bg-foreground/5'
                            : 'hover:bg-hover/30 active:bg-pressed active:transition-none'
                        }`}
                      >
                        {/* Label + description */}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-foreground truncate text-sm">
                              {shortcut.description || getLabelForAction(shortcut.action)}
                            </span>
                            {isExtension && (
                              <span className="bg-muted-foreground/15 text-muted-foreground inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium">
                                <Icon name="puzzle" size="sm" />
                                {extensionName}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Key badge */}
                        <button
                          onClick={() => {
                            if (isEditing) {
                              setEditingId(null);
                              setCapturedCombo(null);
                              setConflict(null);
                            } else {
                              setEditingId(shortcut.id);
                              setCapturedCombo(null);
                              setConflict(null);
                            }
                          }}
                          title={isEditing ? 'Cancel editing' : 'Click to edit shortcut'}
                          className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 font-mono text-xs transition-all ${
                            isEditing
                              ? 'border-foreground bg-foreground/10 text-foreground animate-pulse'
                              : 'border-border bg-surface text-muted-foreground hover:border-muted-foreground hover:text-foreground active:opacity-70 active:transition-none'
                          }`}
                        >
                          {(() => {
                            if (isEditing) {
                              return capturedCombo
                                ? formatKeyComboForDisplay(capturedCombo)
                                : 'Press keys...';
                            }
                            return formatKeyComboForDisplay(combo) || 'Unbound';
                          })()}
                        </button>

                        {/* Confirm / Reset */}
                        {isEditing && capturedCombo ? (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={handleConfirmEdit}
                              className="bg-foreground hover:bg-foreground/80 text-primary-foreground shrink-0 rounded px-2 py-1 text-xs font-medium transition-colors active:opacity-80 active:transition-none"
                            >
                              Save
                            </button>
                            <button
                              onClick={() => {
                                setEditingId(null);
                                setCapturedCombo(null);
                                setConflict(null);
                              }}
                              className="text-muted-foreground hover:text-foreground hover:bg-hover active:bg-pressed shrink-0 rounded px-2 py-1 text-xs transition-colors active:transition-none"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          !isEditing &&
                          !isExtension && (
                            <button
                              onClick={() => handleResetSingle(shortcut.id)}
                              title="Reset to default"
                              className="text-muted-foreground/40 hover:text-muted-foreground shrink-0 rounded p-1 transition-colors active:opacity-70 active:transition-none"
                            >
                              <Icon name="rotate-ccw" size="sm" />
                            </button>
                          )
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Conflict warning (shown when editing) */}
      {editingId && conflict && (
        <div className="border-muted-foreground/30 bg-muted-foreground/5 flex items-center gap-2 rounded-md border px-4 py-2.5 text-sm">
          <Icon name="alert-triangle" className="text-muted-foreground shrink-0" />
          <span className="text-foreground">
            Conflicts with:{' '}
            <span className="font-medium">{conflict.description || conflict.id}</span>
          </span>
        </div>
      )}

      {/* Empty state */}
      {filtered.length === 0 && (
        <div className="text-muted-foreground py-8 text-center">
          {searchQuery ? `No shortcuts matching "${searchQuery}"` : 'No shortcuts configured'}
        </div>
      )}

      {/* Reset all */}
      <div className="pt-2">
        <button
          onClick={handleResetAll}
          className="text-muted-foreground hover:text-bad hover:bg-bad/5 flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors active:opacity-80 active:transition-none"
        >
          <Icon name="rotate-ccw" size="sm" />
          Reset all shortcuts to defaults
        </button>
      </div>
    </div>
  );
};

export default KeyboardShortcutsSettings;
