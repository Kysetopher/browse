import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import FileTagsDialog from '@/components/dialogs/FileTagsDialog';

// Real English copy (setup.ts would return bare key segments).
vi.mock('react-i18next', async () => (await import('./en-i18n')).enI18nMock);

const mockGetFileTags = vi.fn();
const mockSetFileTags = vi.fn();

vi.mock('@/lib/tauri-api', () => ({
  TauriAPI: {
    getFileTags: (...args: unknown[]) => mockGetFileTags(...args),
    setFileTags: (...args: unknown[]) => mockSetFileTags(...args),
  },
}));

describe('FileTagsDialog', () => {
  const onClose = vi.fn();
  const onSaved = vi.fn();
  const props = { isOpen: true, onClose, onSaved, filePath: '/home/u/report.pdf' };

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetFileTags.mockResolvedValue([{ name: 'work', color: 'var(--color-primary)' }]);
    mockSetFileTags.mockResolvedValue(undefined);
  });

  it('renders nothing when closed', () => {
    render(<FileTagsDialog {...props} isOpen={false} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the title, file name and the loaded tags', async () => {
    render(<FileTagsDialog {...props} />);
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Manage Tags');
    expect(screen.getByText('report.pdf')).toBeInTheDocument();
    expect(await screen.findByText('work')).toBeInTheDocument();
    expect(mockGetFileTags).toHaveBeenCalledWith('/home/u/report.pdf');
  });

  it('Enter in the name field adds a tag; duplicates are refused', async () => {
    render(<FileTagsDialog {...props} />);
    await screen.findByText('work');
    const input = screen.getByPlaceholderText('Tag name...');
    expect(input).toHaveFocus();

    fireEvent.change(input, { target: { value: 'urgent' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByText('urgent')).toBeInTheDocument();
    expect(input).toHaveValue('');

    fireEvent.change(input, { target: { value: 'Work' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByRole('alert')).toHaveTextContent('Tag "Work" already exists on this file.');
  });

  it('removes a tag and saves the list', async () => {
    render(<FileTagsDialog {...props} />);
    await screen.findByText('work');
    fireEvent.click(screen.getByRole('button', { name: 'Remove tag "work"' }));
    expect(screen.queryByText('work')).not.toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save tags' }));
    });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(mockSetFileTags).toHaveBeenCalledWith('/home/u/report.pdf', []);
    expect(onSaved).toHaveBeenCalledWith([]);
  });

  it('shows the save error and stays open', async () => {
    mockSetFileTags.mockRejectedValue('disk full');
    render(<FileTagsDialog {...props} />);
    await screen.findByText('work');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save tags' }));
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('disk full');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('Escape, Cancel and the close button close without saving', async () => {
    render(<FileTagsDialog {...props} />);
    await screen.findByText('work');
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel tag changes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(3);
    expect(mockSetFileTags).not.toHaveBeenCalled();
  });

  it('does not close on a click outside (unsaved tag edits would be lost)', async () => {
    render(<FileTagsDialog {...props} />);
    await screen.findByText('work');
    await act(() => new Promise((r) => setTimeout(r, 0)));
    fireEvent.pointerDown(document.body);
    expect(onClose).not.toHaveBeenCalled();
  });
});
