import { transport } from '../transport';

// ── Picker mode (browse as another app's file dialog; backend: picker.rs / portal.rs) ──

export interface PickFilter {
  name: string;
  /** Glob patterns, e.g. `*.png`. */
  patterns: string[];
  /** Mime types, e.g. `image/png` or `image/*`. */
  mime_types: string[];
}

export interface PickRequest {
  mode: 'open' | 'save' | 'save_files';
  title: string;
  accept_label: string | null;
  multiple: boolean;
  directory: boolean;
  filters: PickFilter[];
  current_filter: number | null;
  current_folder: string | null;
  current_name: string | null;
  files: string[];
}

export const pickerRequest = async (): Promise<PickRequest | null> =>
  await transport<PickRequest | null>('picker_request');

/** Answer the app and close browse. Empty `paths` = cancel. */
export const pickerFinish = async (paths: string[], filter: number | null): Promise<void> =>
  await transport('picker_finish', { paths, filter });
