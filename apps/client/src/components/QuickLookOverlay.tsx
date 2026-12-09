import React, { Suspense, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Sheet, SheetContent, SheetTitle } from '@chris/ui';
import type { FileEntry } from '@/lib/tauri-api';
import { defaultPreviewFactory, type PreviewProps } from '@/lib/preview-factory';

interface QuickLookOverlayProps {
  file: FileEntry;
  onClose: () => void;
}

type PreviewComponent = React.ComponentType<PreviewProps>;

/**
 * Quick Look (Space on a file): the library's Sheet slides in from the right with the file's preview and nothing
 * else (no header, no file details). Every preview type comes from the preview factory. Escape, Space or a click
 * outside closes it.
 */
const QuickLookOverlay = ({ file, onClose }: QuickLookOverlayProps) => {
  const { t } = useTranslation();
  // undefined: still loading the preview module; null: this file has no preview.
  const [Preview, setPreview] = useState<PreviewComponent | null | undefined>(undefined);

  useEffect(() => {
    let live = true;
    setPreview(undefined);
    const load = defaultPreviewFactory.canPreview(file)
      ? defaultPreviewFactory.getPreviewComponent(file)
      : Promise.resolve(null);
    load.then(
      (component) => live && setPreview(() => component),
      () => live && setPreview(null),
    );
    return () => {
      live = false;
    };
    // The preview type depends only on the file's path, name and size.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.path, file.name, file.size]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const target = e.target as HTMLElement;
    const interactive = target.closest('button, input, textarea, select, [contenteditable="true"]');
    if (e.key === ' ' && !interactive) {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent hideClose aria-describedby={undefined} onKeyDown={handleKeyDown}>
        <SheetTitle className="sr-only">{file.name}</SheetTitle>
        <div className="flex min-h-0 flex-1 flex-col">
          {Preview === null && (
            <p className="text-muted-foreground m-auto text-sm">
              {t('explorer.quickLook.noPreview')}
            </p>
          )}
          {Preview && (
            <Suspense fallback={null}>
              <Preview key={file.path} file={file} />
            </Suspense>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default QuickLookOverlay;
