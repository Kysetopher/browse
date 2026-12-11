import React, { useState, useEffect } from 'react';
import { Icon, NavItem, PointMenu, SidebarSection, iconNames, type IconName } from '@chris/ui';
import ResizeGrip from './ResizeGrip';
import {
  getAllCollections,
  deleteCollection,
  isSmartFolder,
  type FileCollection,
} from '@/lib/collections';
import { useWindowEvent } from '@/hooks/use-window-event';
import { useTranslation } from 'react-i18next';

interface SidebarCollectionsProps {
  currentPath: string;
  navigateToPath: (path: string) => void;
  activeCollectionFilter?: FileCollection | null;
  onToggleCollectionFilter?: (collection: FileCollection) => void;
  onCreateCollection?: () => void;
  onEditCollection?: (collection: FileCollection) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  sectionHeight: number | undefined;
  onResizeStart: (sectionId: string, e: React.MouseEvent) => void;
}

const ICONS = new Set<string>(iconNames);

/** A collection's icon is stored as a Lucide component name ("FileText"); the shared Icon wants "file-text". */
const collectionIcon = (name: string): IconName => {
  const kebab = name.replace(/(?<!^)(?=[A-Z0-9])/g, '-').toLowerCase();
  return (ICONS.has(kebab) ? kebab : 'folder') as IconName;
};

/** Saved filters in the sidebar: a quick filter narrows the current folder, a smart folder opens its own view. */
const SidebarCollections = ({
  currentPath,
  navigateToPath,
  activeCollectionFilter,
  onToggleCollectionFilter,
  onCreateCollection,
  onEditCollection,
  collapsed,
  onToggleCollapsed,
  sectionHeight,
  onResizeStart,
}: SidebarCollectionsProps) => {
  const { t } = useTranslation();
  const [collections, setCollections] = useState<FileCollection[]>([]);
  const [menu, setMenu] = useState<{ x: number; y: number; collection: FileCollection } | null>(
    null,
  );

  useEffect(() => {
    setCollections(getAllCollections());
  }, []);

  useWindowEvent('collections-changed', () => setCollections(getAllCollections()));

  return (
    <>
      <SidebarSection
        divider
        title={t('sidebar.collections')}
        collapsible
        open={!collapsed}
        onOpenChange={onToggleCollapsed}
        role="region"
        aria-label="Collections"
        data-sidebar-section="collections"
        action={
          onCreateCollection ? (
            <button
              type="button"
              onClick={onCreateCollection}
              className="text-text-dim hover:text-foreground p-0.5 transition-colors"
              title="Create new collection"
              aria-label="Create new collection"
            >
              <Icon name="plus" size="sm" />
            </button>
          ) : undefined
        }
        bodyClassName="overflow-y-auto pb-1"
        bodyStyle={sectionHeight ? { maxHeight: sectionHeight } : undefined}
        footer={<ResizeGrip onMouseDown={(e) => onResizeStart('collections', e)} />}
      >
        {collections.length === 0 ? (
          <p className="text-muted-foreground px-2 py-1 text-xs">{t('sidebar.noCollections')}</p>
        ) : (
          collections.map((col) => {
            const smartFolder = isSmartFolder(col);
            const isActive = smartFolder
              ? currentPath === `collection://${col.id}`
              : activeCollectionFilter?.id === col.id;
            const filters = `${col.filters.length} filter${col.filters.length !== 1 ? 's' : ''}`;
            return (
              <NavItem
                key={col.id}
                icon={collectionIcon(col.icon)}
                active={isActive}
                count={smartFolder ? col.filters.length : undefined}
                aria-pressed={smartFolder ? undefined : isActive}
                title={`${col.name} - ${filters}${smartFolder ? ' (smart folder)' : ' (quick filter)'}`}
                onClick={() => {
                  if (smartFolder) navigateToPath(`collection://${col.id}`);
                  else onToggleCollectionFilter?.(col);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!col.builtin) setMenu({ x: e.clientX, y: e.clientY, collection: col });
                }}
              >
                {col.name}
              </NavItem>
            );
          })
        )}
      </SidebarSection>

      {menu && (
        <PointMenu
          at={{ x: menu.x, y: menu.y }}
          onClose={() => setMenu(null)}
          items={[
            {
              id: 'edit',
              label: 'Edit',
              icon: 'pencil',
              visible: !!onEditCollection,
              onSelect: () => onEditCollection?.(menu.collection),
            },
            {
              id: 'delete',
              label: 'Delete',
              icon: 'trash-2',
              onSelect: () => deleteCollection(menu.collection.id),
            },
          ]}
        />
      )}
    </>
  );
};

export default SidebarCollections;
