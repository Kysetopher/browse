import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import BatchConfirmDialog from '@/components/dialogs/BatchConfirmDialog';
import type { FileEntry } from '@/lib/tauri-api';

// Real English copy (setup.ts would return bare key segments).
vi.mock('react-i18next', async () => (await import('./en-i18n')).enI18nMock);

const entry = (name: string, isDir = false, size = 1024): FileEntry =>
  ({
    name,
    path: `/home/u/${name}`,
    size,
    is_dir: isDir,
    modified: 0,
    file_type: isDir ? 'folder' : 'file',
  }) as FileEntry;

describe('BatchConfirmDialog', () => {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  const files = [entry('a.txt'), entry('b.png'), entry('docs', true)];
  const props = { isOpen: true, operation: 'delete', files, onConfirm, onCancel };

  beforeEach(() => vi.clearAllMocks());

  it('renders nothing when closed or with no files', () => {
    const { rerender } = render(<BatchConfirmDialog {...props} isOpen={false} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    rerender(<BatchConfirmDialog {...props} files={[]} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('names the operation and count, lists the items and the summary', () => {
    render(<BatchConfirmDialog {...props} />);
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Delete 3 Items');
    expect(screen.getByText('a.txt')).toBeInTheDocument();
    expect(screen.getByText('docs')).toBeInTheDocument();
    expect(screen.getByText(/2 files, 1 folder/)).toBeInTheDocument();
    expect(screen.getByText(/moved to the Recycle Bin/)).toBeInTheDocument();
  });

  it('shows the destination for a move and no warning', () => {
    render(<BatchConfirmDialog {...props} operation="move" destination="/mnt/backup" />);
    expect(screen.getByText('/mnt/backup')).toBeInTheDocument();
    expect(screen.queryByText(/Recycle Bin/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Move All' })).toBeInTheDocument();
  });

  it('confirm calls onConfirm; the confirm button has focus so Enter confirms', () => {
    render(<BatchConfirmDialog {...props} />);
    const confirm = screen.getByRole('button', { name: 'Delete All' });
    expect(confirm).toHaveFocus();
    fireEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('Escape, Cancel and the close button cancel', () => {
    render(<BatchConfirmDialog {...props} />);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onCancel).toHaveBeenCalledTimes(3);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('a click outside cancels', async () => {
    render(<BatchConfirmDialog {...props} />);
    // Radix registers its outside-pointerdown listener one tick after opening.
    await act(() => new Promise((r) => setTimeout(r, 0)));
    fireEvent.pointerDown(document.body);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
