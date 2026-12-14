import type { IconName } from '@chris/ui';
import type { TabItem } from '@/types/split-view';

/** The icon (a Lucide name, for the library's Icon) for a given tab type. */
export const getTabIcon = (tab: TabItem): IconName => {
  switch (tab.type) {
    case 'editor':
      return 'file-code';
    case 'comparison':
      return 'git-compare-arrows';
    case 'folder':
      return 'folder-closed';
    default:
      return 'file';
  }
};
