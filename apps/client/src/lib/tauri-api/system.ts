import { transport, listenToEvent as transportListen } from '../transport';
import type {
  ShortcutBinding,
  FileVersion,
  VersioningConfig,
  AuditLogQuery,
} from '../tauri-api-types';

// ── Terminal operations ─────────────────────────────────────────────────────

export const executeCommand = async (
  command: string,
  workingDir: string,
): Promise<{
  stdout: string;
  stderr: string;
  exit_code: number;
}> => await transport('execute_command', { command, workingDir });

export const openInTerminal = async (path: string): Promise<void> =>
  await transport('open_in_terminal', { path });

// ── Event listener operations ───────────────────────────────────────────────

export const listenToEvent = async <T>(
  eventName: string,
  callback: (payload: T) => void,
): Promise<() => void> => transportListen<T>(eventName, callback);

// ── Window / App operations ─────────────────────────────────────────────────

export const openNewWindow = async (path?: string): Promise<void> =>
  await transport('open_new_window', { path: path ?? null });
export const readSystemTheme = async (): Promise<string> => await transport('read_system_theme');
export const readThemeOverrides = async (): Promise<Record<string, string>> =>
  JSON.parse(await transport<string>('read_theme_overrides'));

export const getSystemInfo = async (): Promise<{
  os: string;
  arch: string;
  version: string;
  hostname: string;
}> => await transport('get_system_info');

// ── User directory operations ───────────────────────────────────────────────

export const getUserDirectories = async (): Promise<{
  home: string;
  documents: string;
  downloads: string;
  desktop: string;
  pictures: string;
  videos: string;
  music: string;
}> => await transport('get_user_directories');

export const getRecentFolders = async (): Promise<string[]> =>
  await transport('get_recent_folders');

export const addToRecentFolders = async (path: string): Promise<void> =>
  await transport('add_to_recent_folders', { path });

// ── Drives ──────────────────────────────────────────────────────────────────

export interface DriveEntry {
  letter: string;
  label: string;
  /** The mount point, or `xplorer://drive/<device>` for a partition that is not mounted. */
  path: string;
  total_space: number;
  free_space: number;
  device: string;
  fstype: string;
  mounted: boolean;
  /** `system` | `nvme` | `ssd` | `hdd` | `usb` | `optical`; empty when unknown. */
  kind: string;
}

export const listDrives = async (): Promise<DriveEntry[]> => await transport('list_drives');

/** `lsblk` JSON for one node (all columns); fields are snake/lowercase as lsblk prints them. */
export type BlockInfo = Record<
  string,
  string | number | boolean | null | (string | null)[] | undefined
>;

/** Details of one partition and the disk it is on; `smart` is smartctl's JSON report when readable. */
export interface DriveHealth {
  device: string;
  disk_device: string;
  partition: BlockInfo;
  disk: BlockInfo;
  smart: Record<string, any> | null; // eslint-disable-line @typescript-eslint/no-explicit-any
  smart_error: string | null;
}

export const driveHealth = async (device: string): Promise<DriveHealth> =>
  await transport('drive_health', { device });

/** Mount a partition (no password); resolves to the folder it was mounted at. */
export const mountDrive = async (device: string): Promise<string> =>
  await transport('mount_drive', { device });

export const ejectVolume = async (path: string): Promise<void> =>
  await transport('eject_volume', { path });

// ── Shortcut operations ─────────────────────────────────────────────────────

export const getShortcuts = async (): Promise<ShortcutBinding[]> =>
  await transport('get_shortcuts');

export const updateShortcut = async (binding: ShortcutBinding): Promise<void> =>
  await transport('update_shortcut', { binding });

export const resetShortcuts = async (profileId?: string): Promise<void> =>
  await transport('reset_shortcuts', { profileId: profileId ?? null });

export const resetSingleShortcut = async (shortcutId: string): Promise<ShortcutBinding> =>
  await transport('reset_single_shortcut', { shortcutId });

// ── Audit log operations ────────────────────────────────────────────────────

export const getAuditLog = async (
  limit?: number,
  offset?: number,
  operationFilter?: string,
  dateFrom?: string,
  dateTo?: string,
): Promise<AuditLogQuery> =>
  await transport('get_audit_log', { limit, offset, operationFilter, dateFrom, dateTo });

export const clearAuditLog = async (): Promise<void> => await transport('clear_audit_log');

export const exportAuditLog = async (outputPath: string): Promise<void> =>
  await transport('export_audit_log', { outputPath });

// ── File versioning operations ──────────────────────────────────────────────

export const enableVersioning = async (directory: string): Promise<void> =>
  await transport('enable_versioning', { directory });

export const disableVersioning = async (directory: string): Promise<void> =>
  await transport('disable_versioning', { directory });

export const createVersion = async (filePath: string): Promise<FileVersion> =>
  await transport('create_version', { filePath });

export const listVersions = async (filePath: string): Promise<FileVersion[]> =>
  await transport('list_versions', { filePath });

export const restoreVersion = async (filePath: string, versionNumber: number): Promise<void> =>
  await transport('restore_version', { filePath, versionNumber });

export const deleteVersion = async (filePath: string, versionNumber: number): Promise<void> =>
  await transport('delete_version', { filePath, versionNumber });

export const getVersioningConfig = async (): Promise<VersioningConfig> =>
  await transport('get_versioning_config');

export const updateVersioningConfig = async (config: VersioningConfig): Promise<void> =>
  await transport('update_versioning_config', { config });

export const deleteAllVersions = async (filePath: string): Promise<number> =>
  await transport('delete_all_versions', { filePath });

export const readVersionContent = async (
  filePath: string,
  versionNumber: number,
): Promise<string> => await transport('read_version_content', { filePath, versionNumber });

// ── Shell integration (Windows) ─────────────────────────────────────────────

export const setDefaultFolderHandler = async (enable: boolean): Promise<void> =>
  await transport('set_default_folder_handler', { enable });

export const addContextMenuEntry = async (): Promise<void> =>
  await transport('add_context_menu_entry', {});

export const removeContextMenuEntry = async (): Promise<void> =>
  await transport('remove_context_menu_entry', {});

export const getShellIntegrationStatus = async (): Promise<{
  is_default_handler: boolean;
  context_menu_installed: boolean;
}> => await transport('get_shell_integration_status', {});
