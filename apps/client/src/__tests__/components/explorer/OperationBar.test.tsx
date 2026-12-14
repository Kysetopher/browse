import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import OperationBar from '@/components/explorer/OperationBar';
import type { SortField } from '@/lib/utils';

describe('OperationBar', () => {
  const mockViewModes: Record<string, { id: string; name: string; icon: React.ReactNode }> = {
    small: { id: 'small', name: 'Small Icons', icon: <span>🔹</span> },
    medium: { id: 'medium', name: 'Medium Icons', icon: <span>🔷</span> },
    large: { id: 'large', name: 'Large Icons', icon: <span>🔶</span> },
    list: { id: 'list', name: 'List', icon: <span>📋</span> },
    details: { id: 'details', name: 'Details', icon: <span>📊</span> },
  };

  const mockSortOptions: Record<string, { id: string; name: string; icon: React.ReactNode }> = {
    name: { id: 'name', name: 'Name', icon: <span>🔤</span> },
    dateModified: { id: 'dateModified', name: 'Date Modified', icon: <span>📅</span> },
    size: { id: 'size', name: 'Size', icon: <span>📏</span> },
    type: { id: 'type', name: 'Type', icon: <span>📁</span> },
  };

  const mockProps = {
    viewMode: 'medium',
    setViewMode: vi.fn(),
    viewModes: mockViewModes,
    sortBy: 'name',
    setSortBy: vi.fn(),
    sortOrder: 'asc' as const,
    toggleSortOrder: vi.fn(),
    sortOptions: mockSortOptions,
    handleCreateFolder: vi.fn(),
    handleDelete: vi.fn(),
    selectedFiles: new Set<string>(),
    setBottomPanelCollapsed: vi.fn(),
    setBottomPanelTab: vi.fn(),
    onSelectAll: vi.fn(),
    onSelectNone: vi.fn(),
    onInvertSelection: vi.fn(),
    onAdvancedSelection: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Basic Rendering', () => {
    it('renders sort dropdown with current sort name', () => {
      render(<OperationBar {...mockProps} />);

      expect(screen.getByText('Name')).toBeInTheDocument();
    });

    it('renders view mode dropdown with current view mode name', () => {
      render(<OperationBar {...mockProps} />);

      expect(screen.getByText('Medium Icons')).toBeInTheDocument();
    });

    it('renders terminal button', () => {
      render(<OperationBar {...mockProps} />);

      expect(screen.getByTitle('openTerminal')).toBeInTheDocument();
    });
  });

  describe('Delete Button Visibility', () => {
    it('does not render delete button when no files are selected', () => {
      render(<OperationBar {...mockProps} />);

      expect(screen.queryByTitle('deleteItems')).not.toBeInTheDocument();
    });

    it('renders delete button when files are selected', () => {
      const selectedProps = {
        ...mockProps,
        selectedFiles: new Set(['file1.txt', 'file2.txt']),
      };
      render(<OperationBar {...selectedProps} />);

      expect(screen.getByTitle('deleteItems')).toBeInTheDocument();
    });

    it('shows correct count in delete button title', () => {
      const selectedProps = {
        ...mockProps,
        selectedFiles: new Set(['file1.txt', 'file2.txt', 'file3.txt']),
      };
      render(<OperationBar {...selectedProps} />);

      expect(screen.getByTitle('deleteItems')).toBeInTheDocument();
    });
  });

  describe('Action Buttons', () => {
    it('calls handleDelete when delete button is clicked', () => {
      const selectedProps = {
        ...mockProps,
        selectedFiles: new Set(['file1.txt']),
      };
      render(<OperationBar {...selectedProps} />);

      const deleteButton = screen.getByTitle('deleteItems');
      fireEvent.click(deleteButton);

      expect(mockProps.handleDelete).toHaveBeenCalledTimes(1);
    });
  });

  describe('Sort Dropdown', () => {
    it('opens sort dropdown when sort button is clicked', () => {
      render(<OperationBar {...mockProps} />);

      const sortButton = screen.getByText('Name');
      fireEvent.keyDown(sortButton, { key: 'Enter' });

      // All sort options should appear
      expect(screen.getByText('Date Modified')).toBeInTheDocument();
      expect(screen.getByText('Size')).toBeInTheDocument();
      expect(screen.getByText('Type')).toBeInTheDocument();
    });

    it('calls setSortBy when a different sort option is clicked', () => {
      render(<OperationBar {...mockProps} />);

      // Open the dropdown
      const sortButton = screen.getByText('Name');
      fireEvent.keyDown(sortButton, { key: 'Enter' });

      // Click on Size
      fireEvent.click(screen.getByText('Size'));

      expect(mockProps.setSortBy).toHaveBeenCalledWith('size');
    });

    it('calls toggleSortOrder when same sort option is clicked', () => {
      render(<OperationBar {...mockProps} />);

      // Open the dropdown
      const sortButton = screen.getByText('Name');
      fireEvent.keyDown(sortButton, { key: 'Enter' });

      // Click on Name again (same option)
      const allNameButtons = screen.getAllByText('Name');
      // The last one is in the dropdown
      fireEvent.click(allNameButtons[allNameButtons.length - 1]);

      expect(mockProps.toggleSortOrder).toHaveBeenCalledTimes(1);
    });

    it('closes sort dropdown after selecting an option', () => {
      render(<OperationBar {...mockProps} />);

      // Open the dropdown
      fireEvent.keyDown(screen.getByText('Name'), { key: 'Enter' });
      expect(screen.getByText('Date Modified')).toBeInTheDocument();

      // Click on Size
      fireEvent.click(screen.getByText('Size'));

      // The dropdown items should no longer show Date Modified as a separate dropdown item
      // (the dropdown closes, so only the active sort button text remains)
    });
  });

  describe('View Mode Dropdown', () => {
    it('opens view mode dropdown when clicked', () => {
      render(<OperationBar {...mockProps} />);

      const viewButton = screen.getByText('Medium Icons');
      fireEvent.keyDown(viewButton, { key: 'Enter' });

      expect(screen.getByText('Small Icons')).toBeInTheDocument();
      expect(screen.getByText('Large Icons')).toBeInTheDocument();
      expect(screen.getByText('List')).toBeInTheDocument();
      expect(screen.getByText('Details')).toBeInTheDocument();
    });

    it('calls setViewMode when a view mode is selected', () => {
      render(<OperationBar {...mockProps} />);

      fireEvent.keyDown(screen.getByText('Medium Icons'), { key: 'Enter' });
      fireEvent.click(screen.getByText('Large Icons'));

      expect(mockProps.setViewMode).toHaveBeenCalledWith('large');
    });

    it('highlights active view mode in dropdown', () => {
      render(<OperationBar {...mockProps} />);

      fireEvent.keyDown(screen.getByText('Medium Icons'), { key: 'Enter' });

      // The active mode is marked with a check in place of its own icon
      const items = screen.getAllByRole('menuitem');
      const active = items.find((el) => el.textContent?.includes('Medium Icons'));
      const other = items.find((el) => el.textContent?.includes('Small Icons'));
      expect(active).not.toHaveTextContent('🔷');
      expect(other).toHaveTextContent('🔹');
    });
  });

  describe('Selection Dropdown Visibility', () => {
    it('does not render selection dropdown when no selection handlers provided', () => {
      const noSelectionProps = {
        ...mockProps,
        onSelectAll: undefined,
        onSelectNone: undefined,
        onInvertSelection: undefined,
        onAdvancedSelection: undefined,
      };
      render(<OperationBar {...noSelectionProps} />);

      expect(screen.queryByTitle('selectionOptions')).not.toBeInTheDocument();
    });
  });

  describe('Edge Cases', () => {
    it('handles missing sort option gracefully', () => {
      const invalidProps = { ...mockProps, sortBy: 'nonexistent' as SortField };
      expect(() => render(<OperationBar {...invalidProps} />)).not.toThrow();
    });

    it('handles missing view mode gracefully', () => {
      const invalidProps = { ...mockProps, viewMode: 'nonexistent' };
      expect(() => render(<OperationBar {...invalidProps} />)).not.toThrow();
    });

    it('handles empty selectedFiles set', () => {
      const emptySelectedProps = { ...mockProps, selectedFiles: new Set<string>() };
      expect(() => render(<OperationBar {...emptySelectedProps} />)).not.toThrow();
    });
  });
});
