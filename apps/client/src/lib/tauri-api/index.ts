/**
 * TauriAPI facade — re-exports a backward-compatible static class composed
 * from domain-specific modules.  Individual named exports are also available
 * for tree-shaking.
 */

import * as fileSystem from './file-system';
import * as search from './search';
import * as git from './git';
import * as storage from './storage';
import * as system from './system';

// Re-export all types so `import { FileEntry } from '@/lib/tauri-api'` keeps working
export * from '../tauri-api-types';

// Re-export every function individually for tree-shaking
export * from './file-system';
export * from './search';
export * from './git';
export * from './storage';
export * from './system';

// ---------------------------------------------------------------------------
// Backward-compatible static class
// ---------------------------------------------------------------------------

export class TauriAPI {
  // ── File system ─────────────────────────────────────────────────────────
  static readDirectory = fileSystem.readDirectory;
  static getFileProperties = fileSystem.getFileProperties;
  static setFilePermissions = fileSystem.setFilePermissions;
  static compressFiles = fileSystem.compressFiles;
  static getCompressionInfo = fileSystem.getCompressionInfo;
  static extractArchive = fileSystem.extractArchive;
  static getArchiveInfo = fileSystem.getArchiveInfo;
  static extractSelectedEntries = fileSystem.extractSelectedEntries;
  static encryptFile = fileSystem.encryptFile;
  static decryptFile = fileSystem.decryptFile;
  static secureDelete = fileSystem.secureDelete;
  static copy = fileSystem.copy;
  static moveFile = fileSystem.moveFile;
  static rename = fileSystem.rename;
  static bulkRename = fileSystem.bulkRename;
  static removeFile = fileSystem.removeFile;
  static moveToTrash = fileSystem.moveToTrash;
  static openRecycleBin = fileSystem.openRecycleBin;
  static getTrashItems = fileSystem.getTrashItems;
  static restoreFromTrash = fileSystem.restoreFromTrash;
  static emptyTrash = fileSystem.emptyTrash;
  static permanentlyDeleteFromTrash = fileSystem.permanentlyDeleteFromTrash;
  static isDir = fileSystem.isDir;
  static openFile = fileSystem.openFile;
  static fileExists = fileSystem.fileExists;
  static createDirRecursive = fileSystem.createDirRecursive;
  static createFile = fileSystem.createFile;
  static createFileWithContent = fileSystem.createFileWithContent;
  static createSymlink = fileSystem.createSymlink;
  static readTextFile = fileSystem.readTextFile;
  static readBinaryFile = fileSystem.readBinaryFile;
  static calculateFolderSize = fileSystem.calculateFolderSize;
  static getCachedFolderSizes = fileSystem.getCachedFolderSizes;
  static clearFolderSizeCache = fileSystem.clearFolderSizeCache;
  static undoOperation = fileSystem.undoOperation;
  static redoOperation = fileSystem.redoOperation;
  static checkConflicts = fileSystem.checkConflicts;
  static getRenameDest = fileSystem.getRenameDest;
  static copyWithProgress = fileSystem.copyWithProgress;
  static moveWithProgress = fileSystem.moveWithProgress;
  static cancelFileOperation = fileSystem.cancelFileOperation;
  static acceleratedCopyFile = fileSystem.acceleratedCopyFile;
  static acceleratedCopyDirectory = fileSystem.acceleratedCopyDirectory;
  static listenToFileOperationProgress = fileSystem.listenToFileOperationProgress;
  static computeFileHash = fileSystem.computeFileHash;
  static addRecentFile = fileSystem.addRecentFile;
  static getRecentFiles = fileSystem.getRecentFiles;
  static clearRecentFiles = fileSystem.clearRecentFiles;
  static removeRecentFile = fileSystem.removeRecentFile;
  static watchDirectory = fileSystem.watchDirectory;
  static unwatchDirectory = fileSystem.unwatchDirectory;
  static showOpenDialog = fileSystem.showOpenDialog;

  // ── Search ──────────────────────────────────────────────────────────────
  static findFiles = search.findFiles;
  static grepSearch = search.grepSearch;
  static setTokenizerSettings = search.setTokenizerSettings;
  static getTokenizerSettings = search.getTokenizerSettings;
  static rebuildTokenIndex = search.rebuildTokenIndex;
  static searchTokens = search.searchTokens;
  static getTokenizerStats = search.getTokenizerStats;
  static isTokenizerIndexing = search.isTokenizerIndexing;
  static indexDirectory = search.indexDirectory;
  static setSearchContext = search.setSearchContext;
  static addWhitelistedPath = search.addWhitelistedPath;
  static enhancedSearch = search.enhancedSearch;
  static triggerAIIndexing = search.triggerAIIndexing;
  static getAIIndexEntry = search.getAIIndexEntry;

  // ── Git ─────────────────────────────────────────────────────────────────
  static findGitRepository = git.findGitRepository;
  static getRepositoryInfo = git.getRepositoryInfo;
  static getGitStatus = git.getGitStatus;

  // ── Storage ─────────────────────────────────────────────────────────────
  static addBookmark = storage.addBookmark;
  static getFileTags = storage.getFileTags;
  static setFileTags = storage.setFileTags;
  static getAllFileTags = storage.getAllFileTags;
  static getFileTagsBatch = storage.getFileTagsBatch;
  static batchAddTags = storage.batchAddTags;
  static batchRemoveTags = storage.batchRemoveTags;
  static getFileNotes = storage.getFileNotes;
  static addFileNote = storage.addFileNote;
  static updateFileNote = storage.updateFileNote;
  static deleteFileNote = storage.deleteFileNote;
  static batchSetNotes = storage.batchSetNotes;
  static getFileAnnotations = storage.getFileAnnotations;
  static addFileAnnotation = storage.addFileAnnotation;
  static toggleAnnotationResolved = storage.toggleAnnotationResolved;
  static deleteFileAnnotation = storage.deleteFileAnnotation;
  static getFileMetadata = storage.getFileMetadata;
  static setFileMetadata = storage.setFileMetadata;
  static getAllMetadataKeys = storage.getAllMetadataKeys;
  static createChatFile = storage.createChatFile;

  // ── System ──────────────────────────────────────────────────────────────
  static executeCommand = system.executeCommand;
  static openInTerminal = system.openInTerminal;
  static listenToEvent = system.listenToEvent;
  static readSystemTheme = system.readSystemTheme;
  static readThemeOverrides = system.readThemeOverrides;
  static openNewWindow = system.openNewWindow;
  static getSystemInfo = system.getSystemInfo;
  static getUserDirectories = system.getUserDirectories;
  static getRecentFolders = system.getRecentFolders;
  static addToRecentFolders = system.addToRecentFolders;
  static listDrives = system.listDrives;
  static driveHealth = system.driveHealth;
  static mountDrive = system.mountDrive;
  static ejectVolume = system.ejectVolume;
  static getShortcuts = system.getShortcuts;
  static updateShortcut = system.updateShortcut;
  static resetShortcuts = system.resetShortcuts;
  static resetSingleShortcut = system.resetSingleShortcut;
  static getAuditLog = system.getAuditLog;
  static clearAuditLog = system.clearAuditLog;
  static exportAuditLog = system.exportAuditLog;
  static enableVersioning = system.enableVersioning;
  static disableVersioning = system.disableVersioning;
  static createVersion = system.createVersion;
  static listVersions = system.listVersions;
  static restoreVersion = system.restoreVersion;
  static deleteVersion = system.deleteVersion;
  static getVersioningConfig = system.getVersioningConfig;
  static updateVersioningConfig = system.updateVersioningConfig;
  static deleteAllVersions = system.deleteAllVersions;
  static readVersionContent = system.readVersionContent;
  static setDefaultFolderHandler = system.setDefaultFolderHandler;
  static addContextMenuEntry = system.addContextMenuEntry;
  static removeContextMenuEntry = system.removeContextMenuEntry;
  static getShellIntegrationStatus = system.getShellIntegrationStatus;
}
