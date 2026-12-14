import { transport } from '../transport';
import type {
  SearchResult,
  EnhancedSearchResult,
  TokenIndex,
  TokenizerSettings,
  GrepSearchMatch,
  FoundFile,
} from '../tauri-api-types';

// ── Basic search ────────────────────────────────────────────────────────────

export const findFiles = async (pattern: string, searchPath: string): Promise<FoundFile[]> =>
  await transport('find_files', { pattern, searchPath });

export const grepSearch = async (
  query: string,
  searchPath: string,
  maxResults?: number,
): Promise<GrepSearchMatch[]> =>
  await transport('grep_search', { query, searchPath, maxResults: maxResults ?? null });

// ── Tokenizer operations ────────────────────────────────────────────────────

export const setTokenizerSettings = async (settings: TokenizerSettings): Promise<void> =>
  await transport('set_tokenizer_settings', { settings });

export const getTokenizerSettings = async (): Promise<TokenizerSettings> =>
  await transport('get_tokenizer_settings');

export const rebuildTokenIndex = async (): Promise<void> => await transport('rebuild_token_index');

export const searchTokens = async (query: string, limit?: number): Promise<SearchResult[]> =>
  await transport('search_tokens', { query, limit: limit || null });

export const getTokenizerStats = async (): Promise<TokenIndex | null> =>
  await transport('get_tokenizer_stats');

export const isTokenizerIndexing = async (): Promise<boolean> =>
  await transport('is_tokenizer_indexing');

// ── Auto-index a directory (called on navigation) ───────────────────────────

export const indexDirectory = async (path: string, maxDepth?: number): Promise<void> =>
  await transport('index_directory', { path, maxDepth: maxDepth || null });

// ── Search context ──────────────────────────────────────────────────────────

export const setSearchContext = async (path: string): Promise<void> =>
  await transport('set_search_context', { path });

export const addWhitelistedPath = async (path: string): Promise<void> =>
  await transport('add_whitelisted_path', { path });

// ── Structured / enhanced search ────────────────────────────────────────────

export const enhancedSearch = async (
  query: string,
  language?: string,
  limit?: number,
): Promise<EnhancedSearchResult> =>
  await transport('enhanced_search', {
    query,
    language: language || null,
    limit: limit || null,
  });
