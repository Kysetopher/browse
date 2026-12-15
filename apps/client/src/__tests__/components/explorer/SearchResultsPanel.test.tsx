import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import SearchResultsPanel from '@/components/explorer/SearchResultsPanel';

const mockSetQuery = vi.fn();
const mockSetActiveFilter = vi.fn();
const mockShowMore = vi.fn();
const mockClearSearch = vi.fn();

vi.mock('@/hooks/use-live-search', () => ({
  useLiveSearch: vi.fn(() => ({
    query: '',
    tokens: [],
    removeToken: vi.fn(),
    setQuery: mockSetQuery,
    groupedResults: [],
    isSearching: false,
    resultCount: 0,
    totalResultCount: 0,
    folderCount: 0,
    activeFilter: 'all',
    setActiveFilter: mockSetActiveFilter,
    hasMore: false,
    showMore: mockShowMore,
    clearSearch: mockClearSearch,
  })),
}));

vi.mock('@/lib/utils', () => ({
  formatFileSize: vi.fn((bytes: number) => `${bytes} B`),
  getFileIcon: vi.fn((file: { is_dir: boolean; name: string }) => (file.is_dir ? '📁' : '📄')),
}));

vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: vi.fn(() => ({
    getTotalSize: () => 0,
    getVirtualItems: () => [],
  })),
}));

describe('SearchResultsPanel', () => {
  const defaultProps = {
    basePath: 'C:\\Projects',
    navigateToPath: vi.fn(),
    onFileSelect: vi.fn(),
    onFileOpen: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Rendering', () => {
    it('renders search input', () => {
      render(<SearchResultsPanel {...defaultProps} />);
      expect(screen.getByLabelText('Search files and folders')).toBeInTheDocument();
    });
  });

  describe('Empty state', () => {
    it('focuses its input when it appears', async () => {
      render(<SearchResultsPanel {...defaultProps} />);
      await new Promise((r) => setTimeout(r, 80));
      expect(document.activeElement?.tagName).toBe('INPUT');
    });

    it('leaves focus in a field that already has it (a Save dialog name field)', async () => {
      const name = document.createElement('input');
      document.body.appendChild(name);
      name.focus();
      render(<SearchResultsPanel {...defaultProps} />);
      await new Promise((r) => setTimeout(r, 80));
      expect(document.activeElement).toBe(name);
      name.remove();
    });

    it('shows placeholder text when no query', () => {
      render(<SearchResultsPanel {...defaultProps} />);
      expect(screen.getByText('Type to search files and folders')).toBeInTheDocument();
    });

    it('shows keyboard shortcut hint', () => {
      render(<SearchResultsPanel {...defaultProps} />);
      expect(screen.getByText('Ctrl+Shift+F to toggle this panel')).toBeInTheDocument();
    });
  });

  describe('Search input', () => {
    it('calls setQuery when typing', () => {
      render(<SearchResultsPanel {...defaultProps} />);
      const input = screen.getByLabelText('Search files and folders');
      fireEvent.change(input, { target: { value: 'test' } });
      expect(mockSetQuery).toHaveBeenCalledWith('test');
    });
  });

  describe('With search results', () => {
    it('shows results list via useLiveSearch hook', async () => {
      // The results are rendered via the virtualizer, which is mocked
      // This test verifies that the hook is properly integrated
      const { useLiveSearch } = await import('@/hooks/use-live-search');
      (useLiveSearch as unknown).mockReturnValue({
        query: 'test',
        tokens: [],
        removeToken: vi.fn(),
        setQuery: mockSetQuery,
        groupedResults: [
          {
            parentDir: 'C:\\Projects',
            items: [
              {
                file: {
                  name: 'test.txt',
                  path: 'C:\\Projects\\test.txt',
                  size: 100,
                  is_dir: false,
                  modified: 0,
                  file_type: 'text',
                },
                relevance: 3,
                parentDir: 'C:\\Projects',
                relativePath: 'test.txt',
              },
            ],
          },
        ],
        isSearching: false,
        resultCount: 1,
        totalResultCount: 1,
        folderCount: 1,
        activeFilter: 'all',
        setActiveFilter: mockSetActiveFilter,
        hasMore: false,
        showMore: mockShowMore,
        clearSearch: mockClearSearch,
      });

      render(<SearchResultsPanel {...defaultProps} />);

      // Status line should show result count
      expect(screen.getByText(/Found 1 file in 1 folder/)).toBeInTheDocument();
    });
  });

  describe('Keyboard navigation', () => {
    it('calls clearSearch on Escape in input', () => {
      render(<SearchResultsPanel {...defaultProps} />);
      const input = screen.getByLabelText('Search files and folders');
      fireEvent.keyDown(input, { key: 'Escape' });
      expect(mockClearSearch).toHaveBeenCalled();
    });
  });
});
