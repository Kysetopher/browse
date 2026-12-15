import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import MarkdownPreview from '@/components/previews/MarkdownPreview';
import { FileEntry, TauriAPI } from '@/lib/tauri-api';

// Extend TauriAPI mock
vi.mock('@/lib/tauri-api', () => ({
  TauriAPI: {
    readTextFile: vi.fn(() => Promise.resolve('# Hello World\n\nThis is a test.')),
  },
  FileEntry: {},
}));

describe('MarkdownPreview', () => {
  const mockFile: FileEntry = {
    name: 'README.md',
    path: 'C:\\Users\\Test\\README.md',
    size: 512,
    is_dir: false,
    modified: Date.now(),
    file_type: 'markdown',
  };

  const mockProps = {
    file: mockFile,
    onError: vi.fn(),
    onLoad: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Loading State', () => {
    it('shows loading state initially', () => {
      vi.mocked(TauriAPI.readTextFile).mockReturnValueOnce(new Promise(() => {}));

      render(<MarkdownPreview {...mockProps} />);

      expect(screen.getByText('Loading markdown…')).toBeInTheDocument();
    });

    it('shows animated loading placeholder', () => {
      vi.mocked(TauriAPI.readTextFile).mockReturnValueOnce(new Promise(() => {}));

      render(<MarkdownPreview {...mockProps} />);

      expect(screen.getByRole('status', { name: 'Loading preview' })).toBeInTheDocument();
    });
  });

  describe('Successful Load', () => {
    it('renders markdown content after loading', async () => {
      vi.mocked(TauriAPI.readTextFile).mockResolvedValueOnce('# Hello World\n\nThis is a test.');

      render(<MarkdownPreview {...mockProps} />);

      await waitFor(() => {
        expect(document.body.textContent).toContain('Hello World');
      });
    });

    it('calls onLoad after successful load', async () => {
      vi.mocked(TauriAPI.readTextFile).mockResolvedValueOnce('# Title');

      render(<MarkdownPreview {...mockProps} />);

      await waitFor(() => {
        expect(mockProps.onLoad).toHaveBeenCalled();
      });
    });

    it('reads file content using TauriAPI', async () => {
      render(<MarkdownPreview {...mockProps} />);

      await waitFor(() => {
        expect(TauriAPI.readTextFile).toHaveBeenCalledWith('C:\\Users\\Test\\README.md');
      });
    });
  });

  describe('View Mode Toggle', () => {
    it('renders Rendered and Raw view mode buttons', async () => {
      vi.mocked(TauriAPI.readTextFile).mockResolvedValueOnce('# Title');

      render(<MarkdownPreview {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByText('Rendered')).toBeInTheDocument();
        expect(screen.getByText('Raw')).toBeInTheDocument();
      });
    });

    it('defaults to rendered mode', async () => {
      vi.mocked(TauriAPI.readTextFile).mockResolvedValueOnce('# Title');

      render(<MarkdownPreview {...mockProps} />);

      await waitFor(() => {
        const renderedButton = screen.getByText('Rendered');
        expect(renderedButton.closest('[role="radio"]')).toHaveAttribute('aria-checked', 'true');
      });
    });

    it('switches to raw mode when Raw button is clicked', async () => {
      vi.mocked(TauriAPI.readTextFile).mockResolvedValueOnce('# Title\n\nSome text here.');

      render(<MarkdownPreview {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByText('Raw')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText('Raw'));

      // In raw mode, should show raw markdown text in a pre element
      const preElement = document.querySelector('pre');
      expect(preElement).toBeInTheDocument();
      expect(preElement?.textContent).toContain('# Title');
      expect(preElement?.textContent).toContain('Some text here.');
    });

    it('switches back to rendered mode', async () => {
      vi.mocked(TauriAPI.readTextFile).mockResolvedValueOnce('# Title');

      render(<MarkdownPreview {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByText('Rendered')).toBeInTheDocument();
      });

      // Switch to raw
      fireEvent.click(screen.getByText('Raw'));

      // Switch back to rendered
      fireEvent.click(screen.getByText('Rendered'));

      const renderedButton = screen.getByText('Rendered');
      expect(renderedButton.closest('[role="radio"]')).toHaveAttribute('aria-checked', 'true');
    });
  });

  describe('Rendering (the library Markdown)', () => {
    const renderWith = async (md: string) => {
      vi.mocked(TauriAPI.readTextFile).mockResolvedValueOnce(md);
      render(<MarkdownPreview {...mockProps} />);
      await waitFor(() => expect(mockProps.onLoad).toHaveBeenCalled());
    };

    it('renders headings as headings', async () => {
      await renderWith('# Main Title');
      expect(
        await screen.findByRole('heading', { level: 1, name: 'Main Title' }),
      ).toBeInTheDocument();
    });

    it('renders bold and italic text', async () => {
      await renderWith('**bold text** and *italic text*');
      expect((await screen.findByText('bold text')).tagName).toBe('STRONG');
      expect(screen.getByText('italic text').tagName).toBe('EM');
    });

    it('renders a list with one bullet per item (no extra "•")', async () => {
      await renderWith('- one\n- two');
      const items = await screen.findAllByRole('listitem');
      expect(items).toHaveLength(2);
      expect(items[0].closest('ul')).toBeInTheDocument();
      expect(document.body.textContent).not.toContain('•');
    });

    it('renders GitHub-flavoured tables', async () => {
      await renderWith('| a | b |\n|---|---|\n| 1 | 2 |');
      expect(await screen.findByRole('table')).toBeInTheDocument();
      expect(screen.getByRole('cell', { name: '2' })).toBeInTheDocument();
    });

    it('renders code blocks', async () => {
      await renderWith('```ts\nconst x = 1;\n```');
      expect(await screen.findByText('const x = 1;')).toBeInTheDocument();
    });

    it('keeps a clicked link from navigating the window', async () => {
      await renderWith('[site](https://example.com)');
      const link = await screen.findByRole('link', { name: 'site' });
      const click = new MouseEvent('click', { bubbles: true, cancelable: true });
      link.dispatchEvent(click);
      expect(click.defaultPrevented).toBe(true);
    });
  });

  describe('Raw HTML in the file', () => {
    it('never renders script tags or their code', async () => {
      vi.mocked(TauriAPI.readTextFile).mockResolvedValueOnce(
        '<script>alert("xss")</script>\n\nNormal text',
      );
      render(<MarkdownPreview {...mockProps} />);
      expect(await screen.findByText('Normal text')).toBeInTheDocument();
      // raw HTML is shown as plain text, never turned into elements
      expect(document.querySelector('script')).not.toBeInTheDocument();
      expect(document.body.innerHTML).not.toContain('<script');
    });

    it('never renders raw HTML elements with handlers', async () => {
      vi.mocked(TauriAPI.readTextFile).mockResolvedValueOnce(
        '<img src="x" onerror="alert(1)">\n\ntext',
      );
      render(<MarkdownPreview {...mockProps} />);
      expect(await screen.findByText('text')).toBeInTheDocument();
      expect(document.querySelector('img[onerror]')).not.toBeInTheDocument();
    });
  });

  describe('Error Handling', () => {
    it('shows error state when file read fails', async () => {
      vi.mocked(TauriAPI.readTextFile).mockRejectedValueOnce(new Error('File not found'));

      render(<MarkdownPreview {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByText('Cannot preview markdown')).toBeInTheDocument();
        expect(screen.getByText('File not found')).toBeInTheDocument();
      });
    });

    it('calls onError when file read fails', async () => {
      const error = new Error('Permission denied');
      vi.mocked(TauriAPI.readTextFile).mockRejectedValueOnce(error);

      render(<MarkdownPreview {...mockProps} />);

      await waitFor(() => {
        expect(mockProps.onError).toHaveBeenCalledWith(error);
      });
    });

    it('shows error for files too large to preview', async () => {
      const largeFile: FileEntry = {
        ...mockFile,
        size: 10 * 1024 * 1024, // 10MB > 5MB limit
      };

      render(<MarkdownPreview {...mockProps} file={largeFile} />);

      await waitFor(() => {
        expect(screen.getByText('Cannot preview markdown')).toBeInTheDocument();
        expect(screen.getByText('File is too large for preview')).toBeInTheDocument();
      });
    });
  });

  describe('Raw View', () => {
    it('shows raw markdown in pre element', async () => {
      const rawContent = '# Title\n\n**Bold** and *italic*';
      vi.mocked(TauriAPI.readTextFile).mockResolvedValueOnce(rawContent);

      render(<MarkdownPreview {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByText('Raw')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText('Raw'));

      const preElement = document.querySelector('pre');
      expect(preElement).toBeInTheDocument();
      expect(preElement?.textContent).toContain('# Title');
      expect(preElement?.textContent).toContain('**Bold**');
    });
  });

  describe('File Path Changes', () => {
    it('reloads content when file path changes', async () => {
      vi.mocked(TauriAPI.readTextFile)
        .mockResolvedValueOnce('# First File')
        .mockResolvedValueOnce('# Second File');

      const { rerender } = render(<MarkdownPreview {...mockProps} />);

      await waitFor(() => {
        expect(TauriAPI.readTextFile).toHaveBeenCalledWith('C:\\Users\\Test\\README.md');
      });

      const newFile: FileEntry = {
        ...mockFile,
        path: 'C:\\Users\\Test\\CHANGELOG.md',
        name: 'CHANGELOG.md',
      };
      rerender(<MarkdownPreview {...mockProps} file={newFile} />);

      await waitFor(() => {
        expect(TauriAPI.readTextFile).toHaveBeenCalledWith('C:\\Users\\Test\\CHANGELOG.md');
      });
    });
  });

  describe('Callback Handling', () => {
    it('works without optional callbacks', async () => {
      vi.mocked(TauriAPI.readTextFile).mockResolvedValueOnce('# Test');

      const propsWithoutCallbacks = { file: mockFile };
      expect(() => render(<MarkdownPreview {...propsWithoutCallbacks} />)).not.toThrow();
    });
  });

  describe('Component Structure', () => {
    it('shows no heading of its own (Quick Look shows only the content)', async () => {
      vi.mocked(TauriAPI.readTextFile).mockResolvedValueOnce('content');

      render(<MarkdownPreview {...mockProps} />);

      await waitFor(() => expect(mockProps.onLoad).toHaveBeenCalled());
      expect(screen.queryByText('Markdown Preview')).not.toBeInTheDocument();
    });
  });

  describe('Edge Cases', () => {
    it('handles empty markdown file', async () => {
      vi.mocked(TauriAPI.readTextFile).mockResolvedValueOnce('');

      render(<MarkdownPreview {...mockProps} />);

      await waitFor(() => {
        expect(mockProps.onLoad).toHaveBeenCalled();
      });
    });

    it('handles file with special characters in name', async () => {
      vi.mocked(TauriAPI.readTextFile).mockResolvedValueOnce('content');

      const specialFile: FileEntry = {
        ...mockFile,
        name: 'my file (1) [copy].md',
        path: 'C:\\Users\\Test\\my file (1) [copy].md',
      };

      expect(() => render(<MarkdownPreview {...mockProps} file={specialFile} />)).not.toThrow();
    });

    it('handles markdown with code blocks', async () => {
      const mdWithCode = '```\ncode block\n```';
      vi.mocked(TauriAPI.readTextFile).mockResolvedValueOnce(mdWithCode);

      render(<MarkdownPreview {...mockProps} />);

      await waitFor(() => {
        const rendered = document.querySelector('.prose-sm.text-xs');
        if (rendered) {
          expect(rendered.innerHTML).toContain('<pre');
          expect(rendered.innerHTML).toContain('<code');
        }
      });
    });

    it('handles non-Error rejection in readTextFile', async () => {
      vi.mocked(TauriAPI.readTextFile).mockRejectedValueOnce('string error');

      render(<MarkdownPreview {...mockProps} />);

      await waitFor(() => {
        expect(screen.getByText('Cannot preview markdown')).toBeInTheDocument();
      });
    });
  });
});
