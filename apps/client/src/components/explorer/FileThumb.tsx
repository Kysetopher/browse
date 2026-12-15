import React, { useEffect, useState } from 'react';
import { TauriAPI, type FileEntry } from '@/lib/tauri-api';
import { convertAssetUrl } from '@/lib/transport';
import { isVideoFile } from '@/lib/utils';
import { isImageFile } from './FileGridHelpers';

// A file's picture in the icon and gallery views: an image shows itself, a video a frame of it (made once by the
// backend and cached: video_thumbnail), anything else (or a picture that can't be read) its icon.

// one lookup per video for the whole app (the grid and the gallery share it)
const frames = new Map<string, Promise<string | null>>();
const frameOf = (file: FileEntry): Promise<string | null> => {
  const key = `${file.path}\u0000${file.size}\u0000${file.modified}`;
  let p = frames.get(key);
  if (!p) {
    p = TauriAPI.videoThumbnail(file.path)
      .then((f) => (f ? convertAssetUrl(f) : null))
      .catch(() => null);
    frames.set(key, p);
  }
  return p;
};

export const hasThumb = (file: FileEntry): boolean =>
  !file.is_dir && (isImageFile(file) || isVideoFile(file.name));

type Props = {
  file: FileEntry;
  /** The image's own URL (the grid's thumbnail cache), for images. */
  imageUrl?: string;
  /** Shown while there's no picture (and for everything else). */
  fallback: React.ReactNode;
  className?: string;
};

export const FileThumb = ({ file, imageUrl, fallback, className }: Props) => {
  const video = !file.is_dir && isVideoFile(file.name);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    if (!video) return;
    let live = true;
    frameOf(file).then((u) => live && setVideoUrl(u));
    return () => {
      live = false;
    };
  }, [video, file]);

  const imageSrc = isImageFile(file) ? imageUrl : undefined;
  const src = video ? videoUrl : imageSrc;
  if (!src || broken) return <>{fallback}</>;
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      draggable={false}
      className={className}
      onError={() => setBroken(true)}
    />
  );
};
