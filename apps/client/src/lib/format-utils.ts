/**
 * Format a number of seconds into a "M:SS" display string.
 * Shared by AudioPreview and VideoPreview.
 */
export const formatTime = (seconds: number): string => {
  if (isNaN(seconds) || !isFinite(seconds)) return '0:00';
  const totalSeconds = Math.floor(seconds);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

/**
 * Return Tailwind classes for a color-coded file-size badge.
 * Shared by DuplicateFinderPanel and RecommendationsPanel.
 */
export const sizeBadgeColor = (bytes: number): string => {
  if (bytes >= 1024 * 1024 * 100) return 'bg-bad/20 text-bad border-bad/30';
  if (bytes >= 1024 * 1024 * 10) {
    return 'bg-muted-foreground/20 text-muted-foreground border-muted-foreground/30';
  }
  if (bytes >= 1024 * 1024) {
    return 'bg-muted-foreground/20 text-muted-foreground border-muted-foreground/30';
  }
  if (bytes >= 1024 * 100) return 'bg-selection/20 text-foreground border-foreground/30';
  return 'bg-surface-dim text-muted-foreground border-border';
};
