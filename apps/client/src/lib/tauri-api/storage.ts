import { transport } from '../transport';
import type {
  BookmarkEntry,
  FileTag,
  FileNote,
  FileAnnotation,
  CustomMetadataField,
} from '../tauri-api-types';

// ── Bookmark operations ─────────────────────────────────────────────────────

export const addBookmark = async (path: string, name: string): Promise<BookmarkEntry> =>
  await transport('add_bookmark', { path, name });

// ── File Tags operations ────────────────────────────────────────────────────

export const getFileTags = async (path: string): Promise<FileTag[]> =>
  await transport('get_file_tags', { path });

export const setFileTags = async (path: string, tags: FileTag[]): Promise<void> =>
  await transport('set_file_tags', { path, tags });

export const getAllFileTags = async (): Promise<FileTag[]> => await transport('get_all_file_tags');

export const getFileTagsBatch = async (paths: string[]): Promise<Record<string, FileTag[]>> =>
  await transport('get_file_tags_batch', { paths });

// ── Batch tag operations ────────────────────────────────────────────────────

export const batchAddTags = async (paths: string[], tags: FileTag[]): Promise<void> =>
  await transport('batch_add_tags', { paths, tags });

export const batchRemoveTags = async (paths: string[], tagNames: string[]): Promise<void> =>
  await transport('batch_remove_tags', { paths, tagNames });

// ── File Notes operations ───────────────────────────────────────────────────

export const getFileNotes = async (path: string): Promise<FileNote[]> =>
  await transport('get_file_notes', { path });

export const addFileNote = async (
  path: string,
  title: string,
  content: string,
): Promise<FileNote> => await transport('add_file_note', { path, title, content });

export const updateFileNote = async (
  path: string,
  noteId: string,
  title: string,
  content: string,
): Promise<void> => await transport('update_file_note', { path, noteId, title, content });

export const deleteFileNote = async (path: string, noteId: string): Promise<void> =>
  await transport('delete_file_note', { path, noteId });

// ── Batch notes operations ──────────────────────────────────────────────────

export const batchSetNotes = async (
  paths: string[],
  title: string,
  content: string,
  mode: 'replace' | 'append',
): Promise<void> => await transport('batch_set_notes', { paths, title, content, mode });

// ── File Annotations operations ─────────────────────────────────────────────

export const getFileAnnotations = async (path: string): Promise<FileAnnotation[]> =>
  await transport('get_file_annotations', { path });

export const addFileAnnotation = async (path: string, text: string): Promise<FileAnnotation> =>
  await transport('add_file_annotation', { path, text });

export const toggleAnnotationResolved = async (path: string, annotationId: string): Promise<void> =>
  await transport('toggle_annotation_resolved', { path, annotationId });

export const deleteFileAnnotation = async (path: string, annotationId: string): Promise<void> =>
  await transport('delete_file_annotation', { path, annotationId });

// ── Custom Metadata operations ──────────────────────────────────────────────

export const getFileMetadata = async (path: string): Promise<CustomMetadataField[]> =>
  await transport('get_file_metadata', { path });

export const setFileMetadata = async (path: string, fields: CustomMetadataField[]): Promise<void> =>
  await transport('set_file_metadata', { path, fields });

export const getAllMetadataKeys = async (): Promise<string[]> =>
  await transport('get_all_metadata_keys');

// ── Chat-as-Files operations ────────────────────────────────────────────────

export const createChatFile = async (directory: string, title?: string): Promise<string> =>
  await transport('create_chat_file', { directory, title: title || null });
