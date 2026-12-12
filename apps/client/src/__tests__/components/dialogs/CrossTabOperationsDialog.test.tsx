import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import CrossTabOperationsDialog from '@/components/dialogs/CrossTabOperationsDialog';
import type { CrossTabSelection } from '@/hooks/use-cross-tab-selection';
import type { FileEntry } from '@/lib/tauri-api';

const file = (name: string, size = 2048) =>
  ({ name, path: `/a/${name}`, is_dir: false, size }) as unknown as FileEntry;

const selections = new Map<string, CrossTabSelection>([
  ['t1', { tabId: 't1', tabPath: '/a', files: [file('one.txt'), file('two.txt')] }],
  ['t2', { tabId: 't2', tabPath: '/b', files: [file('three.txt')] }],
]);

describe('CrossTabOperationsDialog', () => {
  const onClose = vi.fn();
  const onMoveAll = vi.fn(() => Promise.resolve());
  const onCopyAll = vi.fn(() => Promise.resolve());
  const onCompressAll = vi.fn(() => Promise.resolve());
  const onDeleteAll = vi.fn(() => Promise.resolve());
  const onPickFolder = vi.fn(() => Promise.resolve('/dest' as string | null));
  const props = {
    isOpen: true,
    onClose,
    selections,
    totalSelectedCount: 3,
    selectedTabCount: 2,
    onMoveAll,
    onCopyAll,
    onCompressAll,
    onDeleteAll,
    onPickFolder,
  };

  beforeEach(() => vi.clearAllMocks());

  it('renders nothing when closed', () => {
    render(<CrossTabOperationsDialog {...props} isOpen={false} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('lists the selected files grouped by tab', () => {
    render(<CrossTabOperationsDialog {...props} />);
    expect(screen.getByRole('dialog')).toHaveAccessibleName('title');
    expect(screen.getByText('/a')).toBeInTheDocument();
    expect(screen.getByText('/b')).toBeInTheDocument();
    expect(screen.getByText('three.txt')).toBeInTheDocument();
    expect(screen.getAllByText('2.0 KB')).toHaveLength(3);
  });

  it('disables destination operations until a destination is set', async () => {
    render(<CrossTabOperationsDialog {...props} />);
    expect(screen.getByRole('button', { name: /moveAll/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /deleteAll/ })).not.toBeDisabled();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'browse' }));
    });
    expect(screen.getByDisplayValue('/dest')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /moveAll/ })).not.toBeDisabled();
  });

  it('runs copy to the typed destination', async () => {
    render(<CrossTabOperationsDialog {...props} />);
    fireEvent.change(screen.getByPlaceholderText('destinationPlaceholder'), {
      target: { value: ' /out ' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /copyAll/ }));
    });
    expect(onCopyAll).toHaveBeenCalledWith('/out');
  });

  it('closes on Escape, Cancel and the close button', () => {
    render(<CrossTabOperationsDialog {...props} />);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('closes on a click outside, within the browse window', async () => {
    render(<CrossTabOperationsDialog {...props} />);
    await act(() => new Promise((r) => setTimeout(r, 0)));
    fireEvent.pointerDown(document.body);
    expect(onClose).toHaveBeenCalled();
  });

  it('does not close while an operation is running', async () => {
    onDeleteAll.mockReturnValueOnce(new Promise(() => {}));
    render(<CrossTabOperationsDialog {...props} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /deleteAll/ }));
    });
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).not.toHaveBeenCalled();
  });
});
