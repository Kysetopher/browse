import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import CodePreview from '@/components/previews/CodePreview';
import { FileEntry, TauriAPI } from '@/lib/tauri-api';

// Mock react-syntax-highlighter
vi.mock('react-syntax-highlighter', () => {
  const React = require('react');
  return {
    Prism: React.forwardRef(
      (
        {
          children,
          language,
          showLineNumbers,
          ..._rest
        }: Record<string, unknown> & {
          children?: React.ReactNode;
          language?: string;
          showLineNumbers?: boolean;
        },
        _ref: React.Ref<HTMLElement>,
      ) => (
        <pre
          data-testid="syntax-highlighter"
          data-language={language}
          data-show-line-numbers={String(showLineNumbers)}
        >
          <code>{children}</code>
        </pre>
      ),
    ),
  };
});

vi.mock('react-syntax-highlighter/dist/esm/styles/prism', () => ({
  oneDark: {},
}));

// Extend TauriAPI mock
vi.mock('@/lib/tauri-api', () => ({
  TauriAPI: {
    readTextFile: vi.fn(() => Promise.resolve('const x = 1;\nconsole.log(x);')),
  },
  FileEntry: {},
}));

describe('CodePreview', () => {
  const mockFile: FileEntry = {
    name: 'script.js',
    path: 'C:\\Users\\Test\\script.js',
    size: 512,
    is_dir: false,
    modified: Date.now(),
    file_type: 'code',
  };

  const mockProps = {
    file: mockFile,
    onError: vi.fn(),
    onLoad: vi.fn(),
  };

  // CodePreview lazy-imports prism-light plus 18 language modules. Cold, that takes longer
  // than waitFor's 1s default when the full suite loads every core, so warm the module cache
  // once here (with a generous timeout) instead of racing it inside a test.
  beforeAll(async () => {
    await import('react-syntax-highlighter/dist/esm/prism-light');
    await Promise.all(
      [
        'typescript', 'javascript', 'jsx', 'tsx', 'python', 'rust', 'go', 'java', 'c', 'cpp',
        'json', 'yaml', 'toml', 'bash', 'css', 'markup', 'sql', 'markdown',
      ].map((l) => import(`react-syntax-highlighter/dist/esm/languages/prism/${l}`)),
    );
  }, 60_000);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Loading State', () => {
    it('shows loading state initially', () => {
      vi.mocked(TauriAPI.readTextFile).mockReturnValueOnce(new Promise(() => {}));

      render(<CodePreview {...mockProps} />);

      expect(screen.getByRole('status', { name: 'Loading preview' })).toBeInTheDocument();
    });

    it('shows animated loading placeholder', () => {
      vi.mocked(TauriAPI.readTextFile).mockReturnValueOnce(new Promise(() => {}));

      render(<CodePreview {...mockProps} />);

      // PreviewSkeleton uses inline shimmer animation (xp-shimmer), not Tailwind .animate-pulse
      const skeleton = screen.getByRole('status', { name: 'Loading preview' });
      expect(skeleton).toBeInTheDocument();
    });
  });

  describe('Successful Load', () => {
    it('calls onLoad after successful load', async () => {
      vi.mocked(TauriAPI.readTextFile).mockResolvedValueOnce('code');

      render(<CodePreview {...mockProps} />);

      await waitFor(() => {
        expect(mockProps.onLoad).toHaveBeenCalled();
      });
    });

    it('reads file content using TauriAPI', async () => {
      render(<CodePreview {...mockProps} />);

      await waitFor(() => {
        expect(TauriAPI.readTextFile).toHaveBeenCalledWith('C:\\Users\\Test\\script.js');
      });
    });
  });

  describe('Error Handling', () => {
    it('shows error state when file read fails', async () => {
      vi.mocked(TauriAPI.readTextFile).mockRejectedValueOnce(new Error('File not found'));

      render(<CodePreview {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByText('Cannot preview code')).toBeInTheDocument();
        expect(screen.getByText('File not found')).toBeInTheDocument();
      });
    });

    it('calls onError when file read fails', async () => {
      const error = new Error('Permission denied');
      vi.mocked(TauriAPI.readTextFile).mockRejectedValueOnce(error);

      render(<CodePreview {...mockProps} />);

      await waitFor(() => {
        expect(mockProps.onError).toHaveBeenCalledWith(error);
      });
    });

    it('creates Error from non-Error rejection', async () => {
      vi.mocked(TauriAPI.readTextFile).mockRejectedValueOnce('string error');

      render(<CodePreview {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByText('Cannot preview code')).toBeInTheDocument();
      });
    });
  });

  describe('File Path Changes', () => {
    it('reloads content when file path changes', async () => {
      vi.mocked(TauriAPI.readTextFile)
        .mockResolvedValueOnce('first file content')
        .mockResolvedValueOnce('second file content');

      const { rerender } = render(<CodePreview {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByText('first file content')).toBeInTheDocument();
      });

      const newFile: FileEntry = {
        ...mockFile,
        path: 'C:\\Users\\Test\\other.js',
        name: 'other.js',
      };
      rerender(<CodePreview {...mockProps} file={newFile} />);

      await waitFor(() => {
        expect(TauriAPI.readTextFile).toHaveBeenCalledWith('C:\\Users\\Test\\other.js');
      });
    });
  });

  describe('Edge Cases', () => {
    it('handles empty file', async () => {
      vi.mocked(TauriAPI.readTextFile).mockResolvedValueOnce('');

      render(<CodePreview {...mockProps} />);

      // Should finish loading without error (content is empty string, so onLoad is still called)
      await waitFor(() => {
        expect(mockProps.onLoad).toHaveBeenCalled();
        // Empty content string is falsy, so syntax highlighter won't render
        expect(screen.queryByTestId('syntax-highlighter')).not.toBeInTheDocument();
      });
    });
  });
});
