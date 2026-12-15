import React, { useEffect, useState } from 'react';
import { PreviewProps } from '@/lib/preview-factory';
import { convertAssetUrl } from '@/lib/transport';
import { PreviewRoot, PreviewState } from './PreviewParts';

const ImagePreview = ({ file, onError, onLoad }: PreviewProps) => {
  const [imageError, setImageError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [imageSrc, setImageSrc] = useState<string>('');

  useEffect(() => {
    // Reset states when file changes
    setLoading(true);
    setImageError(false);

    // Convert file path to Tauri asset URL
    const assetUrl = convertAssetUrl(file.path);
    setImageSrc(assetUrl);
  }, [file.path]);

  const handleImageLoad = () => {
    setLoading(false);
    onLoad?.();
  };

  const handleImageError = () => {
    setImageError(true);
    setLoading(false);
    onError?.(new Error('Failed to load image'));
  };

  return (
    <PreviewRoot>
      {loading && !imageError && <PreviewState loading title="Loading image…" />}
      {!imageError && (
        <div
          className={`flex min-h-0 flex-1 items-center justify-center overflow-hidden ${loading ? 'hidden' : ''}`}
        >
          <img
            src={imageSrc || undefined}
            alt={file.name}
            className="max-h-full max-w-full object-contain"
            onLoad={handleImageLoad}
            onError={handleImageError}
          />
        </div>
      )}
      {imageError && (
        <PreviewState title="Cannot preview image" detail="The image format may not be supported" />
      )}
    </PreviewRoot>
  );
};

export default React.memo(ImagePreview);
