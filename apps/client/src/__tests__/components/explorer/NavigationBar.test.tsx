import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import NavigationBar from '@/components/explorer/NavigationBar';

// Mock lucide-react icons - use non-conflicting text in icon mocks
vi.mock('lucide-react', () => ({
  ChevronRight: () => <span data-testid="chevron-right">&gt;</span>,
  Pencil: () => <span data-testid="pencil-icon" />,
  HardDrive: () => <span data-testid="hard-drive-icon" />,
  Home: () => <span data-testid="home-icon" />,
  Trash2: () => <span data-testid="trash-icon" />,
  Folder: () => <span data-testid="folder-icon" />,
}));

vi.mock('@/lib/constants', () => ({
  PATH_SEPARATOR: '\\',
  isWindows: true,
}));

vi.mock('@/lib/tauri-api', () => ({
  TauriAPI: {
    getUserDirectories: vi.fn(() => Promise.resolve({ home: 'C:\\Users\\Test' })),
    readDirectory: vi.fn(() => Promise.resolve([])),
    getFileProperties: vi.fn(() => Promise.resolve({})),
  },
}));

describe('NavigationBar', () => {
  const mockNavigateToPath = vi.fn();
  const mockRefetch = vi.fn();

  const defaultProps = {
    currentPath: 'C:\\Users\\Test\\Documents',
    navigateToPath: mockNavigateToPath,
    refetch: mockRefetch,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Breadcrumb rendering', () => {
    it('renders breadcrumb segments for a Windows path', () => {
      render(<NavigationBar {...defaultProps} />);

      expect(screen.getByText('C:')).toBeInTheDocument();
      expect(screen.getByText('Users')).toBeInTheDocument();
      expect(screen.getByText('Test')).toBeInTheDocument();
      expect(screen.getByText('Documents')).toBeInTheDocument();
    });

    it('last segment has current location aria attribute', () => {
      render(<NavigationBar {...defaultProps} />);
      const lastSegment = screen.getByText('Documents');
      expect(lastSegment.closest('button')).toHaveAttribute('aria-current', 'location');
    });
  });

  describe('Special paths', () => {
    it('displays "Home" label for xplorer://home', () => {
      render(<NavigationBar {...defaultProps} currentPath="xplorer://home" />);
      expect(screen.getByText('home')).toBeInTheDocument();
    });

    it('displays "Trash" label for xplorer://trash', () => {
      render(<NavigationBar {...defaultProps} currentPath="xplorer://trash" />);
      expect(screen.getByText('trash')).toBeInTheDocument();
    });
  });

  describe('Breadcrumb navigation', () => {
    it('calls navigateToPath when clicking a breadcrumb segment', () => {
      render(<NavigationBar {...defaultProps} />);

      fireEvent.click(screen.getByText('Users'));
      expect(mockNavigateToPath).toHaveBeenCalledWith(expect.stringContaining('Users'));
    });

    it('navigates to root drive when clicking drive segment', () => {
      render(<NavigationBar {...defaultProps} />);

      fireEvent.click(screen.getByText('C:'));
      expect(mockNavigateToPath).toHaveBeenCalledWith(expect.stringContaining('C:'));
    });
  });

  describe('Empty path', () => {
    it('handles empty path without crashing', () => {
      render(<NavigationBar {...defaultProps} currentPath="" />);
      // Should render the container without breadcrumbs
      const { container } = render(<NavigationBar {...defaultProps} currentPath="" />);
      expect(container).toBeInTheDocument();
    });
  });
});
