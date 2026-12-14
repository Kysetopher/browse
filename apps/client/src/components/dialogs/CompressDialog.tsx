import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '@/hooks/use-toast';
import {
  TauriAPI,
  type CompressionOptions,
  type CompressionFormat,
  type CompressionInfo,
  type FileEntry,
} from '@/lib/tauri-api';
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
  RadioCard,
  RadioGroup,
  Slider,
  Spinner,
} from '@chris/ui';

interface CompressDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete?: () => void;
  files: FileEntry[];
}

const CompressDialog = ({ isOpen, onClose, onComplete, files }: CompressDialogProps) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [compressionInfo, setCompressionInfo] = useState<CompressionInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [outputPath, setOutputPath] = useState('');
  const [format, setFormat] = useState<CompressionFormat>('Zip');
  const [compressionLevel, setCompressionLevel] = useState(6);
  const [password, setPassword] = useState('');
  const [includeHidden, setIncludeHidden] = useState(false);
  const [followSymlinks, setFollowSymlinks] = useState(true);

  useEffect(() => {
    if (isOpen && files.length > 0) {
      loadCompressionInfo();
      generateDefaultOutputPath();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, files]);

  const loadCompressionInfo = async () => {
    setLoading(true);
    setError(null);

    try {
      const filePaths = files.map((f) => f.path);
      const info = await TauriAPI.getCompressionInfo(filePaths);
      setCompressionInfo(info);
    } catch (err) {
      setError((err as Error).message);
      toast({
        title: t('dialogs.compress.errorLoadingTitle'),
        description: t('dialogs.compress.errorLoadingDesc', { error: (err as Error).message }),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const generateDefaultOutputPath = () => {
    if (files.length === 0) return;

    let baseName: string;
    if (files.length === 1) {
      const file = files[0];
      baseName = file.is_dir ? file.name : file.name.split('.')[0];
    } else {
      baseName = `archive_${files.length}_files`;
    }

    const extension = getExtensionForFormat(format);
    const firstFileDir = files[0].path.split(/[/\\]/).slice(0, -1).join('/');
    setOutputPath(`${firstFileDir}/${baseName}.${extension}`);
  };

  const getExtensionForFormat = (fmt: CompressionFormat): string => {
    switch (fmt) {
      case 'Zip':
        return 'zip';
      case 'Tar':
        return 'tar';
      case 'TarGz':
        return 'tar.gz';
      case 'TarBz2':
        return 'tar.bz2';
      case 'TarXz':
        return 'tar.xz';
      case 'SevenZ':
        return '7z';
      default:
        return 'zip';
    }
  };

  const handleFormatChange = (newFormat: CompressionFormat) => {
    setFormat(newFormat);
    // Update output path extension
    if (outputPath) {
      const pathParts = outputPath.split('.');
      const basePath = pathParts.slice(0, -1).join('.') || pathParts[0];
      const newExtension = getExtensionForFormat(newFormat);
      setOutputPath(`${basePath}.${newExtension}`);
    }
  };

  const handleCompress = async () => {
    if (!outputPath.trim()) {
      toast({
        title: t('dialogs.compress.outputPathRequiredTitle'),
        description: t('dialogs.compress.outputPathRequiredDesc'),
        variant: 'destructive',
      });
      return;
    }

    setCompressing(true);

    try {
      const options: CompressionOptions = {
        format,
        compression_level: compressionLevel,
        password: password.trim() || undefined,
        include_hidden: includeHidden,
        follow_symlinks: followSymlinks,
      };

      const filePaths = files.map((f) => f.path);
      const resultPath = await TauriAPI.compressFiles(filePaths, outputPath, options);

      toast({
        title: t('dialogs.compress.successTitle'),
        description: t('dialogs.compress.successDesc', {
          name: resultPath.split(/[/\\]/).pop(),
        }),
      });

      onComplete?.();
      onClose();
    } catch (err) {
      toast({
        title: t('dialogs.compress.failedTitle'),
        description: t('dialogs.compress.failedDesc', { error: (err as Error).message }),
        variant: 'destructive',
      });
    } finally {
      setCompressing(false);
    }
  };

  const handleClose = () => {
    if (compressing) return; // Don't allow closing during compression

    setOutputPath('');
    setPassword('');
    setError(null);
    onClose();
  };

  const handleBrowseOutputPath = async () => {
    try {
      const result = await TauriAPI.showOpenDialog({
        directory: true,
        multiple: false,
      });

      if (result && result.length > 0) {
        const selectedDir = result[0];
        const currentFileName =
          outputPath.split(/[/\\]/).pop() || `archive.${getExtensionForFormat(format)}`;
        setOutputPath(`${selectedDir}/${currentFileName}`);
      }
    } catch (err) {
      console.error('Failed to open directory dialog:', err);
    }
  };

  const getSizeReduction = (): string => {
    if (!compressionInfo) return '';
    const reduction =
      ((compressionInfo.total_size - compressionInfo.estimated_compressed_size) /
        compressionInfo.total_size) *
      100;
    return t('dialogs.compress.sizeReduction', { percent: Math.round(reduction) });
  };

  return (
    // Escape and the close button cancel (not while compressing); an outside click does nothing
    // (it would throw away the chosen settings).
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
          <DialogTitle>{t('dialogs.compress.title')}</DialogTitle>
          <DialogDescription className="truncate text-xs">
            {files.map((f) => f.name).join(', ')}
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          {/* eslint-disable-next-line no-nested-ternary */}
          {loading ? (
            <div className="flex items-center justify-center gap-3 py-12">
              <Spinner />
              <span className="text-muted-foreground">{t('dialogs.compress.analyzing')}</span>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center">
              <Icon name="triangle-alert" className="text-bad size-8" />
              <h3 className="text-foreground text-lg font-medium">
                {t('dialogs.compress.errorAnalyzingTitle')}
              </h3>
              <p className="text-muted-foreground mb-2">{error}</p>
              <Button onClick={loadCompressionInfo}>{t('dialogs.compress.tryAgain')}</Button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Files Summary */}
              {compressionInfo && (
                <div className="bg-surface p-4">
                  <h3 className="text-foreground mb-3 text-sm font-medium">
                    {t('dialogs.compress.filesToCompress')}
                  </h3>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">{t('dialogs.compress.files')}</span>
                      <span className="text-foreground ml-2">
                        {compressionInfo.total_files.toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">
                        {t('dialogs.compress.directories')}
                      </span>
                      <span className="text-foreground ml-2">
                        {compressionInfo.total_directories.toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">
                        {t('dialogs.compress.totalSize')}
                      </span>
                      <span className="text-foreground ml-2">
                        {formatFileSize(compressionInfo.total_size)}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">
                        {t('dialogs.compress.estimatedSize')}
                      </span>
                      <span className="text-foreground ml-2">
                        {formatFileSize(compressionInfo.estimated_compressed_size)}
                        <span className="text-muted-foreground ml-1 text-xs">
                          ({getSizeReduction()})
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Output Path */}
              <div className="flex flex-col gap-1">
                <Label htmlFor="compress-output-path">{t('dialogs.compress.outputPath')}</Label>
                <div className="flex gap-2">
                  <Input
                    id="compress-output-path"
                    type="text"
                    value={outputPath}
                    onChange={(e) => setOutputPath(e.target.value)}
                    className="flex-1"
                    placeholder={t('dialogs.compress.outputPathPlaceholder')}
                  />
                  <Button
                    size="icon"
                    onClick={handleBrowseOutputPath}
                    aria-label={t('dialogs.compress.browseOutputDir')}
                  >
                    {/* "folder-open" is not in @chris/ui's icon set. */}
                    <FolderOpen className="size-icon" />
                  </Button>
                </div>
              </div>

              {/* Format Selection */}
              <div className="flex flex-col gap-1">
                <Label id="compress-format-label">{t('dialogs.compress.format')}</Label>
                <RadioGroup
                  value={format}
                  onValueChange={(v) => handleFormatChange(v as CompressionFormat)}
                  aria-labelledby="compress-format-label"
                  className="grid-cols-4"
                >
                  {(['Zip', 'TarGz', 'TarBz2', 'SevenZ'] as CompressionFormat[]).map((fmt) => (
                    <RadioCard
                      key={fmt}
                      value={fmt}
                      label={<span className="font-medium">{fmt === 'SevenZ' ? '7z' : fmt}</span>}
                      description={`.${getExtensionForFormat(fmt)}`}
                    />
                  ))}
                </RadioGroup>
              </div>

              {/* Compression Level */}
              <div className="flex flex-col gap-2">
                <Label>{t('dialogs.compress.level', { level: compressionLevel })}</Label>
                <Slider
                  value={compressionLevel}
                  onChange={setCompressionLevel}
                  min={1}
                  max={9}
                  label={t('dialogs.compress.level', { level: compressionLevel })}
                />
                <div className="text-muted-foreground flex justify-between text-xs">
                  <span>{t('dialogs.compress.levelFastest')}</span>
                  <span>{t('dialogs.compress.levelBest')}</span>
                </div>
              </div>

              {/* Password Protection */}
              <div className="flex flex-col gap-1">
                <Label htmlFor="compress-password">{t('dialogs.compress.passwordLabel')}</Label>
                <PasswordInput
                  id="compress-password"
                  showLabel={t('dialogs.encryption.showPassword')}
                  hideLabel={t('dialogs.encryption.hidePassword')}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('dialogs.compress.passwordPlaceholder')}
                />
                <p className="text-muted-foreground text-xs">
                  {t('dialogs.compress.passwordNote')}
                </p>
              </div>

              {/* Options */}
              <div className="space-y-3">
                <h4 className="text-foreground text-sm font-medium">
                  {t('dialogs.compress.options')}
                </h4>
                <div className="space-y-2">
                  <label className="flex cursor-pointer items-center gap-2">
                    <Checkbox
                      checked={includeHidden}
                      onCheckedChange={(c) => setIncludeHidden(c === true)}
                    />
                    <span className="text-foreground text-sm">
                      {t('dialogs.compress.includeHidden')}
                    </span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <Checkbox
                      checked={followSymlinks}
                      onCheckedChange={(c) => setFollowSymlinks(c === true)}
                    />
                    <span className="text-foreground text-sm">
                      {t('dialogs.compress.followSymlinks')}
                    </span>
                  </label>
                </div>
              </div>
            </div>
          )}
        </DialogBody>

        <DialogFooter>
          <Button onClick={handleClose} disabled={compressing} aria-label={t('common.cancel')}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="primary"
            onClick={handleCompress}
            loading={compressing}
            disabled={loading || !outputPath.trim()}
            aria-label={
              compressing ? t('dialogs.compress.compressing') : t('dialogs.compress.compress')
            }
          >
            {compressing ? t('dialogs.compress.compressing') : t('dialogs.compress.compress')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default CompressDialog;
