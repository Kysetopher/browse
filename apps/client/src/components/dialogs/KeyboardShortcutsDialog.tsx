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
  Kbd,
  SearchField,
} from '@chris/ui';
import { useState, useEffect, useCallback } from 'react';
import { TauriAPI, ShortcutBinding } from '@/lib/tauri-api';
import {
  formatKeyComboForDisplay,
  getCategoryForAction,
  getLabelForAction,
} from '@/lib/shortcut-utils';

// ── Category definitions ──────────────────────────────────────────────────────

interface CategoryDef {
  label: string;
  /** Token class for the category marker. */
  dot: string;
}

const CATEGORIES: Record<string, CategoryDef> = {
  'file-operations': { label: 'File Operations', dot: 'bg-foreground' },
  navigation: { label: 'Navigation', dot: 'bg-muted-foreground' },
  selection: { label: 'Selection', dot: 'bg-muted-foreground' },
  search: { label: 'Search & Filter', dot: 'bg-muted-foreground' },
  view: { label: 'View & Layout', dot: 'bg-muted-foreground' },
  application: { label: 'Application', dot: 'bg-muted-foreground' },
  terminal: { label: 'Terminal', dot: 'bg-muted-foreground' },
  extensions: { label: 'Extensions', dot: 'bg-muted-foreground' },
};

const CATEGORY_ORDER = Object.keys(CATEGORIES);

// ── Key badge renderer ────────────────────────────────────────────────────────

const KeyBadge = ({ combo }: { combo: string }) => {
  const display = formatKeyComboForDisplay(combo);
  if (!display) return <Kbd className="opacity-40">Unbound</Kbd>;

  const parts = display.split(' + ');
  return (
    <span className="flex shrink-0 items-center gap-1">
      {parts.map((part, i) => (
        // eslint-disable-next-line react/no-array-index-key
        <span key={i} className="inline-flex items-center gap-1">
          {i > 0 && <span className="text-muted-foreground text-xs">+</span>}
          <Kbd>{part}</Kbd>
        </span>
      ))}
    </span>
  );
};

// ── Component ─────────────────────────────────────────────────────────────────

interface KeyboardShortcutsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenSettings?: () => void;
}

const KeyboardShortcutsDialog = ({
  isOpen,
  onClose,
  onOpenSettings,
}: KeyboardShortcutsDialogProps) => {
  const [shortcuts, setShortcuts] = useState<ShortcutBinding[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Load shortcuts from the backend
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
    if (isOpen) {
      setIsLoading(true);
      setSearchQuery('');
      loadShortcuts();
    }
  }, [isOpen, loadShortcuts]);

  // Reload when shortcuts change
  useEffect(() => {
    const handler = () => loadShortcuts();
    window.addEventListener('shortcuts-changed', handler);
    return () => window.removeEventListener('shortcuts-changed', handler);
  }, [loadShortcuts]);

  // ── Filtering ─────────────────────────────────────────────────────────────

  const query = searchQuery.toLowerCase().trim();

  const getKeyCombo = (s: ShortcutBinding): string =>
    typeof s.key_combination === 'string' ? s.key_combination : '';

  const filtered = shortcuts.filter((s) => {
    if (!s.enabled) return false;
    const combo = getKeyCombo(s);
    if (!combo) return false; // skip unbound shortcuts in the cheat sheet
    if (!query) return true;
    const desc = (s.description || '').toLowerCase();
    const label = getLabelForAction(s.action).toLowerCase();
    const comboDisplay = formatKeyComboForDisplay(combo).toLowerCase();
    return (
      desc.includes(query) ||
      label.includes(query) ||
      comboDisplay.includes(query) ||
      combo.includes(query)
    );
  });

  // ── Grouping ──────────────────────────────────────────────────────────────

  const grouped = new Map<string, ShortcutBinding[]>();
  for (const s of filtered) {
    const cat = s.id.includes('.') ? 'extensions' : getCategoryForAction(s.action);
    if (!grouped.has(cat)) grouped.set(cat, []);
    grouped.get(cat)!.push(s);
  }

  const sortedCategories = [...grouped.keys()].sort(
    (a, b) =>
      (CATEGORY_ORDER.indexOf(a) === -1 ? 99 : CATEGORY_ORDER.indexOf(a)) -
      (CATEGORY_ORDER.indexOf(b) === -1 ? 99 : CATEGORY_ORDER.indexOf(b)),
  );

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent aria-label="Keyboard Shortcuts" className="max-h-[80dvh] max-w-2xl">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Icon name="keyboard" className="text-muted-foreground" />
            <DialogTitle className="text-base">Keyboard Shortcuts</DialogTitle>
            <Badge>{filtered.length} shortcuts</Badge>
          </div>
          <DialogDescription className="sr-only">
            All keyboard shortcuts, grouped by category.
          </DialogDescription>
        </DialogHeader>

        {/* autoFocus: typing searches straight away */}
        <SearchField
          autoFocus
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Search shortcuts..."
        />

        <DialogBody>
          {/* eslint-disable-next-line no-nested-ternary */}
          {isLoading ? (
            <div className="text-muted-foreground py-8 text-center text-sm">
              Loading shortcuts...
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-muted-foreground py-8 text-center text-sm">
              {searchQuery ? `No shortcuts matching "${searchQuery}"` : 'No shortcuts configured'}
            </div>
          ) : (
            sortedCategories.map((cat) => {
              const def = CATEGORIES[cat] || { label: cat, dot: 'bg-muted-foreground' };
              const items = grouped.get(cat)!;

              return (
                <div key={cat}>
                  <div className="text-muted-foreground flex items-center gap-2 pt-3 pb-1 text-xs font-semibold tracking-wide uppercase">
                    <span className={`size-1.5 shrink-0 ${def.dot}`} />
                    <span>{def.label}</span>
                    <span className="text-muted-foreground ml-auto font-normal">
                      {items.length}
                    </span>
                  </div>

                  {items.map((shortcut) => (
                    <div
                      key={shortcut.id}
                      className="hover:bg-hover active:bg-pressed flex items-center justify-between gap-3 px-2 py-1.5 active:transition-none"
                    >
                      <span className="text-foreground min-w-0 flex-1 truncate text-sm">
                        {shortcut.description || getLabelForAction(shortcut.action)}
                      </span>
                      <KeyBadge combo={getKeyCombo(shortcut)} />
                    </div>
                  ))}
                </div>
              );
            })
          )}
        </DialogBody>

        <DialogFooter className="text-muted-foreground items-center justify-between text-xs">
          <span className="flex items-center gap-1">
            Press <Kbd>Esc</Kbd> to close
          </span>
          {onOpenSettings && (
            <Button
              variant="ghost"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
            >
              Customize in Settings
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default KeyboardShortcutsDialog;
