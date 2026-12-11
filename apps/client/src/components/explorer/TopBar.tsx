import React, { forwardRef } from 'react';
import { X } from 'lucide-react';
import type { TabItem } from '@/types/split-view';
import { useTranslation } from 'react-i18next';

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
      if (!hasMultiTabSelection || crossTabTotalCount <= 0) return null;
      return (
        <div data-tour={dataTour} className="bg-surface-dim border-border flex-none border-b">
          {/* browse: no title bar (Hyprland's tabs hold the window; no window buttons) */}
          {/* Cross-tab selection floating action bar */}
          {hasMultiTabSelection && crossTabTotalCount > 0 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '4px 12px',
                background:
                  'color-mix(in srgb, var(--color-foreground) 12%, var(--color-surface-dim))',
                borderTop:
                  '1px solid color-mix(in srgb, var(--color-foreground) 25%, var(--color-border))',
                fontSize: 12,
                color: 'var(--color-foreground)',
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
                  background: 'var(--color-foreground)',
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

              <span style={{ color: 'var(--color-text-dim)', fontSize: 11 }}>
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
                    border: '1px solid var(--color-foreground)',
                    background: 'var(--color-foreground)',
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
                    border: '1px solid var(--color-border)',
                    background: 'var(--color-hover)',
                    color: 'var(--color-text-dim)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    transition: 'background 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLElement).style.background = 'var(--color-surface-dim)';
                    (e.currentTarget as HTMLElement).style.color = 'var(--color-foreground)';
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLElement).style.background = 'var(--color-hover)';
                    (e.currentTarget as HTMLElement).style.color = 'var(--color-text-dim)';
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
