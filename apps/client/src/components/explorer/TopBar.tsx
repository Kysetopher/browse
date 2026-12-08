import React, { forwardRef } from 'react';
import { X, ChevronUp } from 'lucide-react';
import { ROOT_PATH } from '@/lib/constants';
import type { TabItem } from '@/types/split-view';
import { useTranslation } from 'react-i18next';

export interface TopBarHandle {
  // Retained for API compatibility — search now lives in the sidebar
}
interface TopBarProps {
  leftSidebarCollapsed: boolean;
  setLeftSidebarCollapsed: (collapsed: boolean) => void;
  currentPath: string;
  // Navigation
  navigateUp?: () => void;
  navigateBackInHistory?: () => void;
  navigateForwardInHistory?: () => void;
  canNavigateBackInHistory?: () => boolean;
  canNavigateForwardInHistory?: () => boolean;
  // Tabs
  tabs?: TabItem[];
  activeTabId?: string;
  onSwitchTab?: (tabId: string) => void;
  onCloseTab?: (tabId: string) => void;
  'data-tour'?: string;
  // Cross-tab selection
  crossTabTotalCount?: number;
  crossTabTabCount?: number;
  hasMultiTabSelection?: boolean;
  onOpenBatchActions?: () => void;
  onClearCrossTabSelection?: () => void;
}

const TopBar = React.memo(
  forwardRef<TopBarHandle, TopBarProps>(
    (
      {
        currentPath,
        navigateUp,
        navigateBackInHistory,
        navigateForwardInHistory,
        canNavigateBackInHistory,
        canNavigateForwardInHistory,
        'data-tour': dataTour,
        crossTabTotalCount = 0,
        crossTabTabCount = 0,
        hasMultiTabSelection = false,
        onOpenBatchActions,
        onClearCrossTabSelection,
      },
      _ref,
    ) => {
      const { t } = useTranslation();
      return (
        <div data-tour={dataTour} className="bg-xp-surface border-xp-border flex-none border-b">
          {/* browse: no title bar (Hyprland's tabs hold the window; no window buttons) */}
          {/* Row 2: Nav buttons + Tabs + Split controls */}
          <div className="flex items-center gap-0.5 px-2">
            {/* Nav buttons */}
            {navigateBackInHistory && (
              <button
                onClick={navigateBackInHistory}
                disabled={!canNavigateBackInHistory?.()}
                className="hover:bg-xp-surface-light flex-shrink-0 rounded p-1 transition-colors disabled:opacity-30"
                title={t('topBar.goBack')}
                aria-label={t('topBar.goBack')}
              >
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            )}
            {navigateForwardInHistory && (
              <button
                onClick={navigateForwardInHistory}
                disabled={!canNavigateForwardInHistory?.()}
                className="hover:bg-xp-surface-light flex-shrink-0 rounded p-1 transition-colors disabled:opacity-30"
                title={t('topBar.goForward')}
                aria-label={t('topBar.goForward')}
              >
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            )}
            {navigateUp && (
              <button
                onClick={navigateUp}
                disabled={currentPath === ROOT_PATH}
                className="hover:bg-xp-surface-light flex-shrink-0 rounded p-1 transition-colors disabled:opacity-30"
                title={t('topBar.goUp')}
                aria-label={t('topBar.goUp')}
              >
                <ChevronUp size={16} />
              </button>
            )}
            {/* Separator */}
            <div className="bg-xp-border mx-0.5 h-5 w-px flex-shrink-0" />

            {/* browse: no tab chips (one view per window) */}
            <div className="flex-1" />
          </div>

          {/* Cross-tab selection floating action bar */}
          {hasMultiTabSelection && crossTabTotalCount > 0 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '4px 12px',
                background: 'color-mix(in srgb, var(--xp-blue) 12%, var(--xp-surface))',
                borderTop: '1px solid color-mix(in srgb, var(--xp-blue) 25%, var(--xp-border))',
                fontSize: 12,
                color: 'var(--xp-text)',
              }}
            >
              {/* Selection badge */}
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '2px 8px',
                  borderRadius: 10,
                  background: 'var(--xp-blue)',
                  color: 'var(--color-primary-foreground)',
                  fontSize: 11,
                  fontWeight: 600,
                }}
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="9 11 12 14 22 4" />
                  <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                </svg>
                {crossTabTotalCount !== 1 || crossTabTabCount !== 1
                  ? t('topBar.crossTabSelectionPlural', {
                      fileCount: crossTabTotalCount,
                      tabCount: crossTabTabCount,
                    })
                  : t('topBar.crossTabSelection', {
                      fileCount: crossTabTotalCount,
                      tabCount: crossTabTabCount,
                    })}
              </span>

              <span style={{ color: 'var(--xp-text-muted)', fontSize: 11 }}>
                {t('topBar.crossTabHint')}
              </span>

              {/* Spacer */}
              <div style={{ flex: 1 }} />

              {/* Batch Actions button */}
              {onOpenBatchActions && (
                <button
                  onClick={onOpenBatchActions}
                  style={{
                    padding: '3px 10px',
                    fontSize: 11,
                    fontWeight: 500,
                    borderRadius: 5,
                    border: '1px solid var(--xp-blue)',
                    background: 'var(--xp-blue)',
                    color: 'var(--color-primary-foreground)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    transition: 'opacity 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLElement).style.opacity = '0.85';
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLElement).style.opacity = '1';
                  }}
                  title={t('topBar.batchActionsDesc')}
                >
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <line x1="3" y1="9" x2="21" y2="9" />
                    <line x1="9" y1="21" x2="9" y2="9" />
                  </svg>
                  {t('topBar.batchActions')}
                </button>
              )}

              {/* Clear Selection button */}
              {onClearCrossTabSelection && (
                <button
                  onClick={onClearCrossTabSelection}
                  style={{
                    padding: '3px 10px',
                    fontSize: 11,
                    fontWeight: 500,
                    borderRadius: 5,
                    border: '1px solid var(--xp-border)',
                    background: 'var(--xp-surface-light)',
                    color: 'var(--xp-text-muted)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    transition: 'background 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLElement).style.background = 'var(--xp-surface)';
                    (e.currentTarget as HTMLElement).style.color = 'var(--xp-text)';
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLElement).style.background = 'var(--xp-surface-light)';
                    (e.currentTarget as HTMLElement).style.color = 'var(--xp-text-muted)';
                  }}
                  title={t('topBar.clearSelectionDesc')}
                >
                  <X size={12} />
                  {t('topBar.clearSelection')}
                </button>
              )}
            </div>
          )}
        </div>
      );
    },
  ),
);
TopBar.displayName = 'TopBar';
export default TopBar;
