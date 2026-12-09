import { useState, useCallback } from 'react';
import { STORAGE_KEYS } from '@/lib/storage-keys';
import type { SortField } from '@/lib/utils';

// ── Helpers for persisting UI state to localStorage ──────────────────────────
const UI_STATE_KEY = STORAGE_KEYS.UI_STATE;

const loadUiState = <T>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(UI_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed === 'object' && parsed !== null && key in parsed) return parsed[key] as T;
    }
  } catch (e) {
    console.warn('Failed to parse stored UI state:', e);
  }
  return fallback;
};

// ── Types ────────────────────────────────────────────────────────────────────

export interface LayoutState {
  // Panel collapse states
  leftSidebarCollapsed: boolean;
  setLeftSidebarCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  rightSidebarCollapsed: boolean;
  setRightSidebarCollapsed: React.Dispatch<React.SetStateAction<boolean>>;

  // Panel sizes
  leftSidebarWidth: number;
  setLeftSidebarWidth: React.Dispatch<React.SetStateAction<number>>;
  rightSidebarWidth: number;
  setRightSidebarWidth: React.Dispatch<React.SetStateAction<number>>;

  // Resize handlers
  handleLeftResize: (delta: number) => void;
  handleRightResize: (delta: number) => void;

  // Panel tabs
  rightPanelTab: string;
  setRightPanelTab: React.Dispatch<React.SetStateAction<string>>;

  // Search panel

  // View mode
  viewMode: string;
  setViewMode: React.Dispatch<React.SetStateAction<string>>;

  // Sorting
  sortBy: SortField;
  setSortBy: React.Dispatch<React.SetStateAction<SortField>>;
  sortOrder: 'asc' | 'desc';
  setSortOrder: React.Dispatch<React.SetStateAction<'asc' | 'desc'>>;
}

// ── Hook ─────────────────────────────────────────────────────────────────────

export const useLayoutState = (): LayoutState => {
  // Panel collapse states
  const [leftSidebarCollapsed, setLeftSidebarCollapsed] = useState(() =>
    loadUiState('leftSidebarCollapsed', false),
  );
  const [rightSidebarCollapsed, setRightSidebarCollapsed] = useState(() =>
    loadUiState('rightSidebarCollapsed', false),
  );

  // Panel tabs
  const [rightPanelTab, setRightPanelTab] = useState<string>(() =>
    loadUiState('rightPanelTab', 'preview'),
  );
  // Search panel

  // Panel sizes
  const [leftSidebarWidth, setLeftSidebarWidth] = useState(() =>
    loadUiState('leftSidebarWidth', 256),
  );
  const [rightSidebarWidth, setRightSidebarWidth] = useState(() =>
    loadUiState('rightSidebarWidth', 320),
  );

  // Resize handlers
  const handleLeftResize = useCallback((delta: number) => {
    setLeftSidebarWidth((w) => Math.min(480, Math.max(180, w + delta)));
  }, []);
  const handleRightResize = useCallback((delta: number) => {
    setRightSidebarWidth((w) => Math.min(560, Math.max(240, w - delta)));
  }, []);

  // View mode
  const [viewMode, setViewMode] = useState<string>(() => loadUiState('viewMode', 'medium'));

  // Sorting
  const [sortBy, setSortBy] = useState<SortField>(() => loadUiState<SortField>('sortBy', 'name'));
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>(() => loadUiState('sortOrder', 'asc'));

  return {
    leftSidebarCollapsed,
    setLeftSidebarCollapsed,
    rightSidebarCollapsed,
    setRightSidebarCollapsed,
    leftSidebarWidth,
    setLeftSidebarWidth,
    rightSidebarWidth,
    setRightSidebarWidth,
    handleLeftResize,
    handleRightResize,
    rightPanelTab,
    setRightPanelTab,
    viewMode,
    setViewMode,
    sortBy,
    setSortBy,
    sortOrder,
    setSortOrder,
  };
};
