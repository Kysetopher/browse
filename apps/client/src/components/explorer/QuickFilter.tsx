import React, { useRef, useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useWindowEvent } from '@/hooks/use-window-event';
import { type FileCollection, getAllCollections, isQuickFilter } from '@/lib/collections';
import { renderIcon } from '@/lib/utils';

interface QuickFilterProps {
  activeCollectionFilter?: FileCollection | null;
  onToggleCollectionFilter?: (collection: FileCollection) => void;
  onClearCollectionFilter?: () => void;
}

/** Quick-filter dropdown (built-in + user collections with no basePath). */
const QuickFilter = ({
  activeCollectionFilter,
  onToggleCollectionFilter,
  onClearCollectionFilter,
}: QuickFilterProps) => {
  const { t } = useTranslation();
  const [filterDropdownOpen, setFilterDropdownOpen] = useState(false);
  const [quickFilters, setQuickFilters] = useState<FileCollection[]>(() =>
    getAllCollections().filter(isQuickFilter),
  );
  const filterDropdownRef = useRef<HTMLDivElement>(null);

  // Load quick-filter collections and sync
  useWindowEvent('collections-changed', () =>
    setQuickFilters(getAllCollections().filter(isQuickFilter)),
  );

  // Close dropdown on outside click
  useEffect(() => {
    if (!filterDropdownOpen) return;
    const close = (e: MouseEvent) => {
      if (filterDropdownRef.current && !filterDropdownRef.current.contains(e.target as Node)) {
        setFilterDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [filterDropdownOpen]);

  return (
    <div ref={filterDropdownRef} style={{ position: 'relative' }} className="flex-shrink-0">
      <button
        onClick={() => setFilterDropdownOpen(!filterDropdownOpen)}
        className={`flex flex-shrink-0 items-center gap-1 rounded p-1 transition-colors ${
          activeCollectionFilter
            ? 'text-foreground'
            : 'hover:bg-hover text-text-dim hover:text-foreground'
        }`}
        style={
          activeCollectionFilter
            ? {
                backgroundColor: 'var(--color-selection)',
                border: '1px solid var(--color-border)',
              }
            : undefined
        }
        title={t('topBar.quickFilters')}
        aria-label={t('topBar.quickFilters')}
        aria-expanded={filterDropdownOpen}
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
        </svg>
        {activeCollectionFilter && (
          <span
            style={{
              fontSize: '11px',
              fontWeight: 500,
              maxWidth: '80px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {activeCollectionFilter.name}
          </span>
        )}
      </button>
      {filterDropdownOpen && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            zIndex: 9999,
            minWidth: '200px',
            maxHeight: '320px',
            overflowY: 'auto',
            borderRadius: '8px',
            backgroundColor: 'var(--color-surface-dim)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            border: '1px solid var(--color-border)',
            boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
            padding: '4px',
            marginTop: '4px',
            animation: 'fadeIn 100ms ease-out',
          }}
        >
          {quickFilters.map((col) => {
            const isActive = activeCollectionFilter?.id === col.id;
            return (
              <button
                key={col.id}
                className="flex w-full items-center rounded px-3 py-1.5 text-xs transition-colors"
                style={{
                  color: 'var(--color-foreground)',
                  backgroundColor: isActive ? 'var(--color-selection)' : 'transparent',
                  borderLeft: isActive
                    ? '3px solid var(--color-foreground)'
                    : '3px solid transparent',
                }}
                onMouseEnter={(e) => {
                  if (!isActive) {
                    (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--color-hover)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isActive) {
                    (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent';
                  }
                }}
                onClick={() => {
                  onToggleCollectionFilter?.(col);
                  setFilterDropdownOpen(false);
                }}
              >
                <span
                  style={{
                    marginRight: '8px',
                    fontSize: '14px',
                    display: 'inline-flex',
                    alignItems: 'center',
                  }}
                >
                  {renderIcon(col.icon, 14)}
                </span>
                <span style={{ flex: 1, textAlign: 'left' }}>{col.name}</span>
                {isActive && (
                  <span
                    style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      backgroundColor: 'var(--color-foreground)',
                      marginLeft: '8px',
                      flexShrink: 0,
                    }}
                  />
                )}
              </button>
            );
          })}
          {/* Divider + clear */}
          {activeCollectionFilter && (
            <>
              <div
                style={{
                  height: '1px',
                  backgroundColor: 'var(--color-border)',
                  margin: '4px 0',
                }}
              />
              <button
                className="flex w-full items-center rounded px-3 py-1.5 text-xs transition-colors"
                style={{ color: 'var(--color-text-dim)' }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--color-hover)';
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent';
                }}
                onClick={() => {
                  onClearCollectionFilter?.();
                  setFilterDropdownOpen(false);
                }}
              >
                <X size={12} style={{ marginRight: '8px' }} />
                {t('topBar.clearFilter')}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default QuickFilter;
