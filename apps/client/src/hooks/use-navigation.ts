import { useCallback } from 'react';
import { TauriAPI } from '@/lib/tauri-api';
import { STORAGE_KEYS } from '@/lib/storage-keys';
import { PATH_SEPARATOR } from '@/lib/constants';
import type { TabItem } from '@/types/split-view';

interface UseNavigationDeps {
  currentPath: string;
  splitLayout: {
    navigate: (groupId: string, path: string, name: string) => void;
    navigateBack: (groupId: string) => void;
    navigateForward: (groupId: string) => void;
    addTab: (groupId: string, tab: TabItem, activate: boolean) => void;
    switchTab: (groupId: string, tabId: string) => void;
  };
  activeGroup: {
    id: string;
    tabs: TabItem[];
    activeTabId: string | null;
    pathHistory: string[];
    historyIndex: number;
  };
}

export const useNavigation = ({ currentPath, splitLayout, activeGroup }: UseNavigationDeps) => {
  const navigateWithHistory = useCallback(
    (newPath: string, _addToHistory: boolean = true) => {
      if (newPath === currentPath) return;

      splitLayout.navigate(activeGroup.id, newPath, newPath.split(/[/\\]/).pop() || newPath);

      if (!newPath.startsWith('xplorer://') && !newPath.startsWith('comparison://')) {
        TauriAPI.setSearchContext(newPath).catch((err) =>
          console.error('Failed to set search context:', err),
        );
        // Defer indexing so the folder renders first — prevents UI freezes
        setTimeout(() => {
          TauriAPI.indexDirectory(newPath).catch((err) =>
            console.error('Failed to index directory:', err),
          );
        }, 1000);
        // Watch the directory for FS changes so the search index auto-rebuilds.
        TauriAPI.startWatching(newPath).catch((err: unknown) =>
          console.warn('Failed to start search watcher:', err),
        );
        if (localStorage.getItem(STORAGE_KEYS.AUTO_WHITELIST_VISITED) !== 'false') {
          TauriAPI.addWhitelistedPath(newPath).catch((err) =>
            console.error('Failed to whitelist path:', err),
          );
        }
      }
    },
    [currentPath, splitLayout, activeGroup],
  );

  const navigateUp = useCallback(() => {
    if (currentPath === 'xplorer://home') return;
    if (currentPath.startsWith('/')) {
      const parts = currentPath.split('/').filter(Boolean);
      if (parts.length <= 1) return;
      const parentPath = `/${parts.slice(0, -1).join('/')}`;
      navigateWithHistory(parentPath);
      return;
    }
    const pathParts = currentPath.split(/[\\/]/).filter((p) => p);
    if (pathParts.length <= 1) return;
    const parentPath = pathParts.slice(0, -1).join(PATH_SEPARATOR) + PATH_SEPARATOR;
    navigateWithHistory(parentPath);
  }, [currentPath, navigateWithHistory]);

  const navigateToPath = useCallback(
    (path: string) => {
      navigateWithHistory(path);
    },
    [navigateWithHistory],
  );

  const navigateToHome = useCallback(() => {
    navigateWithHistory('xplorer://home');
  }, [navigateWithHistory]);

  const navigateFromHome = useCallback(
    (path: string) => {
      const tabId = path;
      const tabName = path.split(/[\\/]/).pop() || path;
      const newTab: TabItem = { id: tabId, name: tabName, path, type: 'folder' };
      splitLayout.addTab(activeGroup.id, newTab, true);
    },
    [splitLayout, activeGroup.id],
  );

  const navigateBackInHistory = useCallback(() => {
    splitLayout.navigateBack(activeGroup.id);
  }, [splitLayout, activeGroup.id]);

  const navigateForwardInHistory = useCallback(() => {
    splitLayout.navigateForward(activeGroup.id);
  }, [splitLayout, activeGroup.id]);

  const canNavigateBackInHistory = () =>
    activeGroup.historyIndex > 0 ||
    Boolean(activeGroup.tabs.find((t) => t.id === activeGroup.activeTabId)?.previousTab);
  const canNavigateForwardInHistory = () =>
    activeGroup.historyIndex < activeGroup.pathHistory.length - 1;

  return {
    navigateWithHistory,
    navigateUp,
    navigateToPath,
    navigateToHome,
    navigateFromHome,
    navigateBackInHistory,
    navigateForwardInHistory,
    canNavigateBackInHistory,
    canNavigateForwardInHistory,
  };
};
