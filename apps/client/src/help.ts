// Browse's map: its views and the actions an agent can take, compiled by `ui-map-app` (from @chris/ui) into
// share/ui-map/browse.json and merged into the system map (~/system/docs/system-map.md → App maps).
// Plain literals only: the compiler reads this file, it never runs it. Tools name the Tauri command they call.
import { defineHelp, defineTool } from "@chris/ui/help";

// ---- views (one per route; the page area carries `data-help` where it is set)

export const explorerHelp = defineHelp({
  id: "explorer",
  kind: "view",
  title: "Explorer",
  description: "Browse folders and drives: list, open, copy, move, rename and trash files, with undo.",
  howTo: [
    "Double-click a folder to open it, or a file to open it in its app",
    "Select files, then copy, move or trash them from the toolbar or the right-click menu",
  ],
  actions: [
    "listDirectory",
    "navigateTo",
    "getFileProperties",
    "findFiles",
    "searchFileContents",
    "listDrives",
    "copyFile",
    "moveFile",
    "renameFile",
    "createFolder",
    "createFile",
    "openFile",
    "trashFiles",
    "undoLastAction",
    "redoLastAction",
    "restoreFromTrash",
    "emptyTrash",
    "deleteForever",
    "runCommand",
  ],
});

export const settingsHelp = defineHelp({
  id: "settings",
  kind: "view",
  title: "Settings",
  description: "Browse's own settings: search, appearance and behaviour.",
  actions: [],
});

// ---- actions

export const listDirectory = defineTool({
  name: "listDirectory",
  description: "List the entries of a folder.",
  tier: "read",
  api: "invoke read_directory { path }",
  surfaces: ["explorer"],
});

export const navigateTo = defineTool({
  name: "navigateTo",
  description: "Show a folder in the open Browse window: the window moves to it, with history.",
  tier: "show",
  api: "invoke navigate_to { path }",
  surfaces: ["explorer"],
});

export const getFileProperties = defineTool({
  name: "getFileProperties",
  description: "Size, dates, permissions and type of one file or folder.",
  tier: "read",
  api: "invoke get_file_properties { path }",
  surfaces: ["explorer"],
});

export const findFiles = defineTool({
  name: "findFiles",
  description: "Find files by name under a folder.",
  tier: "read",
  api: "invoke find_files { pattern, search_path }",
  surfaces: ["explorer"],
});

export const searchFileContents = defineTool({
  name: "searchFileContents",
  description: "Search the text inside files under a folder.",
  tier: "read",
  api: "invoke grep_search { query, search_path }",
  surfaces: ["explorer"],
});

export const listDrives = defineTool({
  name: "listDrives",
  description: "List the drives and mounted volumes.",
  tier: "read",
  api: "invoke list_drives {}",
  surfaces: ["explorer"],
});

export const copyFile = defineTool({
  name: "copyFile",
  description: "Copy a file or folder to another folder.",
  tier: "do",
  api: "invoke copy { source, destination }",
  surfaces: ["explorer"],
});

export const moveFile = defineTool({
  name: "moveFile",
  description: "Move a file or folder to another folder.",
  tier: "do",
  api: "invoke move_file { source, destination }",
  surfaces: ["explorer"],
});

export const renameFile = defineTool({
  name: "renameFile",
  description: "Rename a file or folder in place.",
  tier: "do",
  api: "invoke rename { old_path, new_path }",
  surfaces: ["explorer"],
});

export const createFolder = defineTool({
  name: "createFolder",
  description: "Create a folder, with its parents if needed.",
  tier: "do",
  api: "invoke create_dir_recursive { path }",
  surfaces: ["explorer"],
});

export const createFile = defineTool({
  name: "createFile",
  description: "Create an empty file.",
  tier: "do",
  api: "window only: create_file",
  surfaces: ["explorer"],
});

export const openFile = defineTool({
  name: "openFile",
  description: "Open a file in the app that handles it.",
  tier: "show",
  api: "invoke open_file { path }",
  surfaces: ["explorer"],
});

export const trashFiles = defineTool({
  name: "trashFiles",
  description: "Move files to the trash. They can be restored from the trash.",
  tier: "do",
  api: "invoke trash_paths { paths }",
  surfaces: ["explorer"],
});

export const undoLastAction = defineTool({
  name: "undoLastAction",
  description: "Undo the last file operation.",
  tier: "do",
  api: "invoke undo_operation {}",
  surfaces: ["explorer"],
});

export const redoLastAction = defineTool({
  name: "redoLastAction",
  description: "Redo the last undone file operation.",
  tier: "do",
  api: "invoke redo_operation {}",
  surfaces: ["explorer"],
});

export const restoreFromTrash = defineTool({
  name: "restoreFromTrash",
  description: "Put a trashed item back where it was.",
  tier: "do",
  api: "invoke restore_trash_item { item_path }",
  surfaces: ["explorer"],
});

export const emptyTrash = defineTool({
  name: "emptyTrash",
  description: "Permanently empty the trash. Cannot be undone.",
  tier: "apply",
  api: "invoke empty_recycle_bin {}",
  surfaces: ["explorer"],
});

export const deleteForever = defineTool({
  name: "deleteForever",
  description: "Permanently delete one trashed item. Cannot be undone.",
  tier: "apply",
  api: "invoke permanently_delete_trash_item { item_path }",
  surfaces: ["explorer"],
});

export const runCommand = defineTool({
  name: "runCommand",
  description: "Run a shell command in a folder. It can change anything the user can, so the agent asks first.",
  tier: "apply",
  api: "invoke execute_command { command, working_dir }",
  surfaces: ["explorer"],
});
