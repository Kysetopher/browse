import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import { SelectByDateDialog } from '@/extensions/advanced-selection/SelectByDateDialog';
import { SelectByExtensionDialog } from '@/extensions/advanced-selection/SelectByExtensionDialog';
import { SelectBySizeDialog } from '@/extensions/advanced-selection/SelectBySizeDialog';
import type { FileEntry } from '@/lib/tauri-api';

const now = Math.floor(Date.now() / 1000);
const file = (name: string, size: number): FileEntry =>
  ({
    name,
    path: `/d/${name}`,
    size,
    is_dir: false,
    modified: now,
    file_type: 'file',
  }) as FileEntry;
const files = [file('a.txt', 100), file('b.jpg', 5 * 1024 * 1024)];

const outsideClick = async () => {
  await act(() => new Promise((r) => setTimeout(r, 0)));
  fireEvent.pointerDown(document.body);
};

const dialogs = [
  ['SelectByDateDialog', SelectByDateDialog, 'Select by Date'],
  ['SelectByExtensionDialog', SelectByExtensionDialog, 'Select by File Type'],
  ['SelectBySizeDialog', SelectBySizeDialog, 'Select by Size'],
] as const;

describe.each(dialogs)('%s', (_name, Dialog, title) => {
  const onClose = vi.fn();
  const onSelect = vi.fn();
  const props = { isOpen: true, onClose, onSelect, files };

  beforeEach(() => vi.clearAllMocks());

  it('renders nothing when closed', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    render(<Dialog {...(props as any)} isOpen={false} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows its title', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    render(<Dialog {...(props as any)} />);
    expect(screen.getByRole('dialog')).toHaveAccessibleName(title);
  });

  it('cancels on Escape, the close button and an outside click', async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    render(<Dialog {...(props as any)} />);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await outsideClick();
    expect(onClose).toHaveBeenCalledTimes(3);
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe('select actions', () => {
  const onClose = vi.fn();
  const onSelect = vi.fn();
  beforeEach(() => vi.clearAllMocks());

  it('SelectByExtensionDialog selects the checked extensions', async () => {
    render(<SelectByExtensionDialog isOpen onClose={onClose} onSelect={onSelect} files={files} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('checkbox', { name: /\.txt/ }));
    });
    fireEvent.click(screen.getByRole('button', { name: 'Select Files' }));
    expect(onSelect).toHaveBeenCalledWith(['txt']);
    expect(onClose).toHaveBeenCalled();
  });

  it('SelectBySizeDialog selects by a typed minimum size', () => {
    render(<SelectBySizeDialog isOpen onClose={onClose} onSelect={onSelect} files={files} />);
    fireEvent.change(screen.getByLabelText('Minimum size'), { target: { value: '1000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Select 1 Files' }));
    expect(onSelect).toHaveBeenCalledWith(1000 * 1024, Infinity);
  });

  it('SelectByDateDialog selects with a preset', () => {
    render(<SelectByDateDialog isOpen onClose={onClose} onSelect={onSelect} files={files} />);
    fireEvent.click(screen.getByRole('button', { name: 'Today' }));
    fireEvent.click(screen.getByRole('button', { name: /Select 2 Files/ }));
    expect(onSelect).toHaveBeenCalledWith(expect.any(Date), expect.any(Date));
  });
});
