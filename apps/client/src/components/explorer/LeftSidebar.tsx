import React, { useState, useRef, useImperativeHandle, forwardRef } from 'react';
import { ResizableSidebar } from '@chris/ui';
import { FileEntry } from '@/lib/tauri-api';
import SearchResultsPanel, {
  type SearchResultsPanelHandle,
} from '@/components/explorer/SearchResultsPanel';
import { type FileCollection } from '@/lib/collections';
import { useSidebarResize } from '@/hooks/use-sidebar-resize';
import SidebarQuickAccess from '@/components/explorer/sidebar/SidebarQuickAccess';
import SidebarRecent from '@/components/explorer/sidebar/SidebarRecent';
import SidebarDrives from '@/components/explorer/sidebar/SidebarDrives';
import SidebarFileTree from '@/components/explorer/sidebar/SidebarFileTree';

export interface LeftSidebarHandle {
  focusSearch: () => void;
}

interface LeftSidebarProps {
  currentPath: string;
  navigateToPath: (path: string) => void;
  handleFileClick: (file: FileEntry) => void;
  handleFileRightClick?: (file: FileEntry, event: React.MouseEvent) => void;
  handleFileOpen?: (file: FileEntry) => void;
  getFileIcon: (file: FileEntry) => React.ReactNode;
  width: number;
  onWidthChange: (width: number) => void;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  onCreateCollection?: () => void;
  onEditCollection?: (collection: FileCollection) => void;
  // Active collection filter (collection applied as filter on current directory)
  activeCollectionFilter?: FileCollection | null;
  onToggleCollectionFilter?: (collection: FileCollection) => void;
  'data-tour'?: string;
}

const LeftSidebar = forwardRef<LeftSidebarHandle, LeftSidebarProps>(function LeftSidebar(
  {
    currentPath,
    navigateToPath,
    handleFileClick,
    handleFileRightClick,
    handleFileOpen,
    getFileIcon,
    width,
    onWidthChange,
    collapsed,
    onCollapsedChange,
    'data-tour': dataTour,
  },
  ref,
) {
  const searchPanelRef = useRef<SearchResultsPanelHandle>(null);
  // True while the search box has a query: the results replace the explorer sections.
  const [searching, setSearching] = useState(false);

  useImperativeHandle(ref, () => ({
    focusSearch: () => searchPanelRef.current?.focus(),
  }));

  // ─── Section collapsed state + resize ─────────────────────────────────
  const { sectionCollapsed, sectionHeights, toggleSection, onResizeStart } = useSidebarResize();

  return (
    <ResizableSidebar
      width={width}
      onWidthChange={onWidthChange}
      collapsed={collapsed}
      onCollapsedChange={onCollapsedChange}
      min={180}
      max={480}
      sidebarProps={
        {
          role: 'navigation',
          'aria-label': 'File explorer sidebar',
          'data-tour': dataTour,
        } as never
      }
    >
      {/* Search bar (always at the top); with a query, its results fill the sidebar */}
      <SearchResultsPanel
        ref={searchPanelRef}
        basePath={currentPath}
        navigateToPath={navigateToPath}
        onFileSelect={handleFileClick}
        onFileOpen={handleFileOpen}
        onActiveChange={setSearching}
      />

      {/* Explorer content */}
      {!searching && (
        <>
          <SidebarQuickAccess currentPath={currentPath} navigateToPath={navigateToPath} />

          <SidebarRecent
            navigateToPath={navigateToPath}
            collapsed={sectionCollapsed.recent}
            onToggleCollapsed={() => toggleSection('recent')}
            sectionHeight={sectionHeights.recent}
            onResizeStart={onResizeStart}
          />

          <SidebarDrives
            navigateToPath={navigateToPath}
            collapsed={sectionCollapsed.drives}
            onToggleCollapsed={() => toggleSection('drives')}
            sectionHeight={sectionHeights.drives}
            onResizeStart={onResizeStart}
          />

          <SidebarFileTree
            currentPath={currentPath}
            navigateToPath={navigateToPath}
            handleFileClick={handleFileClick}
            handleFileRightClick={handleFileRightClick}
            getFileIcon={getFileIcon}
            collapsed={sectionCollapsed.fileTree}
            onToggleCollapsed={() => toggleSection('fileTree')}
          />
        </>
      )}
    </ResizableSidebar>
  );
});

export default LeftSidebar;
