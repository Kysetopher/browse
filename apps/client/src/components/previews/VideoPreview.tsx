import React, { useEffect, useState, useRef, useCallback } from 'react';
import { PreviewProps } from '@/lib/preview-factory';
import { convertAssetUrl } from '@/lib/transport';
import { formatTime } from '@/lib/format-utils';
import { Button, Icon, Slider } from '@chris/ui';
import { PreviewBar, PreviewRoot, PreviewState } from './PreviewParts';

const VideoPreview = ({ file, onError, onLoad }: PreviewProps) => {
  const [videoError, setVideoError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [videoSrc, setVideoSrc] = useState<string>('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    // Reset states when file changes
    setLoading(true);
    setVideoError(false);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);

    // Convert file path to Tauri asset URL
    const assetUrl = convertAssetUrl(file.path);
    setVideoSrc(assetUrl);
  }, [file.path]);

  const handleLoadedData = useCallback(() => {
    const video = videoRef.current;
    if (video) {
      const dur = isNaN(video.duration) ? 0 : video.duration;
      setDuration(dur);
      setCurrentTime(video.currentTime);
    }
    setLoading(false);
    onLoad?.();
  }, [onLoad]);

  const handleError = useCallback(() => {
    setVideoError(true);
    setLoading(false);
    onError?.(new Error('Failed to load video'));
  }, [onError]);

  const handleTimeUpdate = useCallback(() => {
    const video = videoRef.current;
    if (video) {
      setCurrentTime(video.currentTime);
    }
  }, []);

  const handleEnded = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      video.play();
      setIsPlaying(true);
    } else {
      video.pause();
      setIsPlaying(false);
    }
  }, []);

  const handleProgressChange = useCallback((time: number) => {
    const video = videoRef.current;
    if (video) {
      video.currentTime = time;
      setCurrentTime(time);
    }
  }, []);

  const handleVolumeChange = useCallback((vol: number) => {
    const video = videoRef.current;
    if (video) {
      video.volume = vol;
      setVolume(vol);
    }
  }, []);

  const safeDuration = isNaN(duration) ? 0 : duration;

  return (
    <PreviewRoot>
      {loading && !videoError && <PreviewState loading title="Loading video…" />}
      {!videoError && (
        <>
          <div
            className={`flex min-h-0 flex-1 items-center justify-center overflow-hidden ${loading ? 'hidden' : ''}`}
          >
            <video
              ref={videoRef}
              src={videoSrc || undefined}
              preload="metadata"
              className="max-h-full max-w-full object-contain"
              onLoadedData={handleLoadedData}
              onError={handleError}
              onTimeUpdate={handleTimeUpdate}
              onEnded={handleEnded}
            />
          </div>
          {!loading && (
            <PreviewBar>
              <Button
                variant="ghost"
                size="icon"
                icon={isPlaying ? 'pause' : 'play'}
                onClick={togglePlay}
                title={isPlaying ? 'Pause' : 'Play'}
                aria-label={isPlaying ? 'Pause' : 'Play'}
              />
              <span className="tabular-nums">{formatTime(currentTime)}</span>
              <Slider
                value={currentTime}
                min={0}
                max={safeDuration}
                step={0.1}
                onChange={handleProgressChange}
                label="Position"
                className="flex-1"
              />
              <span className="tabular-nums">{formatTime(safeDuration)}</span>
              <Icon name={volume > 0 ? 'volume-2' : 'volume-x'} size="sm" />
              <Slider
                value={volume}
                min={0}
                max={1}
                step={0.1}
                onChange={handleVolumeChange}
                label="Volume"
                className="w-20"
              />
            </PreviewBar>
          )}
        </>
      )}
      {videoError && (
        <PreviewState title="Cannot preview video" detail="The video format may not be supported" />
      )}
    </PreviewRoot>
  );
};

export default React.memo(VideoPreview);
