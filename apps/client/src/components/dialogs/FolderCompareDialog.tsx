import React, { useState, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '@/hooks/use-toast';
import { TauriAPI } from '@/lib/tauri-api';
import { formatFileSize, formatDate } from '@/lib/utils';
import { compareFolders, type FolderCompareResult } from '@/lib/folder-compare';
import { FolderOpen } from 'lucide-react';
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Icon,
  Input,
  Label,
  Spinner,
  type BadgeTone,
} from '@chris/ui';

// ── Types ────────────────────────────────────────────────────────────────────

interface FolderCompareDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenDiff?: (file1Path: string, file2Path: string) => void;
  initialLeft?: string;
  initialRight?: string;
}

type FilterMode = 'all' | 'different' | 'missing' | 'identical';

type ResultRow =
  | {
      status: 'only-left';
      name: string;
      leftPath: string;
      rightPath: null;
      leftSize: number;
      rightSize: null;
      leftModified: number;
      rightModified: null;
    }
  | {
      status: 'only-right';
      name: string;
      leftPath: null;
      rightPath: string;
      leftSize: null;
      rightSize: number;
      leftModified: null;
      rightModified: number;
    }
  | {
      status: 'different';
      name: string;
      leftPath: string;
      rightPath: string;
      leftSize: number;
      rightSize: number;
      leftModified: number;
      rightModified: number;
    }
  | {
      status: 'identical';
      name: string;
      leftPath: string;
      rightPath: string;
      leftSize: number;
      rightSize: number;
      leftModified: null;
      rightModified: null;
    };

// ── Helpers ──────────────────────────────────────────────────────────────────

const STATUS: Record<ResultRow['status'], { key: string; tone: BadgeTone; row: string }> = {
  'only-left': { key: 'dialogs.folderCompare.statusLeftOnly', tone: 'bad', row: 'bg-bad/5' },
  'only-right': { key: 'dialogs.folderCompare.statusRightOnly', tone: 'bad', row: 'bg-bad/5' },
  different: { key: 'dialogs.folderCompare.statusDifferent', tone: 'warn', row: 'bg-warn/5' },
  identical: { key: 'dialogs.folderCompare.statusIdentical', tone: 'good', row: 'bg-good/5' },
};

const TH =
  'bg-card border-border text-muted-foreground sticky top-0 z-[1] border-b px-2.5 py-2 text-left font-semibold';
const TD = 'border-border text-foreground border-b px-2.5 py-1.5 align-middle';

// ── Component ────────────────────────────────────────────────────────────────

const FolderCompareDialog = ({
  isOpen,
  onClose,
  onOpenDiff,
  initialLeft = '',
  initialRight = '',
}: FolderCompareDialogProps) => {
  const { t } = useTranslation();
  const { toast } = useToast();

  // Path inputs
  const [leftPath, setLeftPath] = useState(initialLeft);
  const [rightPath, setRightPath] = useState(initialRight);

  // Comparison state
  const [result, setResult] = useState<FolderCompareResult | null>(null);
  const [comparing, setComparing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filter / selection
  const [filter, setFilter] = useState<FilterMode>('all');
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [copying, setCopying] = useState(false);

  // ── Browse handlers ──────────────────────────────────────────────────────

  const handleBrowse = useCallback(async (side: 'left' | 'right') => {
    try {
      const result = await TauriAPI.showOpenDialog({
        directory: true,
        multiple: false,
      });
      if (result && result.length > 0) {
        if (side === 'left') setLeftPath(result[0]);
        else setRightPath(result[0]);
      }
    } catch (err) {
      console.error('Failed to open directory dialog:', err);
    }
  }, []);

  // ── Compare ──────────────────────────────────────────────────────────────

  const handleCompare = useCallback(async () => {
    if (!leftPath.trim() || !rightPath.trim()) {
      toast({
        title: t('dialogs.folderCompare.toastPathsRequiredTitle'),
        description: t('dialogs.folderCompare.toastPathsRequiredDesc'),
        variant: 'destructive',
      });
      return;
    }
    setComparing(true);
    setError(null);
    setResult(null);
    setSelectedRows(new Set());
    setFilter('all');

    try {
      const r = await compareFolders(leftPath.trim(), rightPath.trim());
      setResult(r);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      toast({
        title: t('dialogs.folderCompare.toastComparisonFailedTitle'),
        description: msg,
        variant: 'destructive',
      });
    } finally {
      setComparing(false);
    }
  }, [leftPath, rightPath, t, toast]);

  // ── Build flat rows ──────────────────────────────────────────────────────

  const allRows: ResultRow[] = useMemo(() => {
    if (!result) return [];
    const rows: ResultRow[] = [];

    for (const f of result.onlyInLeft) {
      rows.push({
        status: 'only-left',
        name: f.name,
        leftPath: f.path,
        rightPath: null,
        leftSize: f.size,
        rightSize: null,
        leftModified: f.modifiedAt,
        rightModified: null,
      });
    }
    for (const f of result.onlyInRight) {
      rows.push({
        status: 'only-right',
        name: f.name,
        leftPath: null,
        rightPath: f.path,
        leftSize: null,
        rightSize: f.size,
        leftModified: null,
        rightModified: f.modifiedAt,
      });
    }
    for (const f of result.different) {
      rows.push({
        status: 'different',
        name: f.name,
        leftPath: f.leftPath,
        rightPath: f.rightPath,
        leftSize: f.leftSize,
        rightSize: f.rightSize,
        leftModified: f.leftModified,
        rightModified: f.rightModified,
      });
    }
    for (const f of result.identical) {
      rows.push({
        status: 'identical',
        name: f.name,
        leftPath: f.leftPath,
        rightPath: f.rightPath,
        leftSize: f.size,
        rightSize: f.size,
        leftModified: null,
        rightModified: null,
      });
    }

    rows.sort((a, b) => a.name.localeCompare(b.name));
    return rows;
  }, [result]);

  const filteredRows = useMemo(() => {
    switch (filter) {
      case 'different':
        return allRows.filter((r) => r.status === 'different');
      case 'missing':
        return allRows.filter((r) => r.status === 'only-left' || r.status === 'only-right');
      case 'identical':
        return allRows.filter((r) => r.status === 'identical');
      default:
        return allRows;
    }
  }, [allRows, filter]);

  // ── Selection ────────────────────────────────────────────────────────────

  const toggleRow = useCallback((name: string) => {
    setSelectedRows((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }, []);

  const toggleAll = useCallback(() => {
    if (selectedRows.size === filteredRows.length) {
      setSelectedRows(new Set());
    } else {
      setSelectedRows(new Set(filteredRows.map((r) => r.name)));
    }
  }, [selectedRows, filteredRows]);

  // ── Copy actions ─────────────────────────────────────────────────────────

  const handleCopy = useCallback(
    async (direction: 'left-to-right' | 'right-to-left') => {
      if (selectedRows.size === 0) {
        toast({
          title: t('dialogs.folderCompare.toastNoFilesSelectedTitle'),
          description: t('dialogs.folderCompare.toastNoFilesSelectedDesc'),
          variant: 'destructive',
        });
        return;
      }

      setCopying(true);
      let copied = 0;
      const errors: string[] = [];

      for (const name of selectedRows) {
        const row = allRows.find((r) => r.name === name);
        if (!row) continue;

        try {
          if (direction === 'left-to-right') {
            if (!row.leftPath) continue;
            const sep = rightPath.includes('/') ? '/' : '\\';
            const dest = `${rightPath}${rightPath.endsWith(sep) ? '' : sep}${name}`;
            await TauriAPI.copy(row.leftPath, dest);
            copied++;
          } else {
            if (!row.rightPath) continue;
            const sep = leftPath.includes('/') ? '/' : '\\';
            const dest = `${leftPath}${leftPath.endsWith(sep) ? '' : sep}${name}`;
            await TauriAPI.copy(row.rightPath, dest);
            copied++;
          }
        } catch (err) {
          errors.push(`${name}: ${err instanceof Error ? err.message : String(err)}`);
        }
      }

      setCopying(false);

      if (errors.length === 0) {
        toast({
          title: t('dialogs.folderCompare.toastCopyCompleteTitle'),
          description: t('dialogs.folderCompare.toastCopyCompleteDesc', { count: copied }),
        });
      } else {
        toast({
          title: t('dialogs.folderCompare.toastCopyWithErrorsTitle'),
          description: t('dialogs.folderCompare.toastCopyWithErrorsDesc', {
            copied,
            failed: errors.length,
            errors: errors.slice(0, 3).join('; '),
          }),
          variant: 'destructive',
        });
      }

      // Re-compare to reflect changes
      if (copied > 0) {
        await handleCompare();
      }
    },
    [selectedRows, allRows, leftPath, rightPath, t, toast, handleCompare],
  );

  // ── Open diff viewer ─────────────────────────────────────────────────────

  const handleOpenDiff = useCallback(
    (row: ResultRow) => {
      if (row.status !== 'different' || !row.leftPath || !row.rightPath) return;
      if (onOpenDiff) {
        onOpenDiff(row.leftPath, row.rightPath);
      }
    },
    [onOpenDiff],
  );

  // ── Render ───────────────────────────────────────────────────────────────

  const compareDisabled = comparing || !leftPath.trim() || !rightPath.trim();

  const filterButton = (mode: FilterMode, label: string) => (
    <Button
      variant={filter === mode ? 'primary' : 'ghost'}
      className="text-xs"
      onClick={() => setFilter(mode)}
      aria-pressed={filter === mode}
    >
      {label}
    </Button>
  );

  const pathField = (side: 'left' | 'right') => {
    const value = side === 'left' ? leftPath : rightPath;
    const setValue = side === 'left' ? setLeftPath : setRightPath;
    return (
      <div className="flex flex-1 flex-col gap-1">
        <Label htmlFor={`folder-compare-${side}`} className="text-muted-foreground text-xs">
          {t(
            side === 'left'
              ? 'dialogs.folderCompare.leftFolder'
              : 'dialogs.folderCompare.rightFolder',
          )}
        </Label>
        <div className="flex gap-1">
          <Input
            id={`folder-compare-${side}`}
            type="text"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={t(
              side === 'left'
                ? 'dialogs.folderCompare.leftFolderPlaceholder'
                : 'dialogs.folderCompare.rightFolderPlaceholder',
            )}
            className="flex-1"
          />
          <Button
            size="icon"
            onClick={() => handleBrowse(side)}
            aria-label={t(
              side === 'left'
                ? 'dialogs.folderCompare.ariaBrowseLeft'
                : 'dialogs.folderCompare.ariaBrowseRight',
            )}
          >
            {/* "folder-open" is not in @chris/ui's icon set; size-icon keeps it at the token size. */}
            <FolderOpen className="size-icon" aria-hidden />
          </Button>
        </div>
      </div>
    );
  };

  return (
    // Escape / Close close it; an outside click does nothing (it would throw away the typed paths and results).
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className="max-h-[90dvh] max-w-5xl overflow-hidden"
        onFocusOutside={(e) => e.preventDefault()}
      >
        {/* Header */}
        <DialogHeader>
          <DialogTitle>{t('dialogs.folderCompare.title')}</DialogTitle>
          <DialogDescription className="sr-only">
            {t('dialogs.folderCompare.leftFolder')} / {t('dialogs.folderCompare.rightFolder')}
          </DialogDescription>
        </DialogHeader>

        {/* Path inputs */}
        <div className="flex items-end gap-3">
          {pathField('left')}
          {pathField('right')}

          {/* Compare button */}
          <Button
            variant="primary"
            icon="search"
            loading={comparing}
            onClick={handleCompare}
            disabled={compareDisabled}
            aria-label={
              comparing
                ? t('dialogs.folderCompare.ariaComparing')
                : t('dialogs.folderCompare.ariaCompare')
            }
          >
            {comparing ? t('dialogs.folderCompare.comparing') : t('dialogs.folderCompare.compare')}
          </Button>
        </div>

        {/* Error state */}
        {error && <div className="text-bad p-4 text-center text-sm">{error}</div>}

        {/* Comparing spinner (standalone, before any results) */}
        {comparing && !result && (
          <div className="text-muted-foreground flex items-center justify-center gap-2.5 py-12 text-sm">
            <Spinner />
            {t('dialogs.folderCompare.comparingFolders')}
          </div>
        )}

        {/* Results */}
        {result && !comparing && (
          <>
            {/* Summary bar */}
            <div className="bg-surface text-muted-foreground flex flex-wrap gap-4 px-3.5 py-2.5 text-xs">
              <span>
                {t('dialogs.folderCompare.summaryLeft')}{' '}
                <strong className="text-foreground">{result.summary.totalLeft}</strong>{' '}
                {t('dialogs.folderCompare.summaryFiles')}
              </span>
              <span>
                {t('dialogs.folderCompare.summaryRight')}{' '}
                <strong className="text-foreground">{result.summary.totalRight}</strong>{' '}
                {t('dialogs.folderCompare.summaryFiles')}
              </span>
              <span className="text-warn">
                {t('dialogs.folderCompare.summaryDifferent')}{' '}
                <strong>{result.summary.different}</strong>
              </span>
              <span className="text-bad">
                {t('dialogs.folderCompare.summaryOnlyLeft')}{' '}
                <strong>{result.summary.onlyLeft}</strong>
              </span>
              <span className="text-bad">
                {t('dialogs.folderCompare.summaryOnlyRight')}{' '}
                <strong>{result.summary.onlyRight}</strong>
              </span>
              <span className="text-good">
                {t('dialogs.folderCompare.summaryIdentical')}{' '}
                <strong>{result.summary.identical}</strong>
              </span>
            </div>

            {/* Filter buttons */}
            <div className="flex gap-1.5">
              {filterButton('all', t('dialogs.folderCompare.filterAll', { count: allRows.length }))}
              {filterButton(
                'different',
                t('dialogs.folderCompare.filterDifferent', { count: result.summary.different }),
              )}
              {filterButton(
                'missing',
                t('dialogs.folderCompare.filterMissing', {
                  count: result.summary.onlyLeft + result.summary.onlyRight,
                }),
              )}
              {filterButton(
                'identical',
                t('dialogs.folderCompare.filterIdentical', { count: result.summary.identical }),
              )}
            </div>

            {/* Results table */}
            <DialogBody className="border-border border">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr>
                    <th className={`${TH} w-8`}>
                      <Checkbox
                        aria-label="Select all"
                        checked={
                          filteredRows.length > 0 && selectedRows.size === filteredRows.length
                        }
                        onCheckedChange={toggleAll}
                      />
                    </th>
                    <th className={`${TH} w-24`}>{t('dialogs.folderCompare.colStatus')}</th>
                    <th className={TH}>{t('dialogs.folderCompare.colFileName')}</th>
                    <th className={`${TH} w-24 text-right`}>
                      {t('dialogs.folderCompare.colLeftSize')}
                    </th>
                    <th className={`${TH} w-24 text-right`}>
                      {t('dialogs.folderCompare.colRightSize')}
                    </th>
                    <th className={`${TH} w-36`}>{t('dialogs.folderCompare.colLeftModified')}</th>
                    <th className={`${TH} w-36`}>{t('dialogs.folderCompare.colRightModified')}</th>
                    <th className={`${TH} w-16`}>{t('dialogs.folderCompare.colActions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className={`${TD} text-muted-foreground p-6 text-center`}>
                        {t('dialogs.folderCompare.noFilesMatchFilter')}
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row) => (
                      <tr
                        key={row.name}
                        className={`transition-colors ${selectedRows.has(row.name) ? 'bg-selection' : STATUS[row.status].row}`}
                      >
                        <td className={TD}>
                          <Checkbox
                            aria-label={row.name}
                            checked={selectedRows.has(row.name)}
                            onCheckedChange={() => toggleRow(row.name)}
                          />
                        </td>
                        <td className={TD}>
                          <Badge tone={STATUS[row.status].tone}>{t(STATUS[row.status].key)}</Badge>
                        </td>
                        <td className={`${TD} font-medium`}>{row.name}</td>
                        <td className={`${TD} text-right font-mono`}>
                          {row.leftSize != null ? formatFileSize(row.leftSize) : '\u2014'}
                        </td>
                        <td className={`${TD} text-right font-mono`}>
                          {row.rightSize != null ? formatFileSize(row.rightSize) : '\u2014'}
                        </td>
                        <td className={TD}>
                          {row.leftModified != null ? formatDate(row.leftModified) : '\u2014'}
                        </td>
                        <td className={TD}>
                          {row.rightModified != null ? formatDate(row.rightModified) : '\u2014'}
                        </td>
                        <td className={TD}>
                          {row.status === 'different' && onOpenDiff && (
                            <Button
                              className="h-5 px-2 text-xs"
                              onClick={() => handleOpenDiff(row)}
                              title={t('dialogs.folderCompare.diffViewerTitle')}
                            >
                              {t('dialogs.folderCompare.diffButton')}
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </DialogBody>
          </>
        )}

        {/* Footer */}
        <DialogFooter>
          {result && selectedRows.size > 0 && (
            <>
              <Button
                onClick={() => handleCopy('left-to-right')}
                disabled={copying}
                title={t('dialogs.folderCompare.copyLeftToRightTitle')}
              >
                {t('dialogs.folderCompare.copyLeftLabel')} <Icon name="arrow-right" size="sm" />{' '}
                {t('dialogs.folderCompare.copyRightLabel')}
              </Button>
              <Button
                onClick={() => handleCopy('right-to-left')}
                disabled={copying}
                title={t('dialogs.folderCompare.copyRightToLeftTitle')}
              >
                {t('dialogs.folderCompare.copyRightLabel')} <Icon name="arrow-left" size="sm" />{' '}
                {t('dialogs.folderCompare.copyLeftLabel')}
              </Button>
            </>
          )}
          <Button onClick={onClose} aria-label={t('dialogs.folderCompare.ariaClose')}>
            {t('common.close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default React.memo(FolderCompareDialog);
