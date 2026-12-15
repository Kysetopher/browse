import { Icon, type IconName } from '@chris/ui';
import React from 'react';
import i18n from '@/i18n';
import { FileEntry, TauriAPI } from '@/lib/tauri-api';
import { ContextMenuItem } from '@/components/ui/ContextMenu';
import { PATH_SEPARATOR } from '@/lib/constants';
import { isEditableFile } from '@/lib/editable-files';
import { defaultPreviewFactory } from '@/lib/preview-factory';
import { toast } from '@/hooks/use-toast';
import { getRecentEntries, type ClipboardEntry } from '@/hooks/use-clipboard-history';
import type { SortField } from '@/lib/utils';
import { shouldShowMenuItem } from '@/lib/context-menu-rules';
export type { ContextMenuItem } from '@/components/ui/ContextMenu';

// Helper to create a context menu icon element
const mi = (name: IconName): React.ReactNode =>
  React.createElement(Icon, { name, size: 'sm', className: 'inline-block' });

export interface ContextMenuAction {
  openInNewTab: (file: FileEntry) => void;
  openFile: (file: FileEntry) => void;
  copy: (files: FileEntry[]) => void;
  cut: (files: FileEntry[]) => void;
  paste: (targetPath: string) => void;
  delete: (files: FileEntry[]) => void;
  rename: (file: FileEntry) => void;
  createFolder: (parentPath: string) => void;
  createFile: (parentPath: string) => void;
  properties: (file: FileEntry) => void;
  refresh: () => void;
  selectAll: () => void;
  invertSelection: () => void;
  openAdvancedSelection: () => void;
  copyPath: (file: FileEntry) => void;
  openInTerminal: (path: string) => void;
  openRecycleBin: () => void;
  openWith: (file: FileEntry) => void;
  compressTo: (files: FileEntry[]) => void;
  extractHere: (file: FileEntry) => void;
  compareFiles: (file1: FileEntry, file2?: FileEntry) => void;
  markForComparison: (file: FileEntry) => void;
  bulkRename: (files: FileEntry[]) => void;
  manageTags: (file: FileEntry) => void;
  openFileDetails: (file: FileEntry, tab?: 'notes' | 'annotations' | 'metadata') => void;
  calculateFolderSize?: (file: FileEntry) => void;
  openInEditor: (file: FileEntry) => void;
  encryptFile: (file: FileEntry) => void;
  decryptFile: (file: FileEntry) => void;
  secureDelete: (files: FileEntry[]) => void;
  duplicateFiles: (files: FileEntry[]) => void;
  copyName: (file: FileEntry) => void;
  pinToSidebar: (file: FileEntry) => void;
  createNewTextFile: (parentPath: string) => void;
  createNewFile: (parentPath: string) => void;
  openTemplatePicker: (parentPath: string) => void;
  pasteFromHistory?: (targetPath: string, entry: ClipboardEntry) => void;
  createSymlink: (file: FileEntry) => void;
  openPasteRename: (files: FileEntry[]) => void;
  openBatchMetadata?: (files: FileEntry[]) => void;
  compareFolders?: (leftPath: string, rightPath: string) => void;
  setViewMode: (mode: string) => void;
  setSortBy: (field: SortField) => void;
  setSortOrder: (order: 'asc' | 'desc') => void;
  lockFile?: (file: FileEntry) => void;
  unlockFile?: (file: FileEntry) => void;
}

export interface ContextMenuConfig {
  showHidden?: boolean;
  enableCompression?: boolean;
  enableAdvanced?: boolean;
  customActions?: ContextMenuItem[];
}

/** Build a minimal FileEntry from a path string (for multi-select operations). */
const entryFromPath = (path: string): FileEntry => {
  const name = path.split(/[/\\]/).pop() || path;
  const dotIdx = name.lastIndexOf('.');
  const extension = dotIdx > 0 ? name.slice(dotIdx + 1) : '';
  return {
    path,
    name,
    size: 0,
    modified: 0,
    is_dir: !extension,
    file_type: extension || 'folder',
    is_readonly: false,
  };
};

export class ContextMenuFactory {
  private actions: ContextMenuAction;
  private config: ContextMenuConfig;
  private clipboard: { files: FileEntry[]; operation: 'copy' | 'cut' } | null = null;
  private markedForComparison: FileEntry | null = null;

  constructor(actions: ContextMenuAction, config: ContextMenuConfig = {}) {
    this.actions = actions;
    this.config = {
      showHidden: false,
      enableCompression: true,
      enableAdvanced: true,
      ...config,
    };
  }

  // Update clipboard state
  updateClipboard(files: FileEntry[], operation: 'copy' | 'cut') {
    this.clipboard = { files, operation };
  }

  // Clear clipboard state
  clearClipboard() {
    this.clipboard = null;
  }

  // Update marked for comparison state
  markFileForComparison(file: FileEntry) {
    this.markedForComparison = file;
  }

  // Clear marked for comparison state
  clearComparisonMark() {
    this.markedForComparison = null;
  }

  // Get marked file for comparison
  getMarkedFile(): FileEntry | null {
    return this.markedForComparison;
  }

  // Build "Paste Recent" submenu items from clipboard history
  private buildPasteRecentSubmenu(targetPath: string): ContextMenuItem | null {
    const recent = getRecentEntries(5);
    if (recent.length === 0) return null;

    const formatTime = (ts: number): string => {
      const diff = Date.now() - ts;
      if (diff < 60_000) return 'just now';
      if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
      if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
      return new Date(ts).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    };

    const submenu: ContextMenuItem[] = recent.map((entry) => {
      const names =
        entry.files.length === 1
          ? entry.files[0].name
          : `${entry.files[0].name} +${entry.files.length - 1}`;
      const prefix = entry.operation === 'cut' ? 'Cut' : 'Copied';
      const label = `${prefix}: ${names} (${formatTime(entry.timestamp)})`;
      return {
        id: `paste-history-${entry.id}`,
        label,
        icon: entry.operation === 'cut' ? mi('scissors') : mi('copy'),
        action: () => {
          if (this.actions.pasteFromHistory) {
            this.actions.pasteFromHistory(targetPath, entry);
          }
        },
      };
    });

    return {
      id: 'paste-recent',
      label: i18n.t('contextMenu.pasteRecent'),
      icon: mi('clipboard-list'),
      submenu,
    };
  }

  // Get context menu items for a file/folder
  getFileContextMenu(
    file: FileEntry,
    selectedFiles: Set<string>,
    clipboard?: { files: FileEntry[]; operation: 'copy' | 'cut' } | null,
  ): ContextMenuItem[] {
    // Use provided clipboard or fallback to internal clipboard
    const currentClipboard = clipboard !== undefined ? clipboard : this.clipboard;
    const isMultiSelect = selectedFiles.size > 1;
    const selectedFilesList = Array.from(selectedFiles);

    const items: ContextMenuItem[] = [];

    // Open actions
    if (!isMultiSelect) {
      items.push({
        id: 'open',
        label: i18n.t('contextMenu.open'),
        icon: mi('folder-open'),
        action: () => this.actions.openFile(file),
      });

      // Open (above) shows a previewable file in the preview slide; this hands it to the system's default app.
      if (!file.is_dir && defaultPreviewFactory.canPreview(file)) {
        items.push({
          id: 'open-default-app',
          label: i18n.t('contextMenu.openInDefaultApp'),
          icon: mi('external-link'),
          action: () => {
            TauriAPI.openFile(file.path).catch((error) =>
              toast({
                variant: 'destructive',
                title: 'Open File Failed',
                description: `Failed to open "${file.name}": ${String(error)}`,
              }),
            );
          },
        });
      }

      // A folder opens as a new desktop tab (another browse window in this window's tab group).
      if (file.is_dir) {
        items.push({
          id: 'open-new-tab',
          label: i18n.t('contextMenu.openInNewTab'),
          icon: mi('external-link'),
          action: () => this.actions.openInNewTab(file),
        });
      }

      if (!file.is_dir && isEditableFile(file)) {
        items.push({
          id: 'open-in-editor',
          label: i18n.t('contextMenu.edit'),
          icon: mi('pencil'),
          action: () => this.actions.openInEditor(file),
        });
      }

      // VS Code: a folder opens as its workspace, a file in its folder's window
      items.push({
        id: 'open-in-vscode',
        label: i18n.t('contextMenu.openInVSCode'),
        icon: mi('code'),
        action: () => {
          TauriAPI.openInVSCode(file.path).catch((error) =>
            toast({
              variant: 'destructive',
              title: 'Couldn’t open VS Code',
              description: String(error),
            }),
          );
        },
      });

      items.push({ id: 'sep1', label: '', separator: true });
    }

    // Edit actions
    items.push({
      id: 'cut',
      label: isMultiSelect
        ? i18n.t('contextMenu.cutItems', { count: selectedFiles.size })
        : i18n.t('contextMenu.cut'),
      icon: mi('scissors'),
      shortcut: 'Ctrl+X',
      action: () => {
        const filesToCut = isMultiSelect ? selectedFilesList.map(entryFromPath) : [file];
        this.actions.cut(filesToCut);
        this.updateClipboard(filesToCut, 'cut');
      },
    });

    items.push({
      id: 'copy',
      label: isMultiSelect
        ? i18n.t('contextMenu.copyItems', { count: selectedFiles.size })
        : i18n.t('contextMenu.copy'),
      icon: mi('copy'),
      shortcut: 'Ctrl+C',
      action: () => {
        const filesToCopy = isMultiSelect ? selectedFilesList.map(entryFromPath) : [file];
        this.actions.copy(filesToCopy);
        this.updateClipboard(filesToCopy, 'copy');
      },
    });

    items.push({
      id: 'paste',
      label: i18n.t('contextMenu.paste'),
      icon: mi('clipboard'),
      shortcut: 'Ctrl+V',
      disabled: !currentClipboard || currentClipboard.files.length === 0,
      action: () => {
        const targetPath = file.is_dir
          ? file.path
          : file.path.split(/[\\/]/).slice(0, -1).join(PATH_SEPARATOR);
        this.actions.paste(targetPath);
      },
    });

    // Paste Recent submenu (clipboard history)
    {
      const pasteTarget = file.is_dir
        ? file.path
        : file.path.split(/[\\/]/).slice(0, -1).join(PATH_SEPARATOR);
      const pasteRecentItem = this.buildPasteRecentSubmenu(pasteTarget);
      if (pasteRecentItem) items.push(pasteRecentItem);
    }

    // Duplicate
    items.push({
      id: 'duplicate',
      label: isMultiSelect
        ? i18n.t('contextMenu.duplicateItems', { count: selectedFiles.size })
        : i18n.t('contextMenu.duplicate'),
      icon: mi('copy-plus'),
      shortcut: 'Ctrl+D',
      action: () => {
        const filesToDuplicate = isMultiSelect ? selectedFilesList.map(entryFromPath) : [file];
        this.actions.duplicateFiles(filesToDuplicate);
      },
    });

    items.push({ id: 'sep2', label: '', separator: true });

    // Delete and rename
    if (!isMultiSelect) {
      items.push({
        id: 'rename',
        label: i18n.t('contextMenu.rename'),
        icon: mi('pencil'),
        shortcut: 'F2',
        action: () => this.actions.rename(file),
      });
    }

    if (isMultiSelect) {
      items.push({
        id: 'bulk-rename',
        label: i18n.t('contextMenu.bulkRename', { count: selectedFiles.size }),
        icon: mi('pencil-line'),
        action: () => {
          const filesToRename = selectedFilesList.map(entryFromPath);
          this.actions.bulkRename(filesToRename);
        },
      });

      items.push({
        id: 'paste-rename',
        label: i18n.t('contextMenu.pasteAndRename', { count: selectedFiles.size }),
        icon: mi('clipboard-list'),
        action: () => {
          const filesToRename = selectedFilesList.map(entryFromPath);
          this.actions.openPasteRename(filesToRename);
        },
      });
    }

    items.push({
      id: 'delete',
      label: isMultiSelect
        ? i18n.t('contextMenu.deleteItems', { count: selectedFiles.size })
        : i18n.t('contextMenu.delete'),
      icon: mi('trash-2'),
      shortcut: 'Delete',
      action: () => {
        const filesToDelete = isMultiSelect ? selectedFilesList.map(entryFromPath) : [file];
        this.actions.delete(filesToDelete);
      },
    });

    items.push({ id: 'sep3', label: '', separator: true });

    // Archive submenu (compression + extraction)
    if (this.config.enableCompression) {
      const canCompress = isMultiSelect || !file.is_dir;
      const canExtract =
        !isMultiSelect &&
        !file.is_dir &&
        /\.(zip|rar|7z|tar|gz|bz2|xz|tgz|tbz2|txz)$/i.test(file.name);

      if (canCompress || canExtract) {
        const archiveSubmenu: ContextMenuItem[] = [];
        if (canCompress) {
          archiveSubmenu.push({
            id: 'compress',
            label: i18n.t('contextMenu.addToArchive'),
            icon: mi('package'),
            action: () => {
              const filesToCompress = isMultiSelect ? selectedFilesList.map(entryFromPath) : [file];
              this.actions.compressTo(filesToCompress);
            },
          });
        }
        if (canExtract) {
          archiveSubmenu.push({
            id: 'extract',
            label: i18n.t('contextMenu.extractHere'),
            icon: mi('folder-open'),
            action: () => this.actions.extractHere(file),
          });
        }
        items.push({
          id: 'archive',
          label: i18n.t('contextMenu.archive'),
          icon: mi('package'),
          submenu: archiveSubmenu,
        });
      }
    }

    // --- "More" submenu: less-common actions grouped together ---
    const moreItems: ContextMenuItem[] = [];

    // Open with... (single file only)
    if (!isMultiSelect && !file.is_dir) {
      moreItems.push({
        id: 'open-with',
        label: i18n.t('contextMenu.openWith'),
        icon: mi('wrench'),
        action: () => this.actions.openWith(file),
      });
    }

    // Create Link (single item only)
    if (!isMultiSelect) {
      moreItems.push({
        id: 'create-symlink',
        label: i18n.t('contextMenu.createLink'),
        icon: mi('link-2'),
        action: () => this.actions.createSymlink(file),
      });
    }

    // Secure Delete
    moreItems.push({
      id: 'secure-delete',
      label: isMultiSelect
        ? i18n.t('contextMenu.secureDeleteItems', { count: selectedFiles.size })
        : i18n.t('contextMenu.secureDelete'),
      icon: mi('shield-alert'),
      action: () => {
        const filesToSecureDelete = isMultiSelect ? selectedFilesList.map(entryFromPath) : [file];
        this.actions.secureDelete(filesToSecureDelete);
      },
    });

    // Encrypt / Decrypt (single file only, not directories)
    if (!isMultiSelect && !file.is_dir) {
      const isEnc = /\.enc$/i.test(file.name);
      if (isEnc) {
        moreItems.push({
          id: 'decrypt',
          label: i18n.t('contextMenu.decrypt'),
          icon: mi('unlock'),
          action: () => this.actions.decryptFile(file),
        });
      } else {
        moreItems.push({
          id: 'encrypt',
          label: i18n.t('contextMenu.encrypt'),
          icon: mi('lock'),
          action: () => this.actions.encryptFile(file),
        });
      }
    }

    // Lock / Unlock (single select only — sets read-only attribute)
    if (!isMultiSelect && (this.actions.lockFile || this.actions.unlockFile)) {
      if (file.is_readonly) {
        if (this.actions.unlockFile) {
          moreItems.push({
            id: 'unlock-file',
            label: i18n.t('contextMenu.unlockFile'),
            icon: mi('unlock'),
            action: () => this.actions.unlockFile!(file),
          });
        }
      } else {
        if (this.actions.lockFile) {
          moreItems.push({
            id: 'lock-file',
            label: i18n.t('contextMenu.lockFile'),
            icon: mi('lock'),
            action: () => this.actions.lockFile!(file),
          });
        }
      }
    }

    // Compare submenu (only for files, not directories)
    if (!file.is_dir) {
      const canCompare = selectedFiles.size <= 2;

      if (canCompare) {
        const compareSubmenu: ContextMenuItem[] = [];

        if (selectedFiles.size === 2) {
          compareSubmenu.push({
            id: 'compare-selected',
            label: i18n.t('contextMenu.compareSelected'),
            icon: mi('scale'),
            action: () => {
              const filesList = selectedFilesList.map(entryFromPath);
              this.actions.compareFiles(filesList[0], filesList[1]);
            },
          });
        } else {
          if (this.markedForComparison && this.markedForComparison.path !== file.path) {
            compareSubmenu.push({
              id: 'compare-with-marked',
              label: i18n.t('contextMenu.compareWith', { name: this.markedForComparison.name }),
              icon: mi('scale'),
              action: () => {
                this.actions.compareFiles(file, this.markedForComparison!);
                this.clearComparisonMark();
              },
            });
          }

          compareSubmenu.push({
            id: 'mark-for-comparison',
            label:
              this.markedForComparison?.path === file.path
                ? i18n.t('contextMenu.unmarkForComparison')
                : i18n.t('contextMenu.markForComparison'),
            icon: mi('bookmark'),
            action: () => {
              if (this.markedForComparison?.path === file.path) {
                this.clearComparisonMark();
              } else {
                this.markFileForComparison(file);
                this.actions.markForComparison(file);
              }
            },
          });

          compareSubmenu.push({
            id: 'compare-with-other',
            label: i18n.t('contextMenu.compareWithOther'),
            icon: mi('bar-chart-3'),
            action: () => this.actions.compareFiles(file),
          });
        }

        moreItems.push({
          id: 'compare',
          label: i18n.t('contextMenu.compare'),
          icon: mi('scale'),
          submenu: compareSubmenu,
        });
      }
    }

    // Directory-specific advanced actions
    if (this.config.enableAdvanced && file.is_dir) {
      moreItems.push({
        id: 'open-terminal',
        label: i18n.t('contextMenu.openInTerminal'),
        icon: mi('terminal'),
        action: () => this.actions.openInTerminal(file.path),
      });

      if (this.actions.calculateFolderSize) {
        moreItems.push({
          id: 'calculate-folder-size',
          label: i18n.t('contextMenu.calculateFolderSize'),
          icon: mi('hard-drive'),
          action: () => this.actions.calculateFolderSize!(file),
        });
      }

      // Compare Folders: when 2 dirs selected, or single dir selected
      if (this.actions.compareFolders) {
        if (isMultiSelect && selectedFiles.size === 2) {
          const selectedPaths = selectedFilesList;
          moreItems.push({
            id: 'compare-folders',
            label: i18n.t('contextMenu.compareSelectedFolders'),
            icon: mi('folder-sync'),
            action: () => {
              this.actions.compareFolders!(selectedPaths[0], selectedPaths[1]);
            },
          });
        } else if (!isMultiSelect) {
          moreItems.push({
            id: 'compare-folders',
            label: i18n.t('contextMenu.compareFolders'),
            icon: mi('folder-sync'),
            action: () => {
              this.actions.compareFolders!(file.path, '');
            },
          });
        }
      }
    }

    // File Details submenu (single select)
    if (!isMultiSelect) {
      moreItems.push({
        id: 'file-details',
        label: i18n.t('contextMenu.fileDetails'),
        icon: mi('file-text'),
        submenu: [
          {
            id: 'details-notes',
            label: i18n.t('contextMenu.notes'),
            icon: mi('sticky-note'),
            action: () => this.actions.openFileDetails(file, 'notes'),
          },
          {
            id: 'details-annotations',
            label: i18n.t('contextMenu.annotations'),
            icon: mi('message-square'),
            action: () => this.actions.openFileDetails(file, 'annotations'),
          },
          {
            id: 'details-metadata',
            label: i18n.t('contextMenu.metadata'),
            icon: mi('database'),
            action: () => this.actions.openFileDetails(file, 'metadata'),
          },
        ],
      });

      moreItems.push({
        id: 'manage-tags',
        label: i18n.t('contextMenu.tags'),
        icon: mi('tag'),
        action: () => this.actions.manageTags(file),
      });

      moreItems.push({
        id: 'copy-path',
        label: i18n.t('contextMenu.copyPath'),
        icon: mi('map-pin'),
        action: () => this.actions.copyPath(file),
      });

      moreItems.push({
        id: 'copy-name',
        label: i18n.t('contextMenu.copyName'),
        icon: mi('clipboard-copy'),
        action: () => this.actions.copyName(file),
      });

      if (!file.is_dir) {
        const ext = file.name.split('.').pop()?.toLowerCase() || '';
        const isText = [
          'txt',
          'md',
          'json',
          'xml',
          'yaml',
          'yml',
          'toml',
          'js',
          'jsx',
          'ts',
          'tsx',
          'py',
          'rb',
          'rs',
          'go',
          'java',
          'c',
          'cpp',
          'h',
          'cs',
          'html',
          'css',
          'scss',
          'sh',
          'sql',
          'vue',
          'svelte',
          'log',
          'csv',
          'ini',
          'conf',
          'env',
        ].includes(ext);
        if (isText) {
          moreItems.push({
            id: 'word-count',
            label: 'Word Count',
            icon: mi('file-text'),
            action: async () => {
              try {
                const content = await TauriAPI.readTextFile(file.path);
                const words = content.trim() === '' ? 0 : content.trim().split(/\s+/).length;
                const lines = content.split('\n').length;
                const chars = content.length;
                toast({
                  title: file.name,
                  description: `${words.toLocaleString()} words · ${lines.toLocaleString()} lines · ${chars.toLocaleString()} chars`,
                });
              } catch (err) {
                console.error('Word count failed:', err);
              }
            },
          });
        }
      }

      if (!file.is_dir) {
        moreItems.push({
          id: 'calculate-hash',
          label: 'Calculate Hash',
          icon: mi('fingerprint'),
          action: async () => {
            try {
              const data = await TauriAPI.readBinaryFile(file.path);
              const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)))
                .map((b) => b.toString(16).padStart(2, '0'))
                .join('');
              await navigator.clipboard.writeText(sha256);
              toast({
                title: 'File Hash',
                description: `SHA-256: ${sha256} — copied to clipboard`,
              });
            } catch (err) {
              console.error('Hash failed:', err);
            }
          },
        });
      }

      // Open in Terminal (for files, opens parent directory)
      if (!file.is_dir) {
        moreItems.push({
          id: 'open-terminal',
          label: i18n.t('contextMenu.openInTerminal'),
          icon: mi('terminal'),
          action: () => {
            const parentDir = file.path.split(/[\\/]/).slice(0, -1).join(PATH_SEPARATOR);
            this.actions.openInTerminal(parentDir);
          },
        });
      }
    }

    // Batch Metadata (multi-select only, 2+ files)
    if (isMultiSelect && this.actions.openBatchMetadata) {
      const batchFiles = selectedFilesList.map(entryFromPath);
      moreItems.push({
        id: 'batch-metadata',
        label: i18n.t('contextMenu.editMetadata'),
        icon: mi('tag'),
        action: () => this.actions.openBatchMetadata!(batchFiles),
      });
    }

    // Pin to Sidebar (folders only)
    if (!isMultiSelect && file.is_dir) {
      moreItems.push({
        id: 'pin-to-sidebar',
        label: i18n.t('contextMenu.pinToSidebar'),
        icon: mi('pin'),
        action: () => this.actions.pinToSidebar(file),
      });
    }

    // Properties
    moreItems.push({
      id: 'properties',
      label: i18n.t('common.properties'),
      icon: mi('settings'),
      shortcut: 'Alt+Enter',
      action: () => this.actions.properties(file),
    });

    // Add the "More" submenu if there are items to show
    if (moreItems.length > 0) {
      items.push({
        id: 'more',
        label: i18n.t('contextMenu.more'),
        icon: mi('more-horizontal'),
        submenu: moreItems,
      });
    }

    // Add custom actions (contextMenuRegistry, e.g. advanced selection)
    if (this.config.customActions && this.config.customActions.length > 0) {
      items.push({ id: 'sep-custom', label: '', separator: true });
      items.push(...this.config.customActions);
    }

    return filterItemsByRules(items, file);
  }

  // Get context menu items for empty space (folder background)
  getEmptySpaceContextMenu(
    currentPath: string,
    clipboard?: { files: FileEntry[]; operation: 'copy' | 'cut' } | null,
  ): ContextMenuItem[] {
    // Use provided clipboard or fallback to internal clipboard
    const currentClipboard = clipboard !== undefined ? clipboard : this.clipboard;
    const items: ContextMenuItem[] = [];

    // View options
    items.push({
      id: 'view',
      label: i18n.t('contextMenu.view'),
      icon: mi('eye'),
      submenu: [
        {
          id: 'view-large',
          label: i18n.t('contextMenu.largeIcons'),
          icon: mi('layout-grid'),
          action: () => this.actions.setViewMode('large'),
        },
        {
          id: 'view-medium',
          label: i18n.t('contextMenu.mediumIcons'),
          icon: mi('grid-3x3'),
          action: () => this.actions.setViewMode('medium'),
        },
        {
          id: 'view-small',
          label: i18n.t('contextMenu.smallIcons'),
          icon: mi('grid-2x2'),
          action: () => this.actions.setViewMode('small'),
        },
        {
          id: 'view-list',
          label: i18n.t('contextMenu.list'),
          icon: mi('list'),
          action: () => this.actions.setViewMode('list'),
        },
        {
          id: 'view-details',
          label: i18n.t('contextMenu.details'),
          icon: mi('table'),
          action: () => this.actions.setViewMode('details'),
        },
      ],
    });

    items.push({
      id: 'sort',
      label: i18n.t('contextMenu.sortBy'),
      icon: mi('arrow-up-down'),
      submenu: [
        {
          id: 'sort-name',
          label: i18n.t('contextMenu.name'),
          icon: mi('arrow-down-az'),
          action: () => this.actions.setSortBy('name'),
        },
        {
          id: 'sort-date',
          label: i18n.t('contextMenu.dateModified'),
          icon: mi('calendar'),
          action: () => this.actions.setSortBy('dateModified'),
        },
        {
          id: 'sort-size',
          label: i18n.t('contextMenu.size'),
          icon: mi('hard-drive'),
          action: () => this.actions.setSortBy('size'),
        },
        {
          id: 'sort-type',
          label: i18n.t('contextMenu.type'),
          icon: mi('tag'),
          action: () => this.actions.setSortBy('type'),
        },
        { id: 'sort-sep', label: '', separator: true },
        {
          id: 'sort-asc',
          label: i18n.t('contextMenu.ascending'),
          icon: mi('arrow-up-az'),
          action: () => this.actions.setSortOrder('asc'),
        },
        {
          id: 'sort-desc',
          label: i18n.t('contextMenu.descending'),
          icon: mi('arrow-down-az'),
          action: () => this.actions.setSortOrder('desc'),
        },
      ],
    });

    items.push({
      id: 'refresh',
      label: i18n.t('common.refresh'),
      icon: mi('refresh-cw'),
      shortcut: 'F5',
      action: () => this.actions.refresh(),
    });

    items.push({ id: 'sep1', label: '', separator: true });

    // Paste
    items.push({
      id: 'paste',
      label: i18n.t('contextMenu.paste'),
      icon: mi('clipboard'),
      shortcut: 'Ctrl+V',
      disabled: !currentClipboard || currentClipboard.files.length === 0,
      action: () => this.actions.paste(currentPath),
    });

    // Paste Recent submenu (clipboard history)
    {
      const pasteRecentItem = this.buildPasteRecentSubmenu(currentPath);
      if (pasteRecentItem) items.push(pasteRecentItem);
    }

    items.push({ id: 'sep2', label: '', separator: true });

    // New items
    const newSubmenu: ContextMenuItem[] = [
      {
        id: 'new-folder',
        label: i18n.t('contextMenu.newFolder'),
        icon: mi('folder-closed'),
        shortcut: 'Ctrl+Shift+N',
        action: () => this.actions.createFolder(currentPath),
      },
      {
        id: 'new-text-file',
        label: i18n.t('contextMenu.textFile'),
        icon: mi('file-text'),
        action: () => this.actions.createNewTextFile(currentPath),
      },
      {
        id: 'new-file',
        label: i18n.t('contextMenu.newFile'),
        icon: mi('file-plus-2'),
        action: () => this.actions.createNewFile(currentPath),
      },
      {
        id: 'new-from-template',
        label: i18n.t('contextMenu.fromTemplate'),
        icon: mi('file-code-2'),
        action: () => this.actions.openTemplatePicker(currentPath),
      },
    ];

    items.push({
      id: 'new',
      label: i18n.t('common.new'),
      icon: mi('plus'),
      submenu: newSubmenu,
    });

    items.push({ id: 'sep3', label: '', separator: true });

    // Selection actions
    items.push({
      id: 'select-all',
      label: i18n.t('contextMenu.selectAll'),
      icon: mi('check-square'),
      shortcut: 'Ctrl+A',
      action: () => this.actions.selectAll(),
    });

    items.push({
      id: 'invert-selection',
      label: i18n.t('contextMenu.invertSelection'),
      icon: mi('rotate-ccw'),
      shortcut: 'Ctrl+Shift+A',
      action: () => this.actions.invertSelection(),
    });

    if (this.config.enableAdvanced) {
      items.push({
        id: 'advanced-selection',
        label: i18n.t('contextMenu.selectBy'),
        icon: mi('settings'),
        action: () => this.actions.openAdvancedSelection(),
      });
    }

    items.push({ id: 'sep-selection', label: '', separator: true });

    // Terminal
    if (this.config.enableAdvanced) {
      items.push({
        id: 'open-terminal',
        label: i18n.t('contextMenu.openInTerminal'),
        icon: mi('terminal'),
        action: () => this.actions.openInTerminal(currentPath),
      });
    }

    // Recycle Bin
    items.push({
      id: 'open-recycle-bin',
      label: i18n.t('contextMenu.openRecycleBin'),
      icon: mi('trash-2'),
      action: () => this.actions.openRecycleBin(),
    });

    // Add custom actions (contextMenuRegistry, e.g. advanced selection)
    if (this.config.customActions && this.config.customActions.length > 0) {
      items.push({ id: 'sep-custom', label: '', separator: true });
      items.push(...this.config.customActions);
    }

    return items;
  }
}

/**
 * Filter a flat list of context menu items through user-configured rules.
 * - Separators are never filtered directly; they are removed if they
 *   become leading, trailing, or consecutive after filtering.
 * - Submenu children are recursively filtered; empty submenus are removed.
 */
const filterItemsByRules = (items: ContextMenuItem[], file: FileEntry): ContextMenuItem[] => {
  const filtered: ContextMenuItem[] = [];

  for (const item of items) {
    // Separators are kept temporarily — cleaned up below
    if (item.separator) {
      filtered.push(item);
      continue;
    }

    // Check if this item (by id) should be shown per the user rules
    if (!shouldShowMenuItem(item.id, file)) continue;

    // Recursively filter submenu children
    if (item.submenu && item.submenu.length > 0) {
      const filteredSub = filterItemsByRules(item.submenu, file);
      if (filteredSub.length === 0) continue; // drop empty submenu
      filtered.push({ ...item, submenu: filteredSub });
    } else {
      filtered.push(item);
    }
  }

  // Clean up separators: no leading, no trailing, no consecutive
  const cleaned: ContextMenuItem[] = [];
  for (const item of filtered) {
    if (item.separator) {
      if (cleaned.length === 0) continue; // skip leading
      if (cleaned[cleaned.length - 1]?.separator) continue; // skip consecutive
      cleaned.push(item);
    } else {
      cleaned.push(item);
    }
  }
  // Remove trailing separator
  while (cleaned.length > 0 && cleaned[cleaned.length - 1]?.separator) {
    cleaned.pop();
  }

  return cleaned;
};

// Interface for built-in modules (e.g. advanced selection) to add context menu items
export interface ContextMenuExtension {
  id: string;
  name: string;
  getFileActions?: (file: FileEntry, selectedFiles: Set<string>) => ContextMenuItem[];
  getEmptySpaceActions?: (currentPath: string) => ContextMenuItem[];
}

// Registry for those context menu providers
export class ContextMenuExtensionRegistry {
  private extensions: Map<string, ContextMenuExtension> = new Map();

  register(extension: ContextMenuExtension) {
    this.extensions.set(extension.id, extension);
  }

  unregister(extensionId: string) {
    this.extensions.delete(extensionId);
  }

  getFileActions(file: FileEntry, selectedFiles: Set<string>): ContextMenuItem[] {
    const items: ContextMenuItem[] = [];

    for (const extension of this.extensions.values()) {
      if (extension.getFileActions) {
        const extensionItems = extension.getFileActions(file, selectedFiles);
        items.push(...extensionItems);
      }
    }

    return items;
  }

  getEmptySpaceActions(currentPath: string): ContextMenuItem[] {
    const items: ContextMenuItem[] = [];

    for (const extension of this.extensions.values()) {
      if (extension.getEmptySpaceActions) {
        const extensionItems = extension.getEmptySpaceActions(currentPath);
        items.push(...extensionItems);
      }
    }

    return items;
  }
}

// Global registry instance
export const contextMenuRegistry = new ContextMenuExtensionRegistry();
