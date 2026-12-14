import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AudioPlayer } from '@chris/ui/audio';
import { PreviewProps, WAVEFORM_MAX_BYTES } from '@/lib/preview-factory';
import { convertAssetUrl } from '@/lib/transport';

/**
 * Audio preview: `@chris/ui/audio`'s AudioPlayer with the real, zoomable waveform (click to seek, drag across to
 * zoom); starting it pauses any other player. WebKitGTK's media stack (GStreamer) can't load Tauri's `asset://`
 * URLs, while `fetch` can, so the file is fetched once and played from a blob URL (CSP `media-src blob:`).
 */
const AudioPreview = ({ file, onError, onLoad }: PreviewProps) => {
  const { t } = useTranslation();
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    let url: string | null = null;
    let probe: HTMLAudioElement | null = null;
    setSrc(null);
    setFailed(false);
    const fail = () => {
      if (!live) return;
      setFailed(true);
      onError?.(new Error('Failed to load audio'));
    };
    fetch(convertAssetUrl(file.path))
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.blob();
      })
      .then((blob) => {
        if (!live) return;
        url = URL.createObjectURL(blob);
        // A metadata probe tells the panel whether the format can actually be played.
        probe = new Audio();
        probe.preload = 'metadata';
        probe.addEventListener('loadedmetadata', () => live && onLoad?.());
        probe.addEventListener('error', fail);
        probe.src = url;
        setSrc(url);
      })
      .catch(fail);
    return () => {
      live = false;
      if (probe) {
        probe.removeAttribute('src');
        probe.load();
      }
      if (url) URL.revokeObjectURL(url);
    };
    // onLoad/onError are callbacks from the panel; only a new file should reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.path]);

  if (failed) {
    return (
      <div className="text-muted-foreground flex h-full flex-col items-center justify-center p-4 text-center">
        <p className="text-sm">{t('previews.audio.cannotPreview')}</p>
        <p className="mt-1 text-xs opacity-70">{t('previews.audio.formatNotSupported')}</p>
      </div>
    );
  }

  if (!src) return null;
  return (
    <div className="flex h-full flex-col justify-center p-4">
      <AudioPlayer
        key={src}
        src={src}
        variant={file.size > WAVEFORM_MAX_BYTES ? 'bars' : 'waveform'}
      />
    </div>
  );
};

export default AudioPreview;
