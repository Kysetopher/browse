// Thin re-export — the real implementation lives in ./tauri-api/ domain modules.
export { TauriAPI } from './tauri-api/index';
export * from './tauri-api-types';
export type { PickFilter, PickRequest } from './tauri-api/picker';
export type { FileActionResult, FileHistoryEntry } from './tauri-api/file-system';
