import React, { forwardRef } from 'react';
import type { TabItem } from '@/types/split-view';
import { useTranslation } from 'react-i18next';
import { Button } from '@chris/ui';

export interface TopBarHandle {
  // Retained for API compatibility — search now lives in the sidebar
}
interface TopBarProps {
  leftSidebarCollapsed: boolean;
  setLeftSidebarCollapsed: (collapsed: boolean) => void;
  // Tabs
  tabs?: TabItem[];
  activeTabId?: string;
  onSwitchTab?: (tabId: string) => void;
  onCloseTab?: (tabId: string) => void;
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
        crossTabTotalCount = 0,
        crossTabTabCount = 0,
        hasMultiTabSelection = false,
        onOpenBatchActions,
        onClearCrossTabSelection,
      },
      _ref,
    ) => {
      const { t } = useTranslation();
      if (!hasMultiTabSelection || crossTabTotalCount <= 0) return null;
      return (
        <div className="bg-surface-dim border-border flex-none border-b">
          {/* browse: no title bar (Hyprland's tabs hold the window; no window buttons) */}
          {/* Cross-tab selection floating action bar */}
          {hasMultiTabSelection && crossTabTotalCount > 0 && (
            <div
              className="text-foreground flex items-center gap-2 px-3 py-1 text-sm"
              style={{
                background:
                  'color-mix(in srgb, var(--color-foreground) 12%, var(--color-surface-dim))',
                borderTop:
                  '1px solid color-mix(in srgb, var(--color-foreground) 25%, var(--color-border))',
              }}
            >
              {/* Selection badge */}
              <span className="bg-foreground text-primary-foreground inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold">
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

              <span className="text-muted-foreground text-xs">{t('topBar.crossTabHint')}</span>

              {/* Spacer */}
              <div className="flex-1" />

              {/* Batch Actions button */}
              {onOpenBatchActions && (
                <button
                  onClick={onOpenBatchActions}
                  className="border-foreground bg-foreground text-primary-foreground flex cursor-pointer items-center gap-1 border px-2.5 py-1 text-xs font-medium"
                  style={{ transition: 'opacity 0.15s ease' }}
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
                <Button
                  variant="ghost"
                  icon="x"
                  onClick={onClearCrossTabSelection}
                  title={t('topBar.clearSelectionDesc')}
                >
                  {t('topBar.clearSelection')}
                </Button>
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
