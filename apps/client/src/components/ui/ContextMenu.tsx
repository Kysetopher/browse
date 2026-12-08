import React, { useState } from 'react';
import { PointMenu, type MenuItem } from '@chris/ui';
import { FileEntry } from '@/lib/tauri-api';

export interface ContextMenuItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  shortcut?: string;
  disabled?: boolean;
  separator?: boolean;
  submenu?: ContextMenuItem[];
  action?: () => void;
  visible?: boolean;
}

export interface ContextMenuProps {
  isOpen: boolean;
  x: number;
  y: number;
  onClose: () => void;
  file?: FileEntry;
  selectedFiles?: Set<string>;
  items: ContextMenuItem[];
}

/** Maps browse's item shape onto the shared menu's (action -> onSelect, recursively). */
const toMenuItems = (items: ContextMenuItem[]): MenuItem[] =>
  items.map((item) => ({
    id: item.id,
    label: item.label,
    icon: item.icon,
    shortcut: item.shortcut,
    disabled: item.disabled,
    separator: item.separator,
    visible: item.visible,
    submenu: item.submenu ? toMenuItems(item.submenu) : undefined,
    onSelect: () => {
      try {
        item.action?.();
      } catch (err) {
        console.error(`Context menu action "${item.label}" failed:`, err);
      }
    },
  }));

const ContextMenu = ({ isOpen, x, y, onClose, items }: ContextMenuProps) => {
  if (!isOpen) return null;
  return <PointMenu at={{ x, y }} items={toMenuItems(items)} onClose={onClose} />;
};

// Context menu hook for easier usage
export const useContextMenu = () => {
  const [contextMenu, setContextMenu] = useState<{
    isOpen: boolean;
    x: number;
    y: number;
    file?: FileEntry;
    selectedFiles?: Set<string>;
  }>({
    isOpen: false,
    x: 0,
    y: 0,
  });

  const openContextMenu = (
    event: React.MouseEvent,
    file?: FileEntry,
    selectedFiles?: Set<string>,
  ) => {
    event.preventDefault();
    event.stopPropagation();

    setContextMenu({
      isOpen: true,
      x: event.clientX,
      y: event.clientY,
      file,
      selectedFiles,
    });
  };

  const closeContextMenu = () => {
    setContextMenu((prev) => ({ ...prev, isOpen: false }));
  };

  return {
    contextMenu,
    openContextMenu,
    closeContextMenu,
  };
};

export default ContextMenu;
