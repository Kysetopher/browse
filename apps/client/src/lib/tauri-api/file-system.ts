import { transport, listenToEvent as transportListen } from '../transport';
import type {
  FileEntry,
  FileProperties,
  CompressionOptions,
  CompressionInfo,
  ExtractionOptions,
  ArchiveInfo,
  BulkRenameResult,
  TrashItem,
  FolderSizeInfo,
  RecentFile,
  FileOperationProgress,
  ConflictInfo,
} from '../tauri-api-types';

// ── File read / metadata ────────────────────────────────────────────────────

/** A video's thumbnail: the path of a cached frame (made the first time), or null when none can be read. */
export const videoThumbnail = async (path: string): Promise<string | null> =>
  await transport('video_thumbnail', { path });

export const readDirectory = async (path: string): Promise<FileEntry[]> =>
  await transport('read_directory', { path });

export const getFileProperties = async (path: string): Promise<FileProperties> =>
  await transport('get_file_properties', { path });

export const setFilePermissions = async (filePath: string, permissions: string): Promise<void> =>
  await transport('set_file_permissions', { filePath, permissions });

// ── Compression operations ──────────────────────────────────────────────────

export const compressFiles = async (
  filePaths: string[],
  outputPath: string,
  options: CompressionOptions,
): Promise<string> => await transport('compress_files', { filePaths, outputPath, options });

export const getCompressionInfo = async (filePaths: string[]): Promise<CompressionInfo> =>
  await transport('get_compression_info', { filePaths });

// ── Extraction operations ───────────────────────────────────────────────────

export const extractArchive = async (
  archivePath: string,
  options: ExtractionOptions,
): Promise<string> => await transport('extract_archive', { archivePath, options });

export const getArchiveInfo = async (archivePath: string): Promise<ArchiveInfo> =>
  await transport('get_archive_info', { archivePath });

export const extractSelectedEntries = async (
  archivePath: string,
  entries: string[],
  outputDir: string,
  overwrite: boolean,
): Promise<string> =>
  await transport('extract_selected_entries', {
    archivePath,
    entries,
    outputDir,
    overwrite,
  });

// ── Encryption operations ───────────────────────────────────────────────────

export const encryptFile = async (path: string, password: string): Promise<string> =>
  await transport('encrypt_file', { path, password });

export const decryptFile = async (path: string, password: string): Promise<string> =>
  await transport('decrypt_file', { path, password });

export const secureDelete = async (
  paths: string[],
  passes: number = 3,
): Promise<{ files_deleted: number; errors: string[]; passes: number }> =>
  await transport('secure_delete', { paths, passes });

// ── Copy / Move / Rename / Delete ───────────────────────────────────────────
// All of these run through the system's `fileop` (one shared history with agents; delete = the system trash;
// everything can be undone). Several items in one call are one action: one Ctrl+Z.

/** What an action did: its one-line summary, its history id (for Undo) and any items that couldn't be done. */
export interface FileActionResult {
  summary: string;
  id: string;
  errors: string[];
}

/** Copy (or move) each [source, destination] pair as one action, and wait for it (no progress dialog). */
export const transfer = async (
  pairs: [string, string][],
  isMove: boolean,
): Promise<FileActionResult> => await transport('transfer', { pairs, isMove });

/** Move several items to the trash as one action. */
export const trashPaths = async (paths: string[]): Promise<FileActionResult> =>
  await transport('trash_paths', { paths });

export const copy = async (source: string, destination: string): Promise<void> =>
  await transport('copy', { source, destination });

export const moveFile = async (source: string, destination: string): Promise<void> =>
  await transport('move_file', { source, destination });

export const rename = async (oldPath: string, newPath: string): Promise<void> =>
  await transport('rename', { oldPath, newPath });

export const bulkRename = async (
  files: string[],
  pattern: string,
  replacement: string,
  previewOnly: boolean,
): Promise<BulkRenameResult[]> =>
  await transport('bulk_rename', { files, pattern, replacement, previewOnly });

// ── Trash / Recycle Bin ─────────────────────────────────────────────────────

export const moveToTrash = async (path: string): Promise<void> =>
  await transport('move_to_trash', { path });

export const openRecycleBin = async (): Promise<void> => await transport('open_recycle_bin');

export const getTrashItems = async (): Promise<TrashItem[]> => await transport('get_trash_items');

export const restoreFromTrash = async (itemPath: string): Promise<string> =>
  await transport('restore_trash_item', { itemPath });

export const emptyTrash = async (): Promise<number> => await transport('empty_recycle_bin');

export const permanentlyDeleteFromTrash = async (itemPath: string): Promise<void> =>
  await transport('permanently_delete_trash_item', { itemPath });

// ── Directory / file helpers ────────────────────────────────────────────────

export const isDir = async (path: string): Promise<boolean> => await transport('is_dir', { path });

export const openFile = async (path: string): Promise<void> =>
  await transport('open_file', { path });

export const fileExists = async (path: string): Promise<boolean> =>
  await transport('file_exist', { path });

export const createDirRecursive = async (path: string): Promise<void> =>
  await transport('create_dir_recursive', { path });

export const createFile = async (path: string): Promise<void> =>
  await transport('create_file', { path });

export const createFileWithContent = async (path: string, content: string): Promise<void> =>
  await transport('create_file_with_content', { path, content });

export const createSymlink = async (target: string, linkPath: string): Promise<void> =>
  await transport('create_symlink', { target, link_path: linkPath });

export const readTextFile = async (path: string): Promise<string> =>
  await transport('read_text_file', { path });

export const readBinaryFile = async (path: string): Promise<Uint8Array> => {
  const data = await transport('read_binary_file', { path });
  return new Uint8Array(data as number[]);
};

// ── Folder size operations ──────────────────────────────────────────────────

export const calculateFolderSize = async (folderPath: string): Promise<FolderSizeInfo> =>
  await transport('calculate_folder_size', { folderPath });

export const getCachedFolderSizes = async (
  folderPaths: string[],
): Promise<Record<string, FolderSizeInfo>> =>
  await transport('get_cached_folder_sizes', { folderPaths });

export const clearFolderSizeCache = async (): Promise<void> =>
  await transport('clear_folder_size_cache');

// ── Undo / Redo ─────────────────────────────────────────────────────────────

/** One action in the shared history (fileop), newest first: who did it, what, and its items' state. */
export interface FileHistoryEntry {
  id: string;
  at: string;
  by: string;
  op: 'copy' | 'move' | 'rename' | 'trash' | 'restore' | 'empty';
  items: { from: string; to?: string; trash?: string }[];
  states: { done: boolean; trash?: string | null }[];
  last_at: string;
}

export const fileHistory = async (limit = 100): Promise<FileHistoryEntry[]> =>
  await transport('file_history', { limit });

/** Undo one action from the history, whoever did it. */
export const undoFileAction = async (
  id: string,
): Promise<{ success: boolean; message: string; operation_type: string }> =>
  await transport('undo_file_action', { id });

export const redoFileAction = async (
  id: string,
): Promise<{ success: boolean; message: string; operation_type: string }> =>
  await transport('redo_file_action', { id });

/** Ctrl+Z: Browse's own last action. */
export const undoOperation = async (): Promise<{
  success: boolean;
  message: string;
  operation_type: string;
}> => await transport('undo_operation');

export const redoOperation = async (): Promise<{
  success: boolean;
  message: string;
  operation_type: string;
}> => await transport('redo_operation');

// ── Conflict checking ───────────────────────────────────────────────────────

export const checkConflicts = async (
  sources: string[],
  destinationDir: string,
): Promise<ConflictInfo[]> => await transport('check_conflicts', { sources, destinationDir });

export const getRenameDest = async (destinationDir: string, fileName: string): Promise<string> =>
  await transport('get_rename_destination', { destinationDir, fileName });

// ── Progress-aware file operations ──────────────────────────────────────────

export const copyWithProgress = async (source: string, destination: string): Promise<string> =>
  await transport('copy_with_progress', { source, destination });

export const moveWithProgress = async (source: string, destination: string): Promise<string> =>
  await transport('move_with_progress', { source, destination });

/** Copy (or move) several items as one action, in the background with progress; returns the progress id. */
export const transferWithProgress = async (
  pairs: [string, string][],
  isMove: boolean,
): Promise<string> => await transport('transfer_with_progress', { pairs, isMove });

export const cancelFileOperation = async (operationId: string): Promise<boolean> =>
  await transport('cancel_file_operation', { operationId });

// ── Hardware-Accelerated file operations ────────────────────────────────────

export const acceleratedCopyFile = async (source: string, destination: string): Promise<string> =>
  await transport('accelerated_copy_file', { source, destination });

export const acceleratedCopyDirectory = async (
  source: string,
  destination: string,
): Promise<string> => await transport('accelerated_copy_directory', { source, destination });

// ── Progress monitoring ─────────────────────────────────────────────────────

export const listenToFileOperationProgress = async (
  callback: (progress: FileOperationProgress) => void,
): Promise<() => void> =>
  transportListen<FileOperationProgress>('file-operation-progress', callback);

// ── File comparison ─────────────────────────────────────────────────────────

export const computeFileHash = async (
  path: string,
  algorithm: string = 'sha256',
): Promise<string> => await transport('compute_file_hash', { path, algorithm });

// ── Recent files ────────────────────────────────────────────────────────────

export const addRecentFile = async (path: string): Promise<void> => {
  await transport('add_recent_file', { path });
  window.dispatchEvent(new CustomEvent('recent-files-changed'));
};

export const getRecentFiles = async (limit?: number): Promise<RecentFile[]> =>
  await transport('get_recent_files', { limit: limit ?? null });

export const clearRecentFiles = async (): Promise<void> => await transport('clear_recent_files');

export const removeRecentFile = async (path: string): Promise<void> =>
  await transport('remove_recent_file', { path });

// ── File watcher operations ─────────────────────────────────────────────────

export const watchDirectory = async (path: string, recursive: boolean = false): Promise<string> =>
  await transport('watch_directory', { path, recursive });

export const unwatchDirectory = async (watcherId: string): Promise<void> =>
  await transport('unwatch_directory', { watcherId });

// ── Open dialog ─────────────────────────────────────────────────────────────

export const showOpenDialog = async (options: {
  multiple?: boolean;
  directory?: boolean;
  filters?: Array<{ name: string; extensions: string[] }>;
}): Promise<string[] | null> => {
  try {
    // Use Tauri dialog plugin
    const { open } = await import('@tauri-apps/plugin-dialog');

    const result = await open({
      multiple: options.multiple || false,
      directory: options.directory || false,
      filters: options.filters || [],
    });

    if (result === null) return null;

    return Array.isArray(result) ? result : [result];
  } catch (error) {
    console.error('Error opening dialog:', error);
    return null;
  }
};
