// ── Core file types ──────────────────────────────────────────────────────────

export interface FileEntry {
  name: string;
  path: string;
  is_dir: boolean;
  size: number;
  modified: number;
  file_type: string;
  mime_type?: string;
  /** Whether the file/directory is read-only. */
  is_readonly: boolean;
}

export interface ConflictFileInfo {
  path: string;
  name: string;
  is_dir: boolean;
  size: number;
  modified: number;
}

export interface ConflictInfo {
  source: ConflictFileInfo;
  destination: ConflictFileInfo;
}

export interface FolderSizeInfo {
  total_size: number;
  file_count: number;
  dir_count: number;
  is_cached: boolean;
  cache_timestamp: number;
}

export interface FileProperties {
  name: string;
  path: string;
  size: number;
  is_dir: boolean;
  created: number;
  modified: number;
  accessed: number;
  readonly: boolean;
  hidden: boolean;
  file_type: string;
  mime_type?: string;
}

export interface Application {
  name: string;
  path: string;
  icon?: string;
  is_default: boolean;
}

// ── Compression / Archive types ──────────────────────────────────────────────

export interface CompressionOptions {
  format: CompressionFormat;
  compression_level?: number;
  password?: string;
  include_hidden: boolean;
  follow_symlinks: boolean;
}

export type CompressionFormat = 'Zip' | 'Tar' | 'TarGz' | 'TarBz2' | 'TarXz' | 'SevenZ' | 'Rar';

export interface CompressionInfo {
  total_files: number;
  total_directories: number;
  total_size: number;
  estimated_compressed_size: number;
}

export interface ExtractionOptions {
  output_directory: string;
  password?: string;
  overwrite_existing: boolean;
  preserve_permissions: boolean;
  include_hidden: boolean;
}

export interface ArchiveInfo {
  format: CompressionFormat;
  total_files: number;
  total_directories: number;
  total_size: number;
  compressed_size: number;
  is_encrypted: boolean;
  created: number;
  modified: number;
  files: ArchiveFileEntry[];
}

export interface ArchiveFileEntry {
  name: string;
  path: string;
  size: number;
  compressed_size: number;
  is_directory: boolean;
  modified: number;
}

// ── Directory / Trash types ──────────────────────────────────────────────────

export interface TrashItem {
  name: string;
  original_path: string;
  deletion_date: number;
  size: number;
  is_dir: boolean;
}

// ── Bulk rename types ────────────────────────────────────────────────────────

export interface BulkRenameResult {
  original_path: string;
  new_path: string;
  original_name: string;
  new_name: string;
  success: boolean;
  error: string | null;
}

// ── Git types ────────────────────────────────────────────────────────────────

// Git history types (mirrors Rust structs in git_history.rs)
export interface GitCommit {
  hash: string;
  short_hash: string;
  author_name: string;
  author_email: string;
  committer_name: string;
  committer_email: string;
  date: string;
  timestamp: number;
  message: string;
  summary: string;
  body?: string;
  parent_hashes: string[];
  files_changed: string[];
  insertions: number;
  deletions: number;
}

export interface GitRepositoryInfo {
  root_path: string;
  current_branch: string;
  remote_url?: string;
  total_commits: number;
  total_contributors: number;
  last_commit?: GitCommit;
  uncommitted_changes: boolean;
  untracked_files: string[];
  modified_files: string[];
  staged_files: string[];
}

export interface GitFileStatus {
  path: string;
  status: string;
}

// ── File comparison types ────────────────────────────────────────────────────

// File comparison result (mirrors Rust struct in comparison_ops.rs — uses camelCase serialization)
export interface FileComparisonResult {
  file1: {
    path: string;
    name: string;
    size: number;
    modified: number;
    hash: string | null;
    content: string | null;
    lines: string[] | null;
    error: string | null;
  };
  file2: {
    path: string;
    name: string;
    size: number;
    modified: number;
    hash: string | null;
    content: string | null;
    lines: string[] | null;
    error: string | null;
  };
  differences: Array<{
    diffType: string;
    line1: number | null;
    line2: number | null;
    content1: string | null;
    content2: string | null;
    context: string[] | null;
    severity: string;
  }>;
  identical: boolean;
  similarity: number;
  comparisonType: string;
  metadata: {
    processingTime: number;
    linesAdded: number;
    linesRemoved: number;
    linesModified: number;
    totalLines1: number;
    totalLines2: number;
    bytesDifferent: number;
    algorithm: string;
  };
}

// ── File versioning types ────────────────────────────────────────────────────

export interface FileVersion {
  version_number: number;
  timestamp: string;
  size: number;
  path: string;
  original_name: string;
}

export interface VersioningConfig {
  enabled_dirs: string[];
  max_versions_per_file: number;
  auto_version_on_save: boolean;
}

// ── Recent file types ────────────────────────────────────────────────────────

export interface RecentFile {
  path: string;
  name: string;
  accessed_at: number;
  file_type: string;
  size: number;
}

// ── Bookmark types ───────────────────────────────────────────────────────────

export interface BookmarkEntry {
  path: string;
  name: string;
  added_at: string; // ISO timestamp
  is_dir: boolean;
}

// ── Tokenizer types ──────────────────────────────────────────────────────────

export interface TokenizerSettings {
  enabled: boolean;
  whitelisted_paths: string[];
  blacklisted_extensions: string[];
  blacklisted_paths: string[];
  max_file_size: number;
  update_interval: number;
  memory_limit_mb: number;
}

export interface FileToken {
  path: string;
  filename: string;
  extension: string;
  content_tokens: string[];
  file_size: number;
  last_modified: number;
  indexed_at: number;
  content_source: string;
}

export interface TokenIndex {
  files: Record<string, FileToken>;
  word_to_files: Record<string, string[]>;
  metadata_files: Record<string, FileMetadata>;
  last_updated: number;
  total_files: number;
  total_tokens: number;
}

export interface FileMetadata {
  path: string;
  filename: string;
  extension: string;
  size: number;
  modified: number;
}

// ── Search types ─────────────────────────────────────────────────────────────

export interface SearchResult {
  path: string;
  filename: string;
  matches: SearchMatch[];
  score: number;
  relevance_type: string; // "exact", "partial", "semantic", "fuzzy"
  snippet?: string;
}

export interface SearchMatch {
  token: string;
  context: string;
  line_number?: number;
}

export interface GrepSearchMatch {
  file: string;
  line: number;
  content: string;
  filename: string;
}

// Phase 1: Structured query types
export type FileTypeFilter = 'Videos' | 'Images' | 'Documents' | 'Code' | 'Audio' | 'Archives';

export interface SizeFilter {
  min_bytes?: number;
  max_bytes?: number;
}

export interface DateFilter {
  after?: number;
  before?: number;
}

export interface StructuredQuery {
  keywords: string[];
  file_type_filter?: FileTypeFilter;
  size_filter?: SizeFilter;
  date_filter?: DateFilter;
  extension_filter: string[];
  content_source_filter?: string;
  sort_hint?: string;
}

export interface EnhancedSearchResult {
  results: SearchResult[];
  parsed_query: StructuredQuery;
  total_scanned: number;
}

// ── AI Index types ───────────────────────────────────────────────────────────

export interface AIIndexEntry {
  path: string;
  description?: string;
  extracted_text?: string;
  tags: string[];
  model_used: string;
  indexed_at: number;
}

// ── Progress types ───────────────────────────────────────────────────────────

export interface IndexingProgress {
  current_file: string;
  processed_files: number;
  total_files: number;
  current_tokens: number;
  total_tokens: number;
  progress_percentage: number;
  status: string;
}

export interface FileOperationProgress {
  operation_id: string;
  operation_type: string;
  source_path: string;
  destination_path?: string;
  current_file: string;
  bytes_processed: number;
  total_bytes: number;
  files_processed: number;
  total_files: number;
  progress_percentage: number;
  speed_bytes_per_second: number;
  estimated_remaining_seconds?: number;
  status: 'Starting' | 'InProgress' | 'Completed' | 'Failed' | 'Cancelled' | 'Paused';
  error_message?: string;
  copy_strategy?: string;
  hardware_acceleration: boolean;
}

// ── Shortcut types ───────────────────────────────────────────────────────────

export type ShortcutAction =
  // File operations
  | 'Copy'
  | 'Cut'
  | 'Paste'
  | 'Delete'
  | 'Rename'
  | 'NewFile'
  | 'NewFolder'
  | 'Duplicate'
  // Navigation
  | 'NavigateUp'
  | 'NavigateBack'
  | 'NavigateForward'
  | 'GoHome'
  | 'GoToPath'
  // View operations
  | 'Refresh'
  | 'ToggleHiddenFiles'
  | 'TogglePreview'
  | 'ToggleLeftSidebar'
  | 'ToggleRightSidebar'
  | 'ToggleBottomPanel'
  | 'SwitchViewMode'
  | 'ZoomIn'
  | 'ZoomOut'
  // Search and filter
  | 'Search'
  | 'QuickSearch'
  | 'NaturalLanguageSearch'
  | 'FilterFiles'
  | 'ClearFilter'
  // Selection
  | 'SelectAll'
  | 'ClearSelection'
  | 'InvertSelection'
  // Application operations
  | 'OpenSettings'
  | 'ToggleFullscreen'
  | 'Quit'
  | 'NewWindow'
  | 'CloseTab'
  | 'NextTab'
  | 'PreviousTab'
  // Terminal / AI
  | 'OpenTerminal'
  | 'OpenAIAssistant'
  | 'OpenExtensions'
  // Extension operations
  | {
      ExtensionAction: { extension_id: string; action_id: string; params?: Record<string, string> };
    }
  // Legacy
  | 'Save'
  | 'SaveAs'
  | 'Open'
  | 'OpenWith'
  | 'Properties'
  | 'FocusExplorer'
  | 'FocusSearch'
  | 'Minimize'
  | 'Maximize'
  | 'Cancel'
  | 'Undo'
  | 'Redo';

export interface ShortcutBinding {
  id: string;
  keys: string[];
  action: ShortcutAction;
  context: string | null;
  enabled: boolean;
  profile: string;
  description?: string;
  global: boolean;
  key_combination: string;
}

// ── File Tags types ──────────────────────────────────────────────────────────

export interface FileTag {
  name: string;
  color: string; // hex color e.g. "var(--color-primary)"
}

// ── File Notes types ─────────────────────────────────────────────────────────

export interface FileNote {
  id: string;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
}

// ── File Annotations types ───────────────────────────────────────────────────

export interface FileAnnotation {
  id: string;
  text: string;
  author: string;
  created_at: string;
  resolved: boolean;
}

// ── Custom Metadata types ────────────────────────────────────────────────────

export interface CustomMetadataField {
  key: string;
  value: string;
  field_type: string;
}

// ── Audit types ──────────────────────────────────────────────────────────────

export interface AuditEntry {
  id: number;
  timestamp: string;
  operation: string;
  paths: string[];
  user: string;
  details: string | null;
  success: boolean;
}

export interface AuditLogQuery {
  entries: AuditEntry[];
  total: number;
}
