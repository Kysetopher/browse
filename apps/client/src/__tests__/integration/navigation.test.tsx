import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import React from 'react';

vi.mock('@/lib/constants', () => ({
  isWindows: true,
  PATH_SEPARATOR: '\\',
  ROOT_PATH: 'C:\\',
}));

const {
  mockIndexDirectory,
  mockSetSearchContext,
  mockStartWatching,
  mockAddWhitelistedPath,
  mockGetBookmarks,
  mockGetUserDirectories,
  mockListDrives,
  mockGetRecentFiles,
} = vi.hoisted(() => ({
  mockIndexDirectory: vi.fn(() => Promise.resolve()),
  mockSetSearchContext: vi.fn(() => Promise.resolve()),
  mockStartWatching: vi.fn(() => Promise.resolve()),
  mockAddWhitelistedPath: vi.fn(() => Promise.resolve()),
  mockGetBookmarks: vi.fn(() => Promise.resolve([])),
  mockGetUserDirectories: vi.fn(() =>
    Promise.resolve({
      home: 'C:\\Users\\Test',
      documents: 'C:\\Users\\Test\\Documents',
      downloads: 'C:\\Users\\Test\\Downloads',
      desktop: 'C:\\Users\\Test\\Desktop',
      pictures: 'C:\\Users\\Test\\Pictures',
      videos: 'C:\\Users\\Test\\Videos',
      music: 'C:\\Users\\Test\\Music',
    }),
  ),
  mockListDrives: vi.fn(() =>
    Promise.resolve([
      {
        letter: 'C',
        label: 'Local Disk',
        path: 'C:\\',
        total_space: 500000000000,
        free_space: 200000000000,
      },
      {
        letter: 'D',
        label: 'Data',
        path: 'D:\\',
        total_space: 1000000000000,
        free_space: 500000000000,
      },
    ]),
  ),
  mockGetRecentFiles: vi.fn(() => Promise.resolve([])),
}));

vi.mock('@/lib/tauri-api', () => ({
  TauriAPI: {
    readDirectory: vi.fn(() => Promise.resolve([])),
    indexDirectory: mockIndexDirectory,
    setSearchContext: mockSetSearchContext,
    startWatching: mockStartWatching,
    addWhitelistedPath: mockAddWhitelistedPath,
    getUserDirectories: mockGetUserDirectories,
    listDrives: mockListDrives,
    getBookmarks: mockGetBookmarks,
    removeBookmark: vi.fn(() => Promise.resolve()),
    getRecentFiles: mockGetRecentFiles,
    getFileProperties: vi.fn(() => Promise.resolve({})),
    getFileIcon: vi.fn(() => '📄'),
    formatFileSize: vi.fn(() => '1 KB'),
    formatDate: vi.fn(() => '2024-01-01'),
  },
  FileEntry: {},
}));

vi.mock('@/lib/folder-colors', () => ({
  getFolderColorHex: vi.fn(() => null),
  getAllFolderColors: vi.fn(() => ({})),
}));

vi.mock('@/lib/path-bookmarks', () => ({
  getPathBookmarks: vi.fn(() => []),
  removePathBookmark: vi.fn(),
  getFolderName: vi.fn((path: string) => path.split(/[/\\]/).pop() || path),
}));

import NavigationBar from '@/components/explorer/NavigationBar';
import LeftSidebar from '@/components/explorer/LeftSidebar';
import { TauriAPI, type FileEntry } from '@/lib/tauri-api';

describe('Navigation Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.removeItem('xplorer:auto-whitelist-visited');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Breadcrumb Navigation', () => {
    it('renders breadcrumb segments for a Windows path', () => {
      const navigateToPath = vi.fn();

      render(
        <NavigationBar
          currentPath="C:\\Users\\Test\\Documents\\Projects"
          navigateToPath={navigateToPath}
        />,
      );

      expect(screen.getByText('C:')).toBeInTheDocument();
      expect(screen.getByText('Users')).toBeInTheDocument();
      expect(screen.getByText('Test')).toBeInTheDocument();
      expect(screen.getByText('Documents')).toBeInTheDocument();
      expect(screen.getByText('Projects')).toBeInTheDocument();
    });

    it('navigates to a breadcrumb segment when clicked', () => {
      const navigateToPath = vi.fn();

      render(
        <NavigationBar
          currentPath="C:\\Users\\Test\\Documents\\Projects"
          navigateToPath={navigateToPath}
        />,
      );

      fireEvent.click(screen.getByText('Documents'));

      expect(navigateToPath).toHaveBeenCalledWith(expect.stringContaining('Documents'));
    });

    it('navigates to drive root when drive breadcrumb is clicked', () => {
      const navigateToPath = vi.fn();

      render(<NavigationBar currentPath="C:\\Users\\Test" navigateToPath={navigateToPath} />);

      fireEvent.click(screen.getByText('C:'));

      expect(navigateToPath).toHaveBeenCalledWith(expect.stringMatching(/^C:\\?/));
    });

    it('renders special label for xplorer://home', () => {
      render(<NavigationBar currentPath="xplorer://home" navigateToPath={vi.fn()} />);

      expect(screen.getByText('home')).toBeInTheDocument();
    });

    it('renders special label for xplorer://trash', () => {
      render(<NavigationBar currentPath="xplorer://trash" navigateToPath={vi.fn()} />);

      expect(screen.getByText('trash')).toBeInTheDocument();
    });

    it('allows editing path by clicking the navigation bar', async () => {
      const testPath = 'C:\\Users\\Test';
      render(<NavigationBar currentPath={testPath} navigateToPath={vi.fn()} />);

      // The NavigationBar renders a .bg-surface inner div that toggles edit mode on click
      const barInner = document.querySelector('.bg-surface');
      expect(barInner).toBeTruthy();
      fireEvent.click(barInner!);

      const input = screen.getByPlaceholderText('pathPlaceholder');
      expect(input).toBeInTheDocument();
      expect(input).toHaveValue(testPath);
    });

    it('submits edited path on Enter key', async () => {
      const navigateToPath = vi.fn();

      render(<NavigationBar currentPath="C:\\Users\\Test" navigateToPath={navigateToPath} />);

      const barInner = document.querySelector('.bg-surface');
      fireEvent.click(barInner!);

      const input = screen.getByPlaceholderText('pathPlaceholder');
      fireEvent.change(input, { target: { value: 'D:\\NewPath' } });
      fireEvent.keyDown(input, { key: 'Enter' });

      // handleSubmit is async (calls expandTilde), so we need to wait
      await waitFor(() => {
        expect(navigateToPath).toHaveBeenCalledWith('D:\\NewPath');
      });
    });

    it('cancels path editing on Escape key', () => {
      const navigateToPath = vi.fn();

      render(<NavigationBar currentPath="C:\\Users\\Test" navigateToPath={navigateToPath} />);

      const barInner = document.querySelector('.bg-surface');
      fireEvent.click(barInner!);

      const input = screen.getByPlaceholderText('pathPlaceholder');
      fireEvent.change(input, { target: { value: 'D:\\OtherPath' } });
      fireEvent.keyDown(input, { key: 'Escape' });

      expect(navigateToPath).not.toHaveBeenCalled();
      expect(screen.queryByPlaceholderText('pathPlaceholder')).not.toBeInTheDocument();
    });
  });

  describe('Bookmark Navigation', () => {
    it('renders bookmarks in the sidebar and navigates on click', async () => {
      mockGetBookmarks.mockResolvedValueOnce([
        { name: 'Project A', path: 'D:\\Projects\\ProjectA', is_dir: true },
        { name: 'Notes', path: 'C:\\Users\\Test\\Notes', is_dir: true },
      ]);

      const navigateToPath = vi.fn();
      render(
        <LeftSidebar
          currentPath="C:\\Users\\Test"
          navigateToPath={navigateToPath}
          handleFileClick={vi.fn()}
          getFileIcon={(file: FileEntry) => (file.is_dir ? '📁' : '📄')}
        />,
      );

      await waitFor(() => {
        expect(screen.getByText('Project A')).toBeInTheDocument();
        expect(screen.getByText('Notes')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText('Project A'));
      expect(navigateToPath).toHaveBeenCalledWith('D:\\Projects\\ProjectA');
    });

    it('shows empty bookmarks message when no bookmarks exist', async () => {
      mockGetBookmarks.mockResolvedValueOnce([]);

      render(
        <LeftSidebar
          currentPath="C:\\Users\\Test"
          navigateToPath={vi.fn()}
          handleFileClick={vi.fn()}
          getFileIcon={(file: FileEntry) => (file.is_dir ? '📁' : '📄')}
        />,
      );

      await waitFor(() => {
        expect(screen.getByText('noBookmarks')).toBeInTheDocument();
      });
    });

    it('removes a bookmark when the remove button is clicked', async () => {
      mockGetBookmarks.mockResolvedValueOnce([
        { name: 'RemoveMe', path: 'C:\\Users\\Test\\RemoveMe', is_dir: true },
      ]);

      render(
        <LeftSidebar
          currentPath="C:\\Users\\Test"
          navigateToPath={vi.fn()}
          handleFileClick={vi.fn()}
          getFileIcon={(file: FileEntry) => (file.is_dir ? '📁' : '📄')}
        />,
      );

      await waitFor(() => {
        expect(screen.getByText('RemoveMe')).toBeInTheDocument();
      });

      const removeBtn = screen.getByTitle('Remove bookmark');
      fireEvent.click(removeBtn);

      expect(TauriAPI.removeBookmark).toHaveBeenCalledWith('C:\\Users\\Test\\RemoveMe');
    });
  });

  describe('Quick Access Navigation', () => {
    it('renders quick access items and navigates on click', async () => {
      const navigateToPath = vi.fn();
      render(
        <LeftSidebar
          currentPath="C:\\Users\\Test"
          navigateToPath={navigateToPath}
          handleFileClick={vi.fn()}
          getFileIcon={(file: FileEntry) => (file.is_dir ? '📁' : '📄')}
        />,
      );

      await waitFor(() => {
        // The i18n mock returns the last key segment, so labels become lowercase
        // e.g. t('sidebar.documents') -> 'documents'
        const labels = screen.getAllByLabelText('navigateTo');
        expect(labels.length).toBeGreaterThanOrEqual(4);
        expect(screen.getByText('documents')).toBeInTheDocument();
        expect(screen.getByText('downloads')).toBeInTheDocument();
        expect(screen.getByText('desktop')).toBeInTheDocument();
        expect(screen.getByText('pictures')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText('documents'));
      expect(navigateToPath).toHaveBeenCalledWith('C:\\Users\\Test\\Documents');

      fireEvent.click(screen.getByText('downloads'));
      expect(navigateToPath).toHaveBeenCalledWith('C:\\Users\\Test\\Downloads');
    });
  });

  describe('Drive Navigation', () => {
    it('renders available drives and navigates on click', async () => {
      const navigateToPath = vi.fn();
      render(
        <LeftSidebar
          currentPath="C:\\Users\\Test"
          navigateToPath={navigateToPath}
          handleFileClick={vi.fn()}
          getFileIcon={(file: FileEntry) => (file.is_dir ? '📁' : '📄')}
        />,
      );

      await waitFor(() => {
        expect(screen.getByText('C:')).toBeInTheDocument();
        expect(screen.getByText('D:')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText('D:'));
      expect(navigateToPath).toHaveBeenCalledWith('D:\\');
    });
  });

  describe('Edge Cases', () => {
    it('handles getUserDirectories failure with fallback directories', async () => {
      mockGetUserDirectories.mockRejectedValueOnce(new Error('Access denied'));

      render(
        <LeftSidebar
          currentPath="C:\\Users\\Test"
          navigateToPath={vi.fn()}
          handleFileClick={vi.fn()}
          getFileIcon={(file: FileEntry) => (file.is_dir ? '📁' : '📄')}
        />,
      );

      await waitFor(() => {
        expect(screen.getByText('home')).toBeInTheDocument();
      });
    });

    it('handles listDrives failure gracefully', async () => {
      mockListDrives.mockRejectedValueOnce(new Error('Drive error'));

      expect(() =>
        render(
          <LeftSidebar
            currentPath="C:\\Users\\Test"
            navigateToPath={vi.fn()}
            handleFileClick={vi.fn()}
            getFileIcon={(file: FileEntry) => (file.is_dir ? '📁' : '📄')}
          />,
        ),
      ).not.toThrow();
    });
  });
});
