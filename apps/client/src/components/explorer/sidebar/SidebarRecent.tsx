import React, { useState, useEffect } from 'react';
import { NavItem, SidebarSection } from '@chris/ui';
import ResizeGrip from './ResizeGrip';
import { TauriAPI, RecentFile } from '@/lib/tauri-api';
import { useWindowEvent } from '@/hooks/use-window-event';

interface SidebarRecentProps {
  navigateToPath: (path: string) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  sectionHeight: number | undefined;
  onResizeStart: (sectionId: string, e: React.MouseEvent) => void;
}

const SidebarRecent = ({
  navigateToPath,
  collapsed,
  onToggleCollapsed,
  sectionHeight,
  onResizeStart,
}: SidebarRecentProps) => {
  const [recentFiles, setRecentFiles] = useState<RecentFile[]>([]);

  const loadRecent = () => {
    TauriAPI.getRecentFiles(10)
      .then((files) => setRecentFiles(files))
      .catch((error) => console.error('Failed to load recent files:', error));
  };

  useEffect(() => {
    loadRecent();
  }, []);

  useWindowEvent('recent-files-changed', loadRecent);

  return (
    <SidebarSection
      divider
      title="Recent"
      icon="clock"
      collapsible
      open={!collapsed}
      onOpenChange={onToggleCollapsed}
      role="region"
      aria-label="Recent files"
      data-sidebar-section="recent"
      bodyClassName="overflow-y-auto pb-1"
      bodyStyle={sectionHeight ? { maxHeight: sectionHeight } : undefined}
      footer={<ResizeGrip onMouseDown={(e) => onResizeStart('recent', e)} />}
    >
      {recentFiles.length === 0 ? (
        <p className="text-muted-foreground px-2 py-1 text-xs">No recent files</p>
      ) : (
        recentFiles.map((rf) => (
          <NavItem
            key={rf.path}
            icon={rf.file_type === 'folder' ? 'folder' : 'file'}
            onClick={() => {
              if (rf.file_type === 'folder') {
                navigateToPath(rf.path);
              } else {
                const sep = rf.path.includes('/') ? '/' : '\\';
                const parts = rf.path.split(sep);
                parts.pop();
                const parentDir = parts.join(sep);
                if (parentDir) navigateToPath(parentDir);
              }
            }}
            title={rf.path}
          >
            {rf.name}
          </NavItem>
        ))
      )}
    </SidebarSection>
  );
};

export default SidebarRecent;
