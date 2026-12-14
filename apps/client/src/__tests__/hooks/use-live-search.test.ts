import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useLiveSearch } from '@/hooks/use-live-search';
import { TauriAPI, type FileEntry } from '@/lib/tauri-api';

// SEARCH_DEBOUNCE_MS is 300 from constants
vi.mock('@/lib/constants', () => ({
  SEARCH_DEBOUNCE_MS: 300,
}));

const makeFile = (name: string, path: string, isDir = false): FileEntry => {
  return {
    name,
    path,
    is_dir: isDir,
    size: 1024,
    modified: 1700000000,
    file_type: isDir ? 'directory' : 'file',
  };
};

describe('useLiveSearch', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('Initial state', () => {
    it('returns empty query and no results initially', () => {
      const { result } = renderHook(() => useLiveSearch('/test'));

      expect(result.current.query).toBe('');
      expect(result.current.results).toEqual([]);
      expect(result.current.isSearching).toBe(false);
      expect(result.current.resultCount).toBe(0);
      expect(result.current.totalResultCount).toBe(0);
      expect(result.current.folderCount).toBe(0);
      expect(result.current.activeFilter).toBe('all');
      expect(result.current.hasMore).toBe(false);
      expect(result.current.displayLimit).toBe(200);
    });

    it('returns grouped results as empty array', () => {
      const { result } = renderHook(() => useLiveSearch('/test'));
      expect(result.current.groupedResults).toEqual([]);
    });
  });

  describe('setQuery', () => {
    it('updates query state immediately', () => {
      const { result } = renderHook(() => useLiveSearch('/test'));

      act(() => {
        result.current.setQuery('hello');
      });

      expect(result.current.query).toBe('hello');
    });

    it('sets isSearching to true when query is non-empty', () => {
      const { result } = renderHook(() => useLiveSearch('/test'));

      act(() => {
        result.current.setQuery('test');
      });

      expect(result.current.isSearching).toBe(true);
    });

    it('clears results and stops searching when query is empty', () => {
      const { result } = renderHook(() => useLiveSearch('/test'));

      act(() => {
        result.current.setQuery('something');
      });

      act(() => {
        result.current.setQuery('');
      });

      expect(result.current.results).toEqual([]);
      expect(result.current.isSearching).toBe(false);
    });

    it('clears results when query is only whitespace', () => {
      const { result } = renderHook(() => useLiveSearch('/test'));

      act(() => {
        result.current.setQuery('   ');
      });

      expect(result.current.results).toEqual([]);
      expect(result.current.isSearching).toBe(false);
    });
  });

  describe('Debounced search', () => {
    it('does not search before debounce delay expires', () => {
      const mockReadDir = vi.mocked(TauriAPI.readDirectory);
      const { result } = renderHook(() => useLiveSearch('/test'));

      act(() => {
        result.current.setQuery('test');
      });

      // Only advance 100ms - not enough
      act(() => {
        vi.advanceTimersByTime(100);
      });

      expect(mockReadDir).not.toHaveBeenCalled();
    });
  });

  describe('Search results', () => {
    it('skips hidden files (starting with .)', async () => {
      const mockReadDir = vi.mocked(TauriAPI.readDirectory);
      mockReadDir.mockResolvedValue([
        makeFile('.hidden', '/base/.hidden'),
        makeFile('visible.txt', '/base/visible.txt'),
      ]);

      const { result } = renderHook(() => useLiveSearch('/base'));

      act(() => {
        result.current.setQuery('hid');
      });

      await act(async () => {
        vi.advanceTimersByTime(300);
        await vi.runAllTimersAsync();
      });

      // .hidden should be skipped
      expect(result.current.results.length).toBe(0);
    });

    it('handles readDirectory errors gracefully', async () => {
      const mockReadDir = vi.mocked(TauriAPI.readDirectory);
      mockReadDir.mockRejectedValue(new Error('Permission denied'));

      const { result } = renderHook(() => useLiveSearch('/base'));

      act(() => {
        result.current.setQuery('test');
      });

      await act(async () => {
        vi.advanceTimersByTime(300);
        await vi.runAllTimersAsync();
      });

      // Should handle gracefully with empty results
      expect(result.current.results).toEqual([]);
      expect(result.current.isSearching).toBe(false);
    });
  });

  describe('Filters', () => {
    it('defaults to "all" filter', () => {
      const { result } = renderHook(() => useLiveSearch('/test'));
      expect(result.current.activeFilter).toBe('all');
    });

    it('allows changing the active filter', () => {
      const { result } = renderHook(() => useLiveSearch('/test'));

      act(() => {
        result.current.setActiveFilter('folders');
      });

      expect(result.current.activeFilter).toBe('folders');
    });

    it('resets displayLimit when filter changes', () => {
      const { result } = renderHook(() => useLiveSearch('/test'));

      act(() => {
        result.current.showMore();
      });

      expect(result.current.displayLimit).toBe(400);

      act(() => {
        result.current.setActiveFilter('images');
      });

      expect(result.current.displayLimit).toBe(200);
    });
  });

  describe('Pagination', () => {
    it('showMore increases displayLimit by 200', () => {
      const { result } = renderHook(() => useLiveSearch('/test'));

      expect(result.current.displayLimit).toBe(200);

      act(() => {
        result.current.showMore();
      });

      expect(result.current.displayLimit).toBe(400);
    });

    it('resets displayLimit when query changes', () => {
      const { result } = renderHook(() => useLiveSearch('/test'));

      act(() => {
        result.current.showMore();
      });

      expect(result.current.displayLimit).toBe(400);

      act(() => {
        result.current.setQuery('new search');
      });

      expect(result.current.displayLimit).toBe(200);
    });
  });

  describe('clearSearch', () => {
    it('resets query, results, and searching state', () => {
      const { result } = renderHook(() => useLiveSearch('/test'));

      act(() => {
        result.current.setQuery('something');
      });

      act(() => {
        result.current.clearSearch();
      });

      expect(result.current.query).toBe('');
      expect(result.current.results).toEqual([]);
      expect(result.current.isSearching).toBe(false);
    });
  });

  // ── Search words: kind:, ext:, size:, date: narrow the results; the rest is the name to find ────────────────
  describe('Search words', () => {
    const now = Math.floor(Date.now() / 1000);
    const found = [
      { path: '/base/report.pdf', size: 5 * 1024 * 1024, modified: now - 3600 }, // 5 MB, an hour ago
      { path: '/base/report-old.pdf', size: 20 * 1024 * 1024, modified: now - 90 * 86400 }, // 20 MB, 3 months ago
      { path: '/base/report.png', size: 200 * 1024, modified: now - 3600 }, // 200 KB image
      { path: '/base/report.ts', size: 2 * 1024, modified: now - 3600 }, // code
    ];

    const search = async (query: string) => {
      const spy = vi.spyOn(TauriAPI, 'findFiles').mockResolvedValue(found);
      const { result } = renderHook(() => useLiveSearch('/base'));
      act(() => {
        result.current.setQuery(query);
      });
      await act(async () => {
        vi.advanceTimersByTime(300);
        await vi.runAllTimersAsync();
      });
      return { result, spy };
    };
    const names = (r: { current: { results: { file: { name: string } }[] } }) =>
      r.current.results.map((x) => x.file.name).sort();

    it('searches the name without the words, and shows them as chips', async () => {
      const { result, spy } = await search('report kind:document');
      expect(spy).toHaveBeenCalledWith('report', '/base');
      expect(result.current.tokens.map((t) => `${t.key}:${t.rawValue}`)).toEqual(['kind:document']);
    });

    it('kind: keeps that kind of file', async () => {
      const { result } = await search('report kind:document');
      expect(names(result)).toEqual(['report-old.pdf', 'report.pdf']);
    });

    it('size: keeps files above or below a size', async () => {
      expect(names((await search('report size:>10mb')).result)).toEqual(['report-old.pdf']);
      expect(names((await search('report size:<1mb')).result)).toEqual(['report.png', 'report.ts']);
    });

    it('date: keeps recently changed files', async () => {
      const { result } = await search('report date:week');
      expect(names(result)).toEqual(['report.pdf', 'report.png', 'report.ts']);
    });

    it('words combine, and work with no name at all', async () => {
      expect(names((await search('kind:document date:month')).result)).toEqual(['report.pdf']);
    });

    it('removing a chip takes the word out of the query', async () => {
      const { result } = await search('report kind:document size:>10mb');
      act(() => {
        result.current.removeToken(result.current.tokens[0]);
      });
      expect(result.current.query).toBe('report size:>10mb');
    });
  });
});
