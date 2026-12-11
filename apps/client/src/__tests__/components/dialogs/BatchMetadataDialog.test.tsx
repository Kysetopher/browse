import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import BatchMetadataDialog from '@/components/dialogs/BatchMetadataDialog';
import { TauriAPI, type FileEntry } from '@/lib/tauri-api';

vi.mock('@/lib/tauri-api', () => ({
  TauriAPI: {
    getFileTagsBatch: vi.fn(),
    getAllFileTags: vi.fn(),
    getFileNotes: vi.fn(),
    batchAddTags: vi.fn(),
    batchRemoveTags: vi.fn(),
    batchSetNotes: vi.fn(),
  },
}));

vi.mock('@/lib/utils', () => ({ getFileIcon: () => null }));

// A stable `t` (the shared setup mock makes a new one per render, and the dialog's
// load effect depends on `t`, so it would reload forever).
vi.mock('react-i18next', () => {
  const t = (key: string) => key.split('.').pop()!;
  return { useTranslation: () => ({ t }) };
});

const files = [
  { name: 'a.txt', path: '/d/a.txt', is_dir: false },
  { name: 'b.txt', path: '/d/b.txt', is_dir: false },
] as unknown as FileEntry[];

describe('BatchMetadataDialog', () => {
  const onClose = vi.fn();
  const onComplete = vi.fn();
  const props = { isOpen: true, onClose, onComplete, files };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(TauriAPI.getFileTagsBatch).mockResolvedValue({
      '/d/a.txt': [{ name: 'work', color: 'var(--color-good)' }],
      '/d/b.txt': [{ name: 'work', color: 'var(--color-good)' }],
    });
    vi.mocked(TauriAPI.getAllFileTags).mockResolvedValue([
      { name: 'work', color: 'var(--color-good)' },
      { name: 'home', color: 'var(--color-warn)' },
    ]);
    vi.mocked(TauriAPI.getFileNotes).mockResolvedValue([]);
    vi.mocked(TauriAPI.batchAddTags).mockResolvedValue(undefined as never);
  });

  const loaded = () => screen.findByText('commonTags');

  it('renders nothing when closed', () => {
    render(<BatchMetadataDialog {...props} isOpen={false} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the selected files and their common tags', async () => {
    render(<BatchMetadataDialog {...props} />);
    expect(screen.getByRole('dialog')).toHaveAccessibleName('title');
    await loaded();
    expect(screen.getByText('a.txt')).toBeInTheDocument();
    expect(screen.getByText('b.txt')).toBeInTheDocument();
  });

  it('queues a new tag on Enter and applies it to all files', async () => {
    render(<BatchMetadataDialog {...props} />);
    await loaded();
    const input = screen.getByPlaceholderText('tagNamePlaceholder');
    fireEvent.change(input, { target: { value: 'urgent' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByText('urgent')).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /applyChanges/ }));
    });
    expect(TauriAPI.batchAddTags).toHaveBeenCalledWith(
      ['/d/a.txt', '/d/b.txt'],
      [{ name: 'urgent', color: 'var(--color-primary)' }],
    );
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('switches to the notes tab', async () => {
    render(<BatchMetadataDialog {...props} />);
    await loaded();
    // Radix Tabs activate on mousedown.
    fireEvent.mouseDown(screen.getByRole('tab', { name: /tabNotes/ }));
    expect(screen.getByPlaceholderText('noteContentPlaceholder')).toBeInTheDocument();
  });

  it('closes on Escape, also from the tag input', async () => {
    render(<BatchMetadataDialog {...props} />);
    await loaded();
    fireEvent.keyDown(screen.getByPlaceholderText('tagNamePlaceholder'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes from Cancel and the close button', async () => {
    render(<BatchMetadataDialog {...props} />);
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: 'cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('ignores a click outside the dialog (keeps queued changes)', async () => {
    render(<BatchMetadataDialog {...props} />);
    await loaded();
    await act(() => new Promise((r) => setTimeout(r, 0)));
    fireEvent.pointerDown(document.body);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('does not close while changes are being applied', async () => {
    vi.mocked(TauriAPI.batchAddTags).mockReturnValue(new Promise(() => {}));
    render(<BatchMetadataDialog {...props} />);
    await loaded();
    const input = screen.getByPlaceholderText('tagNamePlaceholder');
    fireEvent.change(input, { target: { value: 'urgent' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /applyChanges/ }));
    });
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });
});
