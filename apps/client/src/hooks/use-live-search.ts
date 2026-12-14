import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { TauriAPI, type FileEntry, type GrepSearchMatch } from '@/lib/tauri-api';
import { SEARCH_DEBOUNCE_MS } from '@/lib/constants';
import { parseSearchTokens, type ParsedTokens, type TokenChip } from '@/hooks/use-search-tokens';

// ── Types ────────────────────────────────────────────────────────────────────

export type SearchFilterType = 'all' | 'files' | 'folders' | 'documents' | 'images' | 'code';

export interface LiveSearchResult {
  file: FileEntry;
  /** Relevance score: 3 = exact match, 2 = starts with, 1 = contains */
  relevance: number;
  /** Parent directory path */
  parentDir: string;
  /** Relative path from basePath */
  relativePath: string;
}

export interface GroupedResults {
  parentDir: string;
  items: LiveSearchResult[];
}

// ── Extension sets for filter matching ────────────────────────────────────────

const DOCUMENT_EXTENSIONS = new Set([
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'ppt',
  'pptx',
  'odt',
  'ods',
  'odp',
  'rtf',
  'txt',
  'csv',
  'md',
]);

const IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'gif',
  'bmp',
  'svg',
  'webp',
  'ico',
  'tiff',
  'tif',
  'avif',
  'heic',
  'heif',
]);

const CODE_EXTENSIONS = new Set([
  'ts',
  'tsx',
  'js',
  'jsx',
  'rs',
  'py',
  'go',
  'java',
  'c',
  'cpp',
  'h',
  'hpp',
  'cs',
  'rb',
  'php',
  'swift',
  'kt',
  'scala',
  'vue',
  'svelte',
  'css',
  'scss',
  'less',
  'html',
  'json',
  'yaml',
  'yml',
  'toml',
  'xml',
  'sh',
  'bash',
  'sql',
  'lua',
  'r',
  'dart',
  'zig',
  'nim',
]);

// ── Filter helpers ───────────────────────────────────────────────────────────

const matchesFilter = (file: FileEntry, filter: SearchFilterType): boolean => {
  if (filter === 'all') return true;
  if (filter === 'folders') return file.is_dir;
  if (filter === 'files') return !file.is_dir;

  // Extension-based filters only apply to files
  if (file.is_dir) return false;
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (filter === 'documents') return DOCUMENT_EXTENSIONS.has(ext);
  if (filter === 'images') return IMAGE_EXTENSIONS.has(ext);
  if (filter === 'code') return CODE_EXTENSIONS.has(ext);
  return true;
};

// ── Relevance scoring ────────────────────────────────────────────────────────

const scoreRelevance = (name: string, queryParts: string[]): number => {
  const lower = name.toLowerCase();
  let minScore = 3; // Start high and take the minimum across all query parts

  for (const part of queryParts) {
    if (lower === part) {
      // Exact match stays at 3
      continue;
    } else if (lower.startsWith(part)) {
      minScore = Math.min(minScore, 2);
    } else if (lower.includes(part)) {
      minScore = Math.min(minScore, 1);
    } else {
      // Part doesn't match at all
      return 0;
    }
  }

  return minScore;
};

// ── Backend-powered file search ─────────────────────────────────────────────

/** The search words (`kind:`, `ext:`, `size:`, `date:`) a file has to pass. */
const passesTokens = (entry: FileEntry, t: ParsedTokens): boolean => {
  if (t.extensionFilter.length && !t.extensionFilter.includes(entry.file_type)) return false;
  if (t.sizeMin !== undefined && entry.size < t.sizeMin) return false;
  if (t.sizeMax !== undefined && entry.size > t.sizeMax) return false;
  if (t.dateAfter !== undefined && entry.modified < t.dateAfter) return false;
  return true;
};

const searchFiles = async (
  basePath: string,
  searchTerm: string,
  queryParts: string[],
  filter: SearchFilterType,
  tokens: ParsedTokens,
  maxResults: number,
  abortSignal: { aborted: boolean },
): Promise<LiveSearchResult[]> => {
  // Use the Rust find_files command which walks the directory tree in a single IPC call (files only, with their
  // size and modified time)
  let found: { path: string; size: number; modified: number }[];
  try {
    found = await TauriAPI.findFiles(searchTerm, basePath);
  } catch {
    return [];
  }

  if (abortSignal.aborted) return [];

  const results: LiveSearchResult[] = [];

  for (const { path: filePath, size, modified } of found) {
    if (abortSignal.aborted) break;
    if (results.length >= maxResults) break;

    const sep = filePath.includes('/') ? '/' : '\\';
    const pathParts = filePath.split(sep);
    const name = pathParts.pop() || '';

    // Skip hidden files
    if (name.startsWith('.')) continue;

    const parentDir = pathParts.join(sep);
    const ext = name.includes('.') ? name.split('.').pop()!.toLowerCase() : '';

    const entry: FileEntry = {
      name,
      path: filePath,
      is_dir: false, // find_files returns files only
      size,
      modified,
      file_type: ext,
      is_readonly: false,
    };

    if (!matchesFilter(entry, filter)) continue;
    if (!passesTokens(entry, tokens)) continue;

    const relevance = scoreRelevance(name, queryParts);
    if (relevance === 0) continue;

    let relativePath = filePath;
    if (relativePath.startsWith(basePath)) {
      relativePath = relativePath.slice(basePath.length);
      if (relativePath.startsWith('/') || relativePath.startsWith('\\')) {
        relativePath = relativePath.slice(1);
      }
    }

    results.push({
      file: entry,
      relevance,
      parentDir,
      relativePath,
    });
  }

  // Sort by relevance (desc), then name (asc)
  results.sort((a, b) => {
    if (b.relevance !== a.relevance) return b.relevance - a.relevance;
    return a.file.name.toLowerCase().localeCompare(b.file.name.toLowerCase());
  });

  return results;
};

// ── Main hook ────────────────────────────────────────────────────────────────

const MAX_RESULTS = 250; // Fetch slightly more than 200 so we can show "Show more"
const DISPLAY_LIMIT = 200;

export const useLiveSearch = (basePath: string) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LiveSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [activeFilter, setActiveFilter] = useState<SearchFilterType>('all');
  const [displayLimit, setDisplayLimit] = useState(DISPLAY_LIMIT);

  // the search words in the query (kind:, ext:, size:, date:) and the rest, the name to look for
  const tokens = useMemo(() => parseSearchTokens(query), [query]);
  const abortRef = useRef<{ aborted: boolean }>({ aborted: false });
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Reset display limit when query or filter changes
  useEffect(() => {
    setDisplayLimit(DISPLAY_LIMIT);
  }, [query, activeFilter]);

  // Perform the search with debounce
  useEffect(() => {
    // Clear any pending debounce
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    // Abort any in-progress search
    abortRef.current.aborted = true;

    const trimmed = tokens.remainingQuery;

    if (!trimmed && tokens.chips.length === 0) {
      setResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);

    debounceRef.current = setTimeout(async () => {
      const signal = { aborted: false };
      abortRef.current = signal;

      try {
        const queryParts = trimmed.toLowerCase().split(/\s+/).filter(Boolean);
        const searchResults = await searchFiles(
          basePath,
          trimmed,
          queryParts,
          activeFilter,
          tokens,
          MAX_RESULTS,
          signal,
        );

        if (!signal.aborted) {
          setResults(searchResults);
          setIsSearching(false);
        }
      } catch (err) {
        if (!signal.aborted) {
          console.error('Live search error:', err);
          setResults([]);
          setIsSearching(false);
        }
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      abortRef.current.aborted = true;
    };
  }, [tokens, basePath, activeFilter]);

  // Group results by parent directory
  const groupedResults = useMemo((): GroupedResults[] => {
    const limited = results.slice(0, displayLimit);
    const groups = new Map<string, LiveSearchResult[]>();

    for (const result of limited) {
      const group = groups.get(result.parentDir);
      if (group) {
        group.push(result);
      } else {
        groups.set(result.parentDir, [result]);
      }
    }

    return Array.from(groups.entries()).map(([parentDir, items]) => ({
      parentDir,
      items,
    }));
  }, [results, displayLimit]);

  // Count of unique parent dirs in displayed results
  const folderCount = useMemo(() => groupedResults.length, [groupedResults]);

  const resultCount = useMemo(
    () => Math.min(results.length, displayLimit),
    [results.length, displayLimit],
  );

  const totalResultCount = results.length;

  const hasMore = results.length > displayLimit;

  const showMore = useCallback(() => {
    setDisplayLimit((prev) => prev + DISPLAY_LIMIT);
  }, []);

  const clearSearch = useCallback(() => {
    setQuery('');
    setResults([]);
    setIsSearching(false);
    setContentResults([]);
    setIsContentSearching(false);
    setContentSearchTriggered(false);
  }, []);

  // ── Content (grep) search ───────────────────────────────────────────────
  const [contentResults, setContentResults] = useState<GrepSearchMatch[]>([]);
  const [isContentSearching, setIsContentSearching] = useState(false);
  const [contentSearchTriggered, setContentSearchTriggered] = useState(false);

  // Reset content search when query changes
  useEffect(() => {
    setContentResults([]);
    setIsContentSearching(false);
    setContentSearchTriggered(false);
  }, [query, activeFilter]);

  const triggerContentSearch = useCallback(async () => {
    const trimmed = tokens.remainingQuery;
    if (!trimmed) return;

    setIsContentSearching(true);
    setContentSearchTriggered(true);
    setContentResults([]);

    try {
      const grepResults = await TauriAPI.grepSearch(trimmed, basePath, 500);
      // kind:/ext: narrow content matches too (size and date need each file's details: name search only)
      const exts = tokens.extensionFilter;
      setContentResults(
        exts.length
          ? grepResults.filter((m) =>
              exts.includes(m.filename.split('.').pop()?.toLowerCase() ?? ''),
            )
          : grepResults,
      );
    } catch (err) {
      console.error('Content search error:', err);
      setContentResults([]);
    } finally {
      setIsContentSearching(false);
    }
  }, [tokens, basePath]);

  /** Take one search word out of the query (its chip's ✕). */
  const removeToken = useCallback(
    (chip: TokenChip) =>
      setQuery((q) =>
        q
          .replace(`${chip.key}:${chip.rawValue}`, '')
          .replace(/\s{2,}/g, ' ')
          .trim(),
      ),
    [],
  );

  return {
    query,
    setQuery,
    tokens: tokens.chips,
    removeToken,
    results,
    groupedResults,
    isSearching,
    resultCount,
    totalResultCount,
    folderCount,
    activeFilter,
    setActiveFilter,
    hasMore,
    showMore,
    displayLimit,
    clearSearch,
    // Content search
    contentResults,
    isContentSearching,
    contentSearchTriggered,
    triggerContentSearch,
  };
};
