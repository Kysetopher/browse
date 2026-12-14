import React, { useState, useEffect, useRef } from 'react';
import { Badge } from '@chris/ui';
import type { VimMode } from '@/hooks/use-vim-mode';

// ── Mode color mapping ───────────────────────────────────────────────────────

const MODE_COLORS: Record<VimMode, string> = {
  normal: 'var(--color-primary)',
  insert: 'var(--color-good)',
  visual: 'var(--color-primary)',
  command: 'var(--color-warn)',
};

const MODE_LABELS: Record<VimMode, string> = {
  normal: 'NORMAL',
  insert: 'INSERT',
  visual: 'VISUAL',
  command: 'COMMAND',
};

// ── Learning mode hints per mode ─────────────────────────────────────────────

const MODE_HINTS: Record<VimMode, string> = {
  normal: 'h/j/k/l=move  dd=delete  yy=yank  p=paste  /=search  :=command',
  insert: 'Esc=return to normal',
  visual: 'v=toggle  y=yank  d=delete  j/k=extend',
  command: ':w=save  :q=close  :e=edit',
};

// ── Props ────────────────────────────────────────────────────────────────────

interface VimModeIndicatorProps {
  mode: VimMode;
  pendingKeys: string;
  learningMode: boolean;
}

// ── Keyframe animation style (injected once) ────────────────────────────────

const PULSE_KEYFRAMES = `
@keyframes vim-mode-pulse {
  0% { opacity: 1; }
  50% { opacity: 0.85; }
  100% { opacity: 1; }
}
`;

let styleInjected = false;
const ensurePulseStyle = () => {
  if (styleInjected) return;
  styleInjected = true;
  const style = document.createElement('style');
  style.textContent = PULSE_KEYFRAMES;
  document.head.appendChild(style);
};

// ── Component ────────────────────────────────────────────────────────────────

const VimModeIndicator = React.memo(
  ({ mode, pendingKeys, learningMode }: VimModeIndicatorProps) => {
    const [isPulsing, setIsPulsing] = useState(false);
    const prevModeRef = useRef<VimMode>(mode);

    // Inject pulse keyframes on mount
    useEffect(() => {
      ensurePulseStyle();
    }, []);

    // Trigger pulse animation on mode change
    useEffect(() => {
      if (prevModeRef.current !== mode) {
        prevModeRef.current = mode;
        setIsPulsing(true);
        const timer = setTimeout(() => setIsPulsing(false), 300);
        return () => clearTimeout(timer);
      }
    }, [mode]);

    const color = MODE_COLORS[mode];
    const label = MODE_LABELS[mode];

    return (
      <div className="relative inline-flex items-center gap-1.5" title={`Vim mode: ${label}`}>
        {/* Learning mode hints (shown above) */}
        {learningMode && (
          <div
            aria-hidden="true"
            className="bg-surface-dim border-border text-muted-foreground pointer-events-none absolute bottom-full left-0 z-50 mb-1.5 border px-2 py-1 font-mono text-[10px] whitespace-nowrap"
            style={{ boxShadow: 'var(--shadow-popup)' }}
          >
            {MODE_HINTS[mode]}
          </div>
        )}

        {/* Mode: a Badge in the mode's colour (pulses briefly when it changes) */}
        <Badge
          color={color}
          variant="outline"
          role="status"
          aria-label={`Vim mode: ${label}`}
          aria-live="polite"
          media={
            <span aria-hidden="true" className="size-1.5 shrink-0" style={{ background: color }} />
          }
          className="font-mono font-bold tracking-wider"
          style={{ animation: isPulsing ? 'vim-mode-pulse 0.3s ease-out' : 'none' }}
        >
          {label}
        </Badge>

        {/* Pending key sequence */}
        {pendingKeys && (
          <Badge
            variant="outline"
            className="font-mono"
            title={`Pending keys: ${pendingKeys}_`}
            aria-label={`Pending key sequence: ${pendingKeys}`}
          >
            {pendingKeys}_
          </Badge>
        )}
      </div>
    );
  },
);

export default VimModeIndicator;
