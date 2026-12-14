/**
 * Centralized registry of all localStorage keys used by browse.
 * Always reference these constants instead of hardcoding key strings.
 */
export const STORAGE_KEYS = {
  // Core settings & UI
  SETTINGS: 'browse:settings',
  UI_STATE: 'browse:ui-state',
  FONT_SIZE: 'browse:font-size',
  SPLIT_LAYOUT: 'browse:split-layout',
  SMART_VIEW: 'browse:folder-views',
  FOLDER_SETTINGS: 'browse:folder-settings',

  // Search
  SEARCH_SCOPE: 'browse:search-scope',
  COMMAND_HISTORY: 'browse:command-history',
  COMMAND_FAVORITES: 'browse:command-favorites',

  // Explorer UI
  SIDEBAR_SECTIONS: 'browse-sidebar-sections',
  SIDEBAR_HEIGHTS: 'browse-sidebar-heights',

  // Bookmarks, colors
  PATH_BOOKMARKS: 'browse:path-bookmarks',

  // Indexing
  AUTO_WHITELIST_VISITED: 'browse:auto-whitelist-visited',

  // Pane sync
  PANE_SYNC_ENABLED: 'browse:pane-sync-enabled',
  PANE_SYNC_MODE: 'browse:pane-sync-mode',

  // Vim mode
  VIM_MODE: 'browse-vim-mode',
  VIM_LEARNING_MODE: 'browse-vim-learning-mode',

  // Misc
  CUSTOM_THEMES: 'browse:custom-themes',
  CUSTOM_TEMPLATES: 'browse:custom-templates',
  CONTEXT_MENU_RULES: 'browse:context-menu-rules',
  CLIPBOARD_HISTORY: 'browse:clipboard-history',
  NOTIFICATION_HISTORY: 'browse-notification-history',

  // File open preferences (Open With)
  FILE_OPEN_PREFS: 'browse:file-open-prefs',
} as const;

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];
