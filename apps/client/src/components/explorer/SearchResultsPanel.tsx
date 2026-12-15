import { Badge, SearchField } from '@chris/ui';
import React, { useRef, useCallback, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useVirtualizer } from '@tanstack/react-virtual';

// Auto-trigger content search when local filename search returns nothing
const AutoContentSearch = ({ trigger }: { trigger: () => void }) => {
  const calledRef = useRef(false);
  useEffect(() => {
    if (!calledRef.current) {
      calledRef.current = true;
      trigger();
    }
  }, [trigger]);
  return null;
};
import { useLiveSearch, type LiveSearchResult } from '@/hooks/use-live-search';
import type { FileEntry, SearchResult, GrepSearchMatch } from '@/lib/tauri-api';
import { useAiSearch } from '@/hooks/use-search-results';
import { ResultRow, AIResultRow, GroupHeader, Spinner } from './search-results/SearchResultItem';

// ── Types ────────────────────────────────────────────────────────────────────

export type SearchMode = 'local' | 'ai';

interface SearchResultsPanelProps {
  basePath: string;
  navigateToPath: (path: string) => void;
  onFileSelect: (file: FileEntry) => void;
  onFileOpen?: (file: FileEntry) => void;
  width?: number;
  /** Called when the query becomes empty / non-empty, so the parent can swap its content for the results. */
  onActiveChange?: (active: boolean) => void;
}

export interface SearchResultsPanelHandle {
  focus: () => void;
}

// ── Main component ───────────────────────────────────────────────────────────

const SearchResultsPanel = React.forwardRef<SearchResultsPanelHandle, SearchResultsPanelProps>(
  function SearchResultsPanel(
    { basePath, navigateToPath, onFileSelect, onFileOpen, width, onActiveChange },
    ref,
  ) {
    const { t } = useTranslation();
    // The sidebar search is filename/content search only; the AI branches below are no longer reachable from the UI.
    const searchMode = 'local' as SearchMode;

    // ── Local search ────────────────────────────────────────────────────────
    const {
      query: localQuery,
      setQuery: setLocalQuery,
      tokens,
      removeToken,
      groupedResults,
      isSearching: isLocalSearching,
      resultCount: localResultCount,
      totalResultCount: localTotalResultCount,
      folderCount,
      hasMore,
      showMore,
      clearSearch: clearLocalSearch,
      contentResults,
      isContentSearching,
      contentSearchTriggered,
      triggerContentSearch,
    } = useLiveSearch(basePath);

    // ── AI search ───────────────────────────────────────────────────────────
    const {
      aiQuery,
      setAiQuery,
      aiResults,
      isAiSearching,
      aiParsedInfo,
      matchedItems,
      provider: aiProvider,
      searchTermsUsed,
      handleAiResultSelect,
      clearAiSearch,
    } = useAiSearch(basePath);

    const inputRef = useRef<HTMLInputElement>(null);
    const scrollContainerRef = useRef<HTMLDivElement>(null);

    // Expose focus method via ref
    React.useImperativeHandle(ref, () => ({
      focus: () => {
        inputRef.current?.focus();
      },
    }));

    // Unified query getter/setter based on mode
    const query = searchMode === 'local' ? localQuery : aiQuery;
    const setQuery = searchMode === 'local' ? setLocalQuery : setAiQuery;
    const isSearching = searchMode === 'local' ? isLocalSearching : isAiSearching;

    // Build a flat list of renderable items for virtualization (local mode):
    type FlatItem =
      | { type: 'group-header'; parentDir: string }
      | { type: 'result'; item: LiveSearchResult };

    const flatItems: FlatItem[] = useMemo(() => {
      const items: FlatItem[] = [];
      for (const group of groupedResults) {
        items.push({ type: 'group-header', parentDir: group.parentDir });
        for (const item of group.items) {
          items.push({ type: 'result', item });
        }
      }
      return items;
    }, [groupedResults]);

    // Virtualizer (local mode only)
    const virtualizer = useVirtualizer({
      count: searchMode === 'local' ? flatItems.length + (hasMore ? 1 : 0) : 0,
      getScrollElement: () => scrollContainerRef.current,
      estimateSize: (index: number) => {
        if (index >= flatItems.length) return 32;
        const item = flatItems[index];
        return item.type === 'group-header' ? 28 : 26;
      },
      overscan: 10,
    });

    // Focus input on mount, unless a text field already has focus (a Save dialog's name field: typing goes there)
    useEffect(() => {
      const timer = setTimeout(() => {
        const active = document.activeElement as HTMLElement | null;
        const typing =
          !!active &&
          (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable);
        if (!typing || active === inputRef.current) inputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }, []);

    // Handle navigating to a file's parent and selecting it (local mode)
    const handleNavigateToResult = useCallback(
      (parentDir: string, file: FileEntry) => {
        navigateToPath(parentDir);
        onFileSelect(file);
      },
      [navigateToPath, onFileSelect],
    );

    // Handle double-click to open file
    const handleDoubleClickResult = useCallback(
      (file: FileEntry) => {
        if (onFileOpen) {
          onFileOpen(file);
        }
      },
      [onFileOpen],
    );

    // Handle AI result selection
    const onAiResultSelect = useCallback(
      (result: SearchResult) => {
        handleAiResultSelect(result, navigateToPath, onFileSelect);
      },
      [handleAiResultSelect, navigateToPath, onFileSelect],
    );

    // Clear search for current mode
    const clearSearch = useCallback(() => {
      if (searchMode === 'local') {
        clearLocalSearch();
      } else {
        clearAiSearch();
      }
    }, [searchMode, clearLocalSearch, clearAiSearch]);

    // Keyboard navigation
    const handleInputKeyDown = useCallback(
      (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (searchMode === 'local') {
            for (const flatItem of flatItems) {
              if (flatItem.type === 'result') {
                handleNavigateToResult(flatItem.item.parentDir, flatItem.item.file);
                break;
              }
            }
          } else if (aiResults.length > 0) {
            onAiResultSelect(aiResults[0]);
          }
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          const firstResultEl = scrollContainerRef.current?.querySelector(
            '[role="option"]',
          ) as HTMLElement;
          if (firstResultEl) {
            firstResultEl.focus();
          }
        } else if (e.key === 'Escape') {
          e.preventDefault();
          clearSearch();
        }
      },
      [searchMode, flatItems, aiResults, handleNavigateToResult, onAiResultSelect, clearSearch],
    );

    const noQuery = !query.trim();
    useEffect(() => {
      onActiveChange?.(!noQuery);
    }, [noQuery, onActiveChange]);
    const resultCount = searchMode === 'local' ? localResultCount : aiResults.length;
    const noResults = !noQuery && !isSearching && resultCount === 0;

    return (
      <div
        className="flex min-h-0 flex-col overflow-hidden"
        style={{ flex: noQuery ? '0 0 auto' : '1 1 0', width: width ?? '100%' }}
      >
        {/* Search input */}
        <SearchInput
          searchMode={searchMode}
          query={query}
          setQuery={setQuery}
          isSearching={isSearching}
          onKeyDown={handleInputKeyDown}
          inputRef={inputRef}
        />

        {/* search words in the query (kind:, ext:, size:, date:), each removable */}
        {searchMode === 'local' && tokens.length > 0 && (
          <div className="flex flex-wrap gap-1 px-2 pb-1.5" aria-label="Search filters">
            {tokens.map((chip) => (
              <Badge
                key={`${chip.key}:${chip.rawValue}`}
                onRemove={() => removeToken(chip)}
                removeLabel={`Remove ${chip.key}:${chip.rawValue}`}
              >
                {chip.key}:{chip.rawValue}
              </Badge>
            ))}
          </div>
        )}

        {/* AI search info */}
        {searchMode === 'ai' && !noQuery && (
          <SearchStatusBar isSearching={isAiSearching} noResults={noResults} query={query}>
            {isAiSearching ? (
              <>
                <Spinner />
                <span>{t('search.aiThinking')}</span>
              </>
            ) : noResults ? (
              <span>No results for &apos;{query}&apos;</span>
            ) : aiResults.length > 0 ? (
              <div className="flex flex-col gap-1">
                <span>
                  {aiResults.length} result{aiResults.length !== 1 ? 's' : ''}
                  {aiProvider && aiProvider !== 'fallback' && aiProvider !== 'cancelled' && (
                    <span
                      className="ml-1.5 px-1.5 py-0.5 text-[10px] opacity-60"
                      style={{
                        background: 'color-mix(in srgb, var(--color-primary) 10%, transparent)',
                      }}
                    >
                      {t('search.aiProvider', { provider: aiProvider })}
                    </span>
                  )}
                  {aiProvider === 'fallback' && (
                    <span className="ml-1.5 text-[10px] opacity-50">
                      {t('search.aiNoProvider')}
                    </span>
                  )}
                </span>
                {aiParsedInfo && <span className="text-xs opacity-70">{aiParsedInfo}</span>}
                {searchTermsUsed.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {searchTermsUsed.map((term) => (
                      <span
                        key={term}
                        className="text-muted-foreground px-1.5 py-0.5 text-[10px]"
                        style={{
                          background: 'color-mix(in srgb, var(--color-primary) 10%, transparent)',
                        }}
                      >
                        {term}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ) : null}
          </SearchStatusBar>
        )}

        {/* Result count / status (local mode) */}
        {searchMode === 'local' && !noQuery && (
          <SearchStatusBar
            isSearching={isLocalSearching || isContentSearching}
            noResults={noResults && !contentSearchTriggered}
            query={query}
          >
            {isLocalSearching ? (
              <>
                <Spinner />
                <span>Searching...</span>
              </>
            ) : isContentSearching ? (
              <>
                <Spinner />
                <span>Searching file contents...</span>
              </>
            ) : contentSearchTriggered && contentResults.length > 0 ? (
              <span>
                Found {contentResults.length} content match{contentResults.length !== 1 ? 'es' : ''}
              </span>
            ) : noResults && !contentSearchTriggered ? (
              <span>No files matching &apos;{query}&apos;</span>
            ) : localResultCount > 0 ? (
              <span>
                Found {localResultCount} file{localResultCount !== 1 ? 's' : ''} in {folderCount}{' '}
                folder
                {folderCount !== 1 ? 's' : ''}
                {localTotalResultCount > localResultCount && <> ({localTotalResultCount} total)</>}
              </span>
            ) : (
              <span>No results for &apos;{query}&apos;</span>
            )}
          </SearchStatusBar>
        )}

        {/* Results list */}
        <div
          ref={scrollContainerRef}
          className="min-h-0 flex-1 overflow-auto"
          style={{ display: noQuery ? 'none' : undefined }}
          role="listbox"
          aria-label="Search results"
        >
          {noQuery ? (
            <EmptyState searchMode={searchMode} />
          ) : isSearching && resultCount === 0 ? (
            <div className="text-muted-foreground flex items-center justify-center gap-2 px-4 py-8">
              <Spinner />
              <span className="text-sm">
                {searchMode === 'ai' ? t('search.aiThinking') : 'Searching...'}
              </span>
            </div>
          ) : noResults && searchMode === 'local' && !contentSearchTriggered ? (
            <AutoContentSearch trigger={triggerContentSearch} />
          ) : noResults && (searchMode === 'ai' || contentSearchTriggered) ? (
            <NoResultsState query={query} searchMode={searchMode} />
          ) : searchMode === 'ai' ? (
            <div>
              {matchedItems.length > 0 && (
                <div
                  className="text-muted-foreground px-2 py-1 text-[10px] font-semibold uppercase"
                  style={{ letterSpacing: '0.5px' }}
                >
                  {t('search.aiMatchedItems')}
                </div>
              )}
              {aiResults.map((result) => (
                <div
                  key={result.path}
                  style={
                    matchedItems.includes(result.filename)
                      ? {
                          borderLeft: '2px solid var(--color-foreground)',
                          background: 'color-mix(in srgb, var(--color-primary) 5%, transparent)',
                        }
                      : undefined
                  }
                >
                  <AIResultRow result={result} query={aiQuery} onSelect={onAiResultSelect} />
                </div>
              ))}
            </div>
          ) : (
            <div className="relative w-full" style={{ height: `${virtualizer.getTotalSize()}px` }}>
              {virtualizer.getVirtualItems().map((virtualRow) => {
                const index = virtualRow.index;

                if (index >= flatItems.length) {
                  return (
                    <div
                      key="show-more"
                      className="absolute top-0 left-0 flex w-full items-center justify-center"
                      style={{
                        height: `${virtualRow.size}px`,
                        transform: `translateY(${virtualRow.start}px)`,
                      }}
                    >
                      <button
                        onClick={showMore}
                        style={{ transition: 'background 0.15s' }}
                        className="hover:bg-hover active:bg-pressed border-border text-foreground cursor-pointer border bg-transparent px-3 py-1 text-xs active:transition-none"
                      >
                        Show more... ({localTotalResultCount - localResultCount} remaining)
                      </button>
                    </div>
                  );
                }

                const flatItem = flatItems[index];

                if (flatItem.type === 'group-header') {
                  return (
                    <div
                      key={`header-${flatItem.parentDir}`}
                      className="absolute top-0 left-0 w-full"
                      style={{
                        height: `${virtualRow.size}px`,
                        transform: `translateY(${virtualRow.start}px)`,
                      }}
                    >
                      <GroupHeader parentDir={flatItem.parentDir} basePath={basePath} />
                    </div>
                  );
                }

                return (
                  <div
                    key={flatItem.item.file.path}
                    className="absolute top-0 left-0 w-full"
                    style={{
                      height: `${virtualRow.size}px`,
                      transform: `translateY(${virtualRow.start}px)`,
                    }}
                  >
                    <ResultRow
                      item={flatItem.item}
                      query={localQuery}
                      onNavigate={handleNavigateToResult}
                      onDoubleClick={handleDoubleClickResult}
                    />
                  </div>
                );
              })}
            </div>
          )}

          {/* Content search results (grep fallback) */}
          {searchMode === 'local' &&
            contentSearchTriggered &&
            !isContentSearching &&
            contentResults.length > 0 && (
              <ContentSearchResults
                results={contentResults}
                query={localQuery}
                onFileSelect={(filePath) => {
                  const sep = filePath.includes('/') ? '/' : '\\';
                  const parts = filePath.split(sep);
                  const name = parts.pop() || '';
                  const parentDir = parts.join(sep);
                  const ext = name.split('.').pop()?.toLowerCase() || '';
                  const entry: FileEntry = {
                    name,
                    path: filePath,
                    is_dir: false,
                    size: 0,
                    modified: 0,
                    file_type: ext,
                    is_readonly: false,
                  };
                  navigateToPath(parentDir);
                  onFileSelect(entry);
                }}
              />
            )}

          {/* Content search: searching spinner */}
          {searchMode === 'local' && isContentSearching && (
            <div className="text-muted-foreground flex items-center justify-center gap-2 px-4 py-8">
              <Spinner />
              <span className="text-sm">Searching file contents...</span>
            </div>
          )}

          {/* Content search: no results after search */}
          {searchMode === 'local' &&
            contentSearchTriggered &&
            !isContentSearching &&
            contentResults.length === 0 &&
            localResultCount === 0 && (
              <div className="text-muted-foreground flex flex-col items-center justify-center gap-1 px-4 py-6">
                <span className="text-sm">No content matches for &apos;{localQuery}&apos;</span>
                <span className="text-xs opacity-70">Try a shorter or different search term</span>
              </div>
            )}
        </div>
      </div>
    );
  },
);

export default React.memo(SearchResultsPanel);

// ── Sub-components ─────────────────────────────────────────────────────────────

const SearchInput = ({
  searchMode,
  query,
  setQuery,
  isSearching,
  onKeyDown,
  inputRef,
}: {
  searchMode: SearchMode;
  query: string;
  setQuery: (q: string) => void;
  isSearching: boolean;
  onKeyDown: (e: React.KeyboardEvent) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
}) => (
  <div className="px-2 pt-2 pb-1">
    <SearchField
      ref={inputRef}
      value={query}
      onChange={setQuery}
      onKeyDown={onKeyDown}
      icon={searchMode === 'local' ? 'search' : 'sparkles'}
      loading={isSearching}
      placeholder={
        searchMode === 'local' ? 'Search files and folders...' : 'Natural language search...'
      }
      aria-label={searchMode === 'local' ? 'Search files and folders' : 'AI search'}
    />
  </div>
);

const SearchStatusBar = ({
  children,
}: {
  children: React.ReactNode;
  isSearching?: boolean;
  noResults?: boolean;
  query?: string;
}) => (
  <div className="text-muted-foreground border-border flex items-center gap-1.5 border-b px-2 py-1 text-[10px]">
    {children}
  </div>
);

const EmptyState = ({ searchMode }: { searchMode: SearchMode }) => (
  <div className="text-muted-foreground flex flex-col items-center justify-center gap-3 px-4 py-8">
    {searchMode === 'local' ? (
      <>
        <svg
          width="40"
          height="40"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="opacity-40"
        >
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <span className="text-center text-sm">Type to search files and folders</span>
        <span className="text-center text-[10px] opacity-70">
          Ctrl+Shift+F to toggle this panel
        </span>
      </>
    ) : (
      <>
        <svg
          width="40"
          height="40"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="opacity-40"
        >
          <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
          <path d="M5 3v4" />
          <path d="M19 17v4" />
          <path d="M3 5h4" />
          <path d="M17 19h4" />
        </svg>
        <span className="text-center text-sm">AI-powered search</span>
        <span className="max-w-50 text-center text-[10px] opacity-70">
          Try natural language like &quot;large images from last week&quot; or &quot;recently
          modified code files&quot;
        </span>
      </>
    )}
  </div>
);

const NoResultsState = ({
  query,
  searchMode,
  onSearchContents,
  isContentSearching,
}: {
  query: string;
  searchMode: SearchMode;
  onSearchContents?: () => void;
  isContentSearching?: boolean;
}) => (
  <div className="text-muted-foreground flex flex-col items-center justify-center gap-2 px-4 py-8">
    <svg
      width="32"
      height="32"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="opacity-40"
    >
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
      <line x1="8" y1="11" x2="14" y2="11" />
    </svg>
    <span className="text-center text-sm">No files matching &apos;{query}&apos;</span>
    {searchMode === 'local' && onSearchContents && (
      <button
        onClick={onSearchContents}
        disabled={isContentSearching}
        className="text-foreground border-border mt-1 flex items-center gap-1 border bg-transparent px-3 py-1 text-xs"
        style={{ cursor: isContentSearching ? 'wait' : 'pointer', transition: 'all 0.15s' }}
      >
        {isContentSearching ? (
          <>
            <Spinner />
            Searching contents...
          </>
        ) : (
          <>
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
            Search in file contents
          </>
        )}
      </button>
    )}
  </div>
);

const ContentSearchResults = ({
  results,
  query,
  onFileSelect,
}: {
  results: GrepSearchMatch[];
  query: string;
  onFileSelect: (filePath: string) => void;
}) => {
  // Group results by file
  const grouped = useMemo(() => {
    const groups = new Map<string, GrepSearchMatch[]>();
    for (const match of results) {
      const existing = groups.get(match.file);
      if (existing) {
        existing.push(match);
      } else {
        groups.set(match.file, [match]);
      }
    }
    return Array.from(groups.entries());
  }, [results]);

  const queryLower = query.toLowerCase();

  const highlightContent = (text: string): React.ReactNode => {
    if (!queryLower) return text;
    const escaped = queryLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escaped})`, 'gi');
    const parts = text.split(regex);
    return parts.map((part, i) =>
      part.toLowerCase() === queryLower ? (
        <mark
          // eslint-disable-next-line react/no-array-index-key
          key={i}
          className="px-0.5 py-0 text-inherit"
          style={{ backgroundColor: 'color-mix(in srgb, var(--color-warn) 30%, transparent)' }}
        >
          {part}
        </mark>
      ) : (
        // eslint-disable-next-line react/no-array-index-key
        <React.Fragment key={i}>{part}</React.Fragment>
      ),
    );
  };

  return (
    <div className="border-border border-t">
      <div
        className="text-muted-foreground border-border border-b px-2 py-1.5 text-[10px] font-semibold uppercase"
        style={{
          letterSpacing: '0.05em',
          background: 'color-mix(in srgb, var(--color-primary) 5%, transparent)',
        }}
      >
        Content matches ({results.length})
      </div>
      {grouped.map(([filePath, matches]) => (
        <div key={filePath}>
          {/* File header */}
          <button
            onClick={() => onFileSelect(filePath)}
            style={{
              background: 'color-mix(in srgb, var(--color-primary) 8%, transparent)',
              transition: 'background 0.15s',
            }}
            className="hover:bg-hover active:bg-pressed text-foreground border-border flex w-full cursor-pointer items-center gap-1 border-0 border-b px-2 py-1 text-left text-xs font-medium active:transition-none"
            title={filePath}
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
            <span className="overflow-hidden text-ellipsis whitespace-nowrap">
              {matches[0].filename}
            </span>
          </button>
          {/* Matching lines */}
          {matches.map((match) => (
            <button
              key={`${match.file}:${match.line}`}
              onClick={() => onFileSelect(match.file)}
              style={{ transition: 'background 0.15s' }}
              className="hover:bg-hover active:bg-pressed text-foreground border-border/30 flex w-full cursor-pointer items-baseline gap-2 border-0 border-b bg-transparent pt-0.5 pr-2 pb-0.5 pl-6 text-left text-xs leading-5 active:transition-none"
              title={`${match.file}:${match.line}`}
            >
              <span className="text-muted-foreground min-w-8 shrink-0 text-right font-mono text-[10px]">
                {match.line}
              </span>
              <span className="overflow-hidden font-mono text-xs text-ellipsis whitespace-nowrap">
                {highlightContent(match.content.trim())}
              </span>
            </button>
          ))}
        </div>
      ))}
    </div>
  );
};
