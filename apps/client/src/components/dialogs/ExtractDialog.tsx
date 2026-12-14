import { useState, useEffect, useMemo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '@/hooks/use-toast';
import { TauriAPI, type ExtractionOptions, type ArchiveInfo } from '@/lib/tauri-api';
import { formatFileSize } from '@/lib/utils';
import { FolderOpen } from 'lucide-react';
import {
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
  PasswordInput,
  ScrollArea,
  Spinner,
} from '@chris/ui';

interface ExtractDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete?: () => void;
  archivePath: string;
}

const ExtractDialog = ({ isOpen, onClose, onComplete, archivePath }: ExtractDialogProps) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [archiveInfo, setArchiveInfo] = useState<ArchiveInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [outputDirectory, setOutputDirectory] = useState('');
  const [password, setPassword] = useState('');
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [preservePermissions, setPreservePermissions] = useState(true);
  const [includeHidden, setIncludeHidden] = useState(true);

  // Selection state for partial extraction
  const [selectedEntries, setSelectedEntries] = useState<Set<string>>(new Set());

  const allEntryPaths = useMemo(() => {
    if (!archiveInfo) return [];
    return archiveInfo.files.map((f) => f.path);
  }, [archiveInfo]);

  const allSelected = allEntryPaths.length > 0 && selectedEntries.size === allEntryPaths.length;
  const selectionCount = selectedEntries.size;

  const toggleEntry = useCallback((path: string) => {
    setSelectedEntries((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  }, []);

  const selectAll = useCallback(() => {
    setSelectedEntries(new Set(allEntryPaths));
  }, [allEntryPaths]);

  const deselectAll = useCallback(() => {
    setSelectedEntries(new Set());
  }, []);

  useEffect(() => {
    if (isOpen && archivePath) {
      loadArchiveInfo();
      generateDefaultOutputDirectory();
      setSelectedEntries(new Set());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, archivePath]);

  const loadArchiveInfo = async () => {
    setLoading(true);
    setError(null);

    try {
      const info = await TauriAPI.getArchiveInfo(archivePath);
      setArchiveInfo(info);
    } catch (err) {
      setError((err as Error).message);
      toast({
        title: t('dialogs.extract.errorLoadingTitle'),
        description: t('dialogs.extract.errorLoadingDesc', { error: (err as Error).message }),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const generateDefaultOutputDirectory = () => {
    if (!archivePath) return;

    // Default to the same directory as the archive, with the archive name as folder
    const archiveDir = archivePath.split(/[/\\]/).slice(0, -1).join('/');
    const archiveName =
      archivePath
        .split(/[/\\]/)
        .pop()
        ?.replace(/\.(zip|tar|tar\.gz|tar\.bz2|tar\.xz|7z|rar)$/i, '') || 'extracted';
    setOutputDirectory(`${archiveDir}/${archiveName}`);
  };

  const handleExtract = async () => {
    if (!outputDirectory.trim()) {
      toast({
        title: t('dialogs.extract.outputDirRequiredTitle'),
        description: t('dialogs.extract.outputDirRequiredDesc'),
        variant: 'destructive',
      });
      return;
    }

    if (archiveInfo?.is_encrypted && !password.trim()) {
      toast({
        title: t('dialogs.extract.passwordRequiredTitle'),
        description: t('dialogs.extract.passwordRequiredDesc'),
        variant: 'destructive',
      });
      return;
    }

    setExtracting(true);

    try {
      const options: ExtractionOptions = {
        output_directory: outputDirectory,
        password: password.trim() || undefined,
        overwrite_existing: overwriteExisting,
        preserve_permissions: preservePermissions,
        include_hidden: includeHidden,
      };

      const resultPath = await TauriAPI.extractArchive(archivePath, options);

      toast({
        title: t('dialogs.extract.successTitle'),
        description: t('dialogs.extract.successDesc', {
          name: resultPath.split(/[/\\]/).pop(),
        }),
      });

      onComplete?.();
      onClose();
    } catch (err) {
      toast({
        title: t('dialogs.extract.failedTitle'),
        description: t('dialogs.extract.failedDesc', { error: (err as Error).message }),
        variant: 'destructive',
      });
    } finally {
      setExtracting(false);
    }
  };

  const handleExtractSelected = async () => {
    if (!outputDirectory.trim()) {
      toast({
        title: t('dialogs.extract.outputDirRequiredTitle'),
        description: t('dialogs.extract.outputDirRequiredDesc'),
        variant: 'destructive',
      });
      return;
    }

    if (selectedEntries.size === 0) {
      toast({
        title: t('dialogs.extract.noFilesSelectedTitle'),
        description: t('dialogs.extract.noFilesSelectedDesc'),
        variant: 'destructive',
      });
      return;
    }

    if (archiveInfo?.is_encrypted && !password.trim()) {
      toast({
        title: t('dialogs.extract.passwordRequiredTitle'),
        description: t('dialogs.extract.passwordRequiredDesc'),
        variant: 'destructive',
      });
      return;
    }

    setExtracting(true);

    try {
      const resultPath = await TauriAPI.extractSelectedEntries(
        archivePath,
        Array.from(selectedEntries),
        outputDirectory,
        overwriteExisting,
      );

      toast({
        title: t('dialogs.extract.successTitle'),
        description: t('dialogs.extract.successSelectedDesc', {
          count: selectedEntries.size,
          name: resultPath.split(/[/\\]/).pop(),
        }),
      });

      onComplete?.();
      onClose();
    } catch (err) {
      toast({
        title: t('dialogs.extract.failedTitle'),
        description: t('dialogs.extract.failedSelectedDesc', { error: (err as Error).message }),
        variant: 'destructive',
      });
    } finally {
      setExtracting(false);
    }
  };

  const handleClose = () => {
    if (extracting) return;

    setOutputDirectory('');
    setPassword('');
    setError(null);
    setSelectedEntries(new Set());
    onClose();
  };

  const handleBrowseOutputDirectory = async () => {
    try {
      const result = await TauriAPI.showOpenDialog({
        directory: true,
        multiple: false,
      });

      if (result && result.length > 0) {
        setOutputDirectory(result[0]);
      }
    } catch (err) {
      console.error('Failed to open directory dialog:', err);
    }
  };

  const getCompressionRatio = (): string => {
    if (!archiveInfo || archiveInfo.total_size === 0) return '';
    const ratio = (archiveInfo.compressed_size / archiveInfo.total_size) * 100;
    return t('dialogs.extract.compressionRatio', { percent: Math.round(ratio) });
  };

  const extractDisabled =
    loading || !outputDirectory.trim() || (archiveInfo?.is_encrypted && !password.trim());

  return (
    // Escape and the close button cancel (not while extracting); an outside click does nothing
    // (it would throw away the chosen settings and selection).
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <DialogContent
        className="max-h-[85dvh] max-w-xl overflow-hidden"
        onFocusOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{t('dialogs.extract.title')}</DialogTitle>
          <DialogDescription className="truncate text-xs" title={archivePath}>
            {archivePath.split(/[/\\]/).pop()}
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          {/* eslint-disable-next-line no-nested-ternary */}
          {loading ? (
            <div className="flex items-center justify-center gap-3 py-12">
              <Spinner />
              <span className="text-muted-foreground">{t('dialogs.extract.analyzing')}</span>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center">
              <Icon name="triangle-alert" className="text-bad size-8" />
              <h3 className="text-foreground text-lg font-medium">
                {t('dialogs.extract.errorAnalyzingTitle')}
              </h3>
              <p className="text-muted-foreground mb-2">{error}</p>
              <Button onClick={loadArchiveInfo}>{t('dialogs.extract.tryAgain')}</Button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Archive Summary */}
              {archiveInfo && (
                <div className="bg-surface p-4">
                  <div className="mb-3 flex items-center gap-3">
                    <Icon name="archive" className="text-muted-foreground size-6" />
                    <div>
                      <h3 className="text-foreground text-sm font-medium">
                        {archivePath.split(/[/\\]/).pop()}
                      </h3>
                      <p className="text-muted-foreground text-sm">
                        {t('dialogs.extract.archiveFormat', { format: archiveInfo.format })}
                        {archiveInfo.is_encrypted && (
                          <span className="text-warn ml-2 inline-flex items-center gap-1">
                            <Icon name="lock" size="sm" /> {t('dialogs.extract.encrypted')}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">{t('dialogs.extract.files')}</span>
                      <span className="text-foreground ml-2">
                        {archiveInfo.total_files.toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">
                        {t('dialogs.extract.directories')}
                      </span>
                      <span className="text-foreground ml-2">
                        {archiveInfo.total_directories.toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">
                        {t('dialogs.extract.compressedSize')}
                      </span>
                      <span className="text-foreground ml-2">
                        {formatFileSize(archiveInfo.compressed_size)}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">
                        {t('dialogs.extract.uncompressedSize')}
                      </span>
                      <span className="text-foreground ml-2">
                        {formatFileSize(archiveInfo.total_size)}
                        <span className="text-muted-foreground ml-1 text-xs">
                          ({getCompressionRatio()})
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Output Directory */}
              <div className="flex flex-col gap-1">
                <Label htmlFor="extract-output-dir">{t('dialogs.extract.outputDir')}</Label>
                <div className="flex gap-2">
                  <Input
                    id="extract-output-dir"
                    type="text"
                    value={outputDirectory}
                    onChange={(e) => setOutputDirectory(e.target.value)}
                    className="flex-1"
                    placeholder={t('dialogs.extract.outputDirPlaceholder')}
                  />
                  <Button
                    size="icon"
                    onClick={handleBrowseOutputDirectory}
                    aria-label={t('dialogs.extract.outputDir')}
                  >
                    {/* "folder-open" is not in @chris/ui's icon set. */}
                    <FolderOpen className="size-icon" />
                  </Button>
                </div>
              </div>

              {/* Password (if encrypted) */}
              {archiveInfo?.is_encrypted && (
                <div className="flex flex-col gap-1">
                  <Label htmlFor="extract-password">{t('dialogs.extract.passwordLabel')}</Label>
                  <PasswordInput
                    id="extract-password"
                    showLabel={t('dialogs.encryption.showPassword')}
                    hideLabel={t('dialogs.encryption.hidePassword')}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t('dialogs.extract.passwordPlaceholder')}
                  />
                  <p className="text-warn flex items-center gap-1 text-xs">
                    <Icon name="lock" size="sm" />
                    {t('dialogs.extract.encryptedNote')}
                  </p>
                </div>
              )}

              {/* Options */}
              <div className="space-y-3">
                <h4 className="text-foreground text-sm font-medium">
                  {t('dialogs.extract.options')}
                </h4>
                <div className="space-y-2">
                  <label className="flex cursor-pointer items-center gap-2">
                    <Checkbox
                      checked={overwriteExisting}
                      onCheckedChange={(c) => setOverwriteExisting(c === true)}
                    />
                    <span className="text-foreground text-sm">
                      {t('dialogs.extract.overwriteExisting')}
                    </span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <Checkbox
                      checked={preservePermissions}
                      onCheckedChange={(c) => setPreservePermissions(c === true)}
                    />
                    <span className="text-foreground text-sm">
                      {t('dialogs.extract.preservePermissions')}
                    </span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <Checkbox
                      checked={includeHidden}
                      onCheckedChange={(c) => setIncludeHidden(c === true)}
                    />
                    <span className="text-foreground text-sm">
                      {t('dialogs.extract.includeHidden')}
                    </span>
                  </label>
                </div>
              </div>

              {/* Archive Contents with Selection */}
              {archiveInfo && archiveInfo.files.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <h4 className="text-foreground text-sm font-medium">
                      {t('dialogs.extract.archiveContents', {
                        count: archiveInfo.files.length,
                      })}
                      {selectionCount > 0 && (
                        <span className="bg-secondary text-foreground ml-2 px-2 py-0.5 text-xs">
                          {t('dialogs.extract.selectionCount', { count: selectionCount })}
                        </span>
                      )}
                    </h4>
                    <label className="text-foreground flex cursor-pointer items-center gap-2 text-xs">
                      <Checkbox
                        checked={allSelected}
                        onCheckedChange={() => (allSelected ? deselectAll() : selectAll())}
                      />
                      {allSelected ? t('dialogs.extract.deselectAll') : t('common.selectAll')}
                    </label>
                  </div>
                  <ScrollArea className="bg-surface border-border max-h-48 border">
                    {archiveInfo.files.map((file) => (
                      <div
                        key={file.path}
                        className={`border-border hover:bg-hover flex cursor-pointer items-center gap-2 border-b px-3 py-1 text-xs transition-colors last:border-b-0 ${selectedEntries.has(file.path) ? 'bg-selection' : ''}`}
                        onClick={() => toggleEntry(file.path)}
                      >
                        <Checkbox
                          checked={selectedEntries.has(file.path)}
                          onCheckedChange={() => toggleEntry(file.path)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label={file.path}
                        />
                        <span className="text-muted-foreground flex shrink-0">
                          <Icon name={file.is_directory ? 'folder' : 'file'} size="sm" />
                        </span>
                        <span className="text-foreground flex-1 truncate">{file.path}</span>
                        <span className="text-muted-foreground shrink-0">
                          {file.is_directory ? '' : formatFileSize(file.size)}
                        </span>
                      </div>
                    ))}
                  </ScrollArea>
                </div>
              )}
            </div>
          )}
        </DialogBody>

        <DialogFooter>
          <Button onClick={handleClose} disabled={extracting}>
            {t('common.cancel')}
          </Button>
          {selectionCount > 0 && (
            <Button onClick={handleExtractSelected} loading={extracting} disabled={extractDisabled}>
              {extracting
                ? t('dialogs.extract.extracting')
                : t('dialogs.extract.extractSelected', { count: selectionCount })}
            </Button>
          )}
          <Button
            variant="primary"
            onClick={handleExtract}
            loading={extracting}
            disabled={extractDisabled}
          >
            {extracting ? t('dialogs.extract.extracting') : t('dialogs.extract.extractAll')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ExtractDialog;
