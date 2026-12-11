import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useSizePercentiles } from '@/hooks/use-size-percentiles';
import type { FileEntry } from '@/lib/tauri-api';

const makeFile = (name: string, size: number, isDir = false): FileEntry => {
  return {
    name,
    path: `/test/${name}`,
    is_dir: isDir,
    size,
    modified: 1700000000,
    file_type: isDir ? 'directory' : 'file',
  };
};

describe('useSizePercentiles', () => {
  describe('Empty Input', () => {
    it('returns an empty map for no files', () => {
      const { result } = renderHook(() => useSizePercentiles([]));

      expect(result.current.size).toBe(0);
    });
  });

  describe('Percentile Calculation', () => {
    it('calculates percentile as (rank / count) * 100', () => {
      // 4 files with distinct sizes
      const files = [
        makeFile('a.txt', 10),
        makeFile('b.txt', 20),
        makeFile('c.txt', 30),
        makeFile('d.txt', 40),
      ];

      const { result } = renderHook(() => useSizePercentiles(files));

      // Sorted: a(10), b(20), c(30), d(40)
      // Percentiles: 25, 50, 75, 100
      expect(result.current.get('/test/a.txt')!.percentile).toBe(25);
      expect(result.current.get('/test/b.txt')!.percentile).toBe(50);
      expect(result.current.get('/test/c.txt')!.percentile).toBe(75);
      expect(result.current.get('/test/d.txt')!.percentile).toBe(100);
    });

    it('handles files with equal sizes correctly', () => {
      const files = [makeFile('a.txt', 500), makeFile('b.txt', 500)];

      const { result } = renderHook(() => useSizePercentiles(files));

      // Both have size 500; sorted order gives them 50th and 100th percentile
      const aInfo = result.current.get('/test/a.txt')!;
      const bInfo = result.current.get('/test/b.txt')!;

      // They should both have valid percentile info
      expect(aInfo).toBeDefined();
      expect(bInfo).toBeDefined();
      // Combined they should cover both slots
      expect([aInfo.percentile, bInfo.percentile].sort((a, b) => a - b)).toEqual([50, 100]);
    });
  });

  describe('Boundary Values', () => {
    it('handles exactly 50th percentile as Medium', () => {
      const files = [makeFile('a.txt', 10), makeFile('b.txt', 20)];

      const { result } = renderHook(() => useSizePercentiles(files));

      // a: 50th percentile -> Medium
      expect(result.current.get('/test/a.txt')!.percentile).toBe(50);
      expect(result.current.get('/test/a.txt')!.label).toBe('Medium');

      // b: 100th percentile -> Largest
      expect(result.current.get('/test/b.txt')!.percentile).toBe(100);
      expect(result.current.get('/test/b.txt')!.label).toBe('Largest');
    });

    it('handles exactly 75th percentile as Large', () => {
      const files = [
        makeFile('a.txt', 10),
        makeFile('b.txt', 20),
        makeFile('c.txt', 30),
        makeFile('d.txt', 40),
      ];

      const { result } = renderHook(() => useSizePercentiles(files));

      // c: 75th percentile -> Large
      expect(result.current.get('/test/c.txt')!.percentile).toBe(75);
      expect(result.current.get('/test/c.txt')!.label).toBe('Large');
    });

    it('handles exactly 90th percentile as Largest', () => {
      const files = Array.from({ length: 10 }, (_, i) => makeFile(`file-${i}.txt`, (i + 1) * 100));

      const { result } = renderHook(() => useSizePercentiles(files));

      // file-8 (900): 90th percentile -> Largest
      expect(result.current.get('/test/file-8.txt')!.percentile).toBe(90);
      expect(result.current.get('/test/file-8.txt')!.label).toBe('Largest');
    });
  });

  describe('Only Directories', () => {
    it('returns all Folder entries when all items are directories', () => {
      const files = [makeFile('dir1', 0, true), makeFile('dir2', 0, true)];

      const { result } = renderHook(() => useSizePercentiles(files));

      expect(result.current.size).toBe(2);
      expect(result.current.get('/test/dir1')!.label).toBe('Folder');
      expect(result.current.get('/test/dir2')!.label).toBe('Folder');
    });
  });

  describe('Memoization', () => {
    it('returns the same Map reference when files do not change', () => {
      const files = [makeFile('a.txt', 100)];
      const { result, rerender } = renderHook(
        ({ files: f }: { files: FileEntry[] }) => useSizePercentiles(f),
        { initialProps: { files } },
      );

      const firstMap = result.current;

      // Rerender with the same files reference
      rerender({ files });

      expect(result.current).toBe(firstMap);
    });
  });
});
