import type { FileEntry } from '@/lib/tauri-api';
import { isEditableFile } from '@/lib/editable-files';
import { defaultPreviewFactory } from '@/lib/preview-factory';

/**
 * Whether opening this file (double-click, Enter, right-click → Open) shows it in browse's preview slide rather than
 * handing it to another app: text/code, and anything the preview slide can show (video, audio, images, PDF, …).
 * Right-click → Open in default app is the way to another app.
 */
export const opensInPreview = (file: FileEntry): boolean =>
  !file.is_dir && (isEditableFile(file) || defaultPreviewFactory.canPreview(file));
