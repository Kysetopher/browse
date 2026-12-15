import React, { useCallback, useEffect, useState } from 'react';
import { Badge, Button, EmptyState, Icon, PageHeader, type IconName } from '@chris/ui';
import { TauriAPI, type FileHistoryEntry } from '@/lib/tauri-api';
import { useToast } from '@/hooks/use-toast';
import { formatError } from '@/lib/file-operation-helpers';

// History (browse://history): every file action from the system's shared history (fileop), whoever did it: you in
// Browse, Claude, the local agent, a script. Each can be undone here, which is how you take back an agent's
// delete; Ctrl+Z only ever undoes Browse's own last action.

const OPS: Record<FileHistoryEntry['op'], { label: string; icon: IconName }> = {
  copy: { label: 'Copied', icon: 'copy' },
  move: { label: 'Moved', icon: 'arrow-right' },
  rename: { label: 'Renamed', icon: 'pencil' },
  trash: { label: 'Moved to trash', icon: 'trash-2' },
  restore: { label: 'Restored', icon: 'rotate-ccw' },
  empty: { label: 'Deleted for good', icon: 'trash-2' },
};

const WHO: Record<string, string> = { browse: 'You (Browse)', shell: 'Shell', claude: 'Claude' };
const whoLabel = (by: string): string => WHO[by] ?? by;

const nameOf = (p: string): string => p.split('/').filter(Boolean).pop() ?? p;

const status = (e: FileHistoryEntry): 'done' | 'undone' | 'partly undone' => {
  const done = e.states.filter((x) => x.done).length;
  if (done === e.states.length) return 'done';
  return done === 0 ? 'undone' : 'partly undone';
};

const when = (iso: string): string => {
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  return today
    ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const HistoryPage = () => {
  const { toast } = useToast();
  const [entries, setEntries] = useState<FileHistoryEntry[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setEntries(await TauriAPI.fileHistory(200));
    } catch (err) {
      setEntries([]);
      toast({
        variant: 'destructive',
        title: 'Couldn’t read the history',
        description: formatError(err),
      });
    }
  }, [toast]);

  useEffect(() => {
    void load();
    // an action anywhere in Browse (or a refresh) updates the list
    const onChange = () => void load();
    window.addEventListener('files-changed', onChange);
    window.addEventListener('focus', onChange);
    return () => {
      window.removeEventListener('files-changed', onChange);
      window.removeEventListener('focus', onChange);
    };
  }, [load]);

  const act = async (e: FileHistoryEntry, undo: boolean) => {
    setBusy(e.id);
    try {
      const r = undo ? await TauriAPI.undoFileAction(e.id) : await TauriAPI.redoFileAction(e.id);
      toast(
        r.success
          ? { title: r.message }
          : {
              variant: 'destructive',
              title: undo ? 'Couldn’t undo' : 'Couldn’t redo',
              description: r.message,
            },
      );
      window.dispatchEvent(new CustomEvent('files-changed'));
      await load();
    } catch (err) {
      toast({ variant: 'destructive', title: 'Failed', description: formatError(err) });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-border border-b px-4 py-3">
        <PageHeader title="History">
          <Button variant="ghost" icon="refresh-cw" onClick={() => void load()}>
            Refresh
          </Button>
        </PageHeader>
        <p className="text-muted-foreground text-sm">
          Every file action on this computer, by you, Claude or an agent. Undo any of them here.
        </p>
      </div>
      {entries && entries.length === 0 && (
        <EmptyState icon="history" title="Nothing yet">
          Copies, moves, renames and deletes show here.
        </EmptyState>
      )}
      <div className="min-h-0 flex-1 overflow-auto">
        {entries?.map((e) => {
          const op = OPS[e.op];
          const st = status(e);
          const first = e.items[0];
          const target = first ? (first.to ?? first.from) : '';
          return (
            <div
              key={e.id}
              className="border-border flex items-center gap-3 border-b px-4 py-2 text-sm"
            >
              <Icon name={op.icon} className="text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <div className="truncate">
                  {op.label}{' '}
                  <span className="text-foreground font-medium" title={target}>
                    {e.items.length === 1 ? nameOf(target) : `${e.items.length} items`}
                  </span>
                </div>
                <div className="text-muted-foreground truncate text-xs" title={target}>
                  {target}
                </div>
              </div>
              <Badge size="sm" variant="outline">
                {whoLabel(e.by)}
              </Badge>
              {st !== 'done' && (
                <Badge size="sm" tone={st === 'undone' ? 'neutral' : 'warn'}>
                  {st}
                </Badge>
              )}
              <span className="text-muted-foreground w-24 shrink-0 text-right text-xs tabular-nums">
                {when(e.at)}
              </span>
              <div className="w-20 shrink-0 text-right">
                {e.op !== 'empty' && st !== 'undone' && (
                  <Button variant="ghost" loading={busy === e.id} onClick={() => void act(e, true)}>
                    Undo
                  </Button>
                )}
                {e.op !== 'empty' && st === 'undone' && (
                  <Button
                    variant="ghost"
                    loading={busy === e.id}
                    onClick={() => void act(e, false)}
                  >
                    Redo
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default HistoryPage;
