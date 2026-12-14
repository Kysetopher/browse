import React, { useState, useEffect } from 'react';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@chris/ui';
import { formatFileSize } from '@/lib/utils';

interface ThumbnailPreviewProps {
  /** Resolved thumbnail URL (from useThumbnailCache) */
  thumbnailUrl: string;
  /** Original file name */
  fileName: string;
  /** File size in bytes */
  fileSize: number;
  /** Bounding rect of the hovered element (for positioning) */
  anchorRect: DOMRect;
  /** Whether it shows (the file item's own hover logic decides) */
  visible: boolean;
}

/**
 * A 200x200 image thumbnail on hover, with the image's dimensions and the file size: the shared HoverCard, anchored
 * at the hovered item (above it when there's room, else below; the card keeps itself on screen).
 */
const ThumbnailPreview = React.memo(
  ({ thumbnailUrl, fileName, fileSize, anchorRect, visible }: ThumbnailPreviewProps) => {
    const [imgDimensions, setImgDimensions] = useState<{ w: number; h: number } | null>(null);
    const [loadError, setLoadError] = useState(false);

    useEffect(() => {
      setImgDimensions(null);
      setLoadError(false);
    }, [thumbnailUrl]);

    if (loadError) return null;

    return (
      <HoverCard open={visible}>
        {/* the hovered item's box, as the card's anchor */}
        <HoverCardTrigger asChild>
          <span
            aria-hidden="true"
            className="pointer-events-none fixed"
            style={{
              top: anchorRect.top,
              left: anchorRect.left,
              width: anchorRect.width,
              height: anchorRect.height,
            }}
          />
        </HoverCardTrigger>
        <HoverCardContent side="top" className="pointer-events-none w-[216px] p-2">
          <div className="bg-surface flex size-[200px] items-center justify-center overflow-hidden">
            <img
              src={thumbnailUrl}
              alt={fileName}
              className="block max-h-full max-w-full object-contain"
              onLoad={(e) =>
                setImgDimensions({
                  w: e.currentTarget.naturalWidth,
                  h: e.currentTarget.naturalHeight,
                })
              }
              onError={() => setLoadError(true)}
            />
          </div>
          <div className="mt-1.5 flex flex-col gap-0.5">
            <div className="text-foreground truncate text-[11px] font-semibold" title={fileName}>
              {fileName}
            </div>
            <div className="text-muted-foreground flex gap-2 text-[10px]">
              {imgDimensions && (
                <span>
                  {imgDimensions.w} x {imgDimensions.h}
                </span>
              )}
              <span>{formatFileSize(fileSize)}</span>
            </div>
          </div>
        </HoverCardContent>
      </HoverCard>
    );
  },
);

ThumbnailPreview.displayName = 'ThumbnailPreview';

export default ThumbnailPreview;
