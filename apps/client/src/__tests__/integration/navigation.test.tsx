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
import type { FileEntry } from '@/lib/tauri-api';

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
