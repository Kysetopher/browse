import React, { useEffect, useState, useRef, useCallback } from 'react';
import { PreviewProps } from '@/lib/preview-factory';
import { convertAssetUrl } from '@/lib/transport';
import { formatTime } from '@/lib/format-utils';
import { Button, Icon, Slider } from '@chris/ui';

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
    <div className="flex h-full flex-col">
      {loading && (
        <div className="bg-surface-dim border-border flex flex-1 items-center justify-center rounded border">
          <div className="text-muted-foreground text-center">
            <div className="animate-pulse">
              <div className="bg-surface mx-auto mb-2 h-16 w-16 rounded" />
              <p className="text-xs">Loading video...</p>
            </div>
          </div>
        </div>
      )}
      {!videoError && (
        <>
          <div
            className={`flex flex-1 items-center justify-center overflow-hidden bg-black ${loading ? 'hidden' : ''}`}
          >
            <video
              ref={videoRef}
              src={videoSrc}
              preload="metadata"
              className="max-h-full max-w-full object-contain"
              onLoadedData={handleLoadedData}
              onError={handleError}
              onTimeUpdate={handleTimeUpdate}
              onEnded={handleEnded}
            />
          </div>
          {/* Custom Controls */}
          {!loading && (
            <div className="bg-surface-dim border-border space-y-2 border-t px-3 py-2">
              {/* Progress bar */}
              <div className="text-foreground flex items-center space-x-2 text-xs">
                <span>{formatTime(currentTime)}</span>
                <Slider
                  value={currentTime}
                  min={0}
                  max={safeDuration}
                  step={0.1}
                  onChange={handleProgressChange}
                  label="Position"
                  className="flex-1"
                />
                <span>{formatTime(safeDuration)}</span>
              </div>
              {/* Play/Pause + Volume */}
              <div className="flex items-center justify-between">
                <Button
                  variant="ghost"
                  size="icon"
                  icon={isPlaying ? 'pause' : 'play'}
                  onClick={togglePlay}
                  title={isPlaying ? 'Pause' : 'Play'}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                />
                <div className="flex items-center space-x-1">
                  <Icon
                    name={volume > 0 ? 'volume-2' : 'volume-x'}
                    size="sm"
                    className="text-foreground"
                  />
                  <Slider
                    value={volume}
                    min={0}
                    max={1}
                    step={0.1}
                    onChange={handleVolumeChange}
                    label="Volume"
                    className="w-20"
                  />
                </div>
              </div>
            </div>
          )}
        </>
      )}
      {videoError && (
        <div className="bg-surface-dim border-border flex flex-1 items-center justify-center rounded border">
          <div className="text-muted-foreground text-center">
            <Icon name="circle-alert" className="mx-auto mb-2 size-12" />
            <p className="text-sm">Cannot preview video</p>
            <p className="mt-1 text-xs opacity-70">The video format may not be supported</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default React.memo(VideoPreview);
