import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import CompressDialog from '@/components/dialogs/CompressDialog';
import { FileEntry, TauriAPI } from '@/lib/tauri-api';

// Real English copy (setup.ts would return bare key segments).
vi.mock('react-i18next', async () => (await import('./en-i18n')).enI18nMock);

// Mock use-toast
vi.mock('@/hooks/use-toast', () => ({
  useToast: vi.fn(() => ({
    toast: vi.fn(),
  })),
}));

// Mock formatFileSize from utils
vi.mock('@/lib/utils', () => ({
  getFileIcon: vi.fn(() => '📄'),
  formatFileSize: vi.fn((bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  }),
  cn: vi.fn((...classes: unknown[]) => classes.filter(Boolean).join(' ')),
}));

// Extend TauriAPI mock
vi.mock('@/lib/tauri-api', () => ({
  TauriAPI: {
    getCompressionInfo: vi.fn(() =>
      Promise.resolve({
        total_size: 10240,
        total_files: 3,
        total_directories: 1,
        estimated_compressed_size: 5120,
      }),
    ),
    compressFiles: vi.fn(() => Promise.resolve('C:\\output\\archive.zip')),
    showOpenDialog: vi.fn(() => Promise.resolve([])),
  },
  FileEntry: {},
}));

describe('CompressDialog', () => {
  const mockFiles: FileEntry[] = [
    {
      name: 'file1.txt',
      path: 'C:\\Users\\Test\\file1.txt',
      size: 1024,
      is_dir: false,
      modified: Date.now(),
      file_type: 'text',
    },
    {
      name: 'file2.txt',
      path: 'C:\\Users\\Test\\file2.txt',
      size: 2048,
      is_dir: false,
      modified: Date.now(),
      file_type: 'text',
    },
  ];

  const mockProps = {
    isOpen: true,
    onClose: vi.fn(),
    files: mockFiles,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Dialog Visibility', () => {
    it('renders nothing when isOpen is false', () => {
      const { container } = render(<CompressDialog {...mockProps} isOpen={false} />);

      expect(container.innerHTML).toBe('');
    });

    it('renders the dialog when isOpen is true', async () => {
      render(<CompressDialog {...mockProps} />);

      expect(screen.getByText('Compress Files')).toBeInTheDocument();
    });
  });

  describe('Basic Rendering', () => {
    it('displays the dialog title', () => {
      render(<CompressDialog {...mockProps} />);

      expect(screen.getByText('Compress Files')).toBeInTheDocument();
    });

    it('displays Compress button', async () => {
      render(<CompressDialog {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByText('Compress')).toBeInTheDocument();
      });
    });

    it('displays Cancel button', () => {
      render(<CompressDialog {...mockProps} />);

      expect(screen.getByText('Cancel')).toBeInTheDocument();
    });

    it('displays close button with aria-label', () => {
      render(<CompressDialog {...mockProps} />);

      expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    });
  });

  describe('Compression Info', () => {
    it('loads and displays compression info', async () => {
      render(<CompressDialog {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByText('Files to compress:')).toBeInTheDocument();
        expect(screen.getByText('3')).toBeInTheDocument(); // total_files
        expect(screen.getByText('1')).toBeInTheDocument(); // total_directories
      });
    });

    it('calls getCompressionInfo on mount', async () => {
      render(<CompressDialog {...mockProps} />);

      await waitFor(() => {
        expect(TauriAPI.getCompressionInfo).toHaveBeenCalledWith([
          'C:\\Users\\Test\\file1.txt',
          'C:\\Users\\Test\\file2.txt',
        ]);
      });
    });

    it('shows loading state while analyzing files', () => {
      vi.mocked(TauriAPI.getCompressionInfo).mockReturnValueOnce(new Promise(() => {}));

      render(<CompressDialog {...mockProps} />);

      expect(screen.getByText('Analyzing files...')).toBeInTheDocument();
    });

    it('shows error state when compression info fails', async () => {
      vi.mocked(TauriAPI.getCompressionInfo).mockRejectedValueOnce(new Error('Access denied'));

      render(<CompressDialog {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByText('Error Analyzing Files')).toBeInTheDocument();
        expect(screen.getByText('Access denied')).toBeInTheDocument();
      });
    });

    it('shows Try Again button on error', async () => {
      vi.mocked(TauriAPI.getCompressionInfo).mockRejectedValueOnce(new Error('Fail'));

      render(<CompressDialog {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByText('Try Again')).toBeInTheDocument();
      });
    });
  });

  describe('Output Path', () => {
    it('generates default output path', async () => {
      render(<CompressDialog {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByText('Output Path')).toBeInTheDocument();
      });

      // Should have an auto-generated output path
      const outputInput = screen.getByPlaceholderText('Enter output path...');
      expect(outputInput).toBeInTheDocument();
    });

    it('allows editing output path', async () => {
      render(<CompressDialog {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByText('Output Path')).toBeInTheDocument();
      });

      const outputInput = screen.getByPlaceholderText('Enter output path...');
      fireEvent.change(outputInput, { target: { value: 'D:\\archives\\my_archive.zip' } });

      expect(outputInput).toHaveValue('D:\\archives\\my_archive.zip');
    });

    it('renders browse button', async () => {
      render(<CompressDialog {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByLabelText('Browse for output directory')).toBeInTheDocument();
      });
    });
  });

  describe('Compression Format', () => {
    it('renders format selection buttons', async () => {
      render(<CompressDialog {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByText('Compression Format')).toBeInTheDocument();
        expect(screen.getByText('Zip')).toBeInTheDocument();
        expect(screen.getByText('TarGz')).toBeInTheDocument();
        expect(screen.getByText('TarBz2')).toBeInTheDocument();
      });
    });

    it('highlights selected format', async () => {
      render(<CompressDialog {...mockProps} />);

      await waitFor(() => {
        // Formats are a radio group; the chosen one is checked.
        expect(screen.getByRole('radio', { name: /Zip/ })).toBeChecked();
      });
    });

    it('changes format when a different format is clicked', async () => {
      render(<CompressDialog {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByText('TarGz')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText('TarGz'));

      expect(screen.getByRole('radio', { name: /TarGz/ })).toBeChecked();
      expect(screen.getByRole('radio', { name: /Zip/ })).not.toBeChecked();
    });
  });

  describe('Compression Level', () => {
    it('renders compression level slider', async () => {
      render(<CompressDialog {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByText(/Compression Level: 6/)).toBeInTheDocument();
      });
    });

    it('shows level range labels', async () => {
      render(<CompressDialog {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByText('Fastest (1)')).toBeInTheDocument();
        expect(screen.getByText('Best (9)')).toBeInTheDocument();
      });
    });
  });

  describe('Password Protection', () => {
    it('renders password input', async () => {
      render(<CompressDialog {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByText('Password Protection (Optional)')).toBeInTheDocument();
        expect(
          screen.getByPlaceholderText('Enter password to protect archive...'),
        ).toBeInTheDocument();
      });
    });

    it('allows typing a password', async () => {
      render(<CompressDialog {...mockProps} />);

      await waitFor(() => {
        const passwordInput = screen.getByPlaceholderText('Enter password to protect archive...');
        fireEvent.change(passwordInput, { target: { value: 'secret123' } });
        expect(passwordInput).toHaveValue('secret123');
      });
    });
  });

  describe('Options', () => {
    it('renders include hidden files checkbox', async () => {
      render(<CompressDialog {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByText('Include hidden files')).toBeInTheDocument();
      });
    });

    it('renders follow symbolic links checkbox', async () => {
      render(<CompressDialog {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByText('Follow symbolic links')).toBeInTheDocument();
      });
    });

    it('toggles include hidden files checkbox', async () => {
      render(<CompressDialog {...mockProps} />);

      // A Radix checkbox (role="checkbox" + aria-checked), labelled by its row.
      const checkbox = await screen.findByRole('checkbox', { name: 'Include hidden files' });
      expect(checkbox).not.toBeChecked();
      await act(async () => {
        fireEvent.click(checkbox);
      });
      expect(checkbox).toBeChecked();
    });
  });

  describe('Compress Action', () => {
    it('calls compressFiles when Compress is clicked', async () => {
      render(<CompressDialog {...mockProps} />);

      // The button is disabled while compression info loads; clicking a disabled button is
      // a silent no-op, so wait until it is enabled (this is what flaked under load).
      const button = await screen.findByRole('button', { name: 'Compress' });
      await waitFor(() => expect(button).toBeEnabled());

      fireEvent.click(button);

      await waitFor(() => {
        expect(TauriAPI.compressFiles).toHaveBeenCalled();
      });
    });

    it('disables Compress button when output path is empty', async () => {
      render(<CompressDialog {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByText('Output Path')).toBeInTheDocument();
      });

      const outputInput = screen.getByPlaceholderText('Enter output path...');
      fireEvent.change(outputInput, { target: { value: '' } });

      const compressButton = screen.getByRole('button', { name: 'Compress' });
      expect(compressButton).toBeDisabled();
    });
  });

  describe('Close Behavior', () => {
    it('calls onClose when Cancel is clicked', () => {
      render(<CompressDialog {...mockProps} />);

      fireEvent.click(screen.getByText('Cancel'));

      expect(mockProps.onClose).toHaveBeenCalledTimes(1);
    });

    it('calls onClose when close button is clicked', () => {
      render(<CompressDialog {...mockProps} />);

      fireEvent.click(screen.getByRole('button', { name: 'Close' }));

      expect(mockProps.onClose).toHaveBeenCalled();
    });

    it('Escape cancels', () => {
      render(<CompressDialog {...mockProps} />);
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
      expect(mockProps.onClose).toHaveBeenCalledTimes(1);
    });

    it('closes on a click outside, within the browse window', async () => {
      render(<CompressDialog {...mockProps} />);
      // Radix registers its outside-pointerdown listener one tick after opening.
      await act(() => new Promise((r) => setTimeout(r, 0)));
      fireEvent.pointerDown(document.body);
      expect(mockProps.onClose).toHaveBeenCalled();
    });
  });

  describe('Edge Cases', () => {
    it('handles empty files array', () => {
      expect(() => render(<CompressDialog {...mockProps} files={[]} />)).not.toThrow();
    });

    it('handles single directory file', async () => {
      const dirFiles = [
        {
          name: 'MyFolder',
          path: 'C:\\Users\\Test\\MyFolder',
          size: 0,
          is_dir: true,
          modified: Date.now(),
          file_type: 'folder',
        },
      ];

      expect(() => render(<CompressDialog {...mockProps} files={dirFiles} />)).not.toThrow();
    });
  });
});
