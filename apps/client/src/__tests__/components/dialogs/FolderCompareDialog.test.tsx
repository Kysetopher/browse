import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import FolderCompareDialog from '@/components/dialogs/FolderCompareDialog';

const compareFolders = vi.hoisted(() => vi.fn());
vi.mock('@/lib/folder-compare', () => ({ compareFolders }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/lib/utils', () => ({
  formatFileSize: (n: number) => `${n} B`,
  formatDate: (n: number) => `d${n}`,
}));

describe('FolderCompareDialog', () => {
  const onClose = vi.fn();
  const props = { isOpen: true, onClose, initialLeft: '/a', initialRight: '/b' };

  beforeEach(() => {
    vi.clearAllMocks();
    compareFolders.mockResolvedValue({
      onlyInLeft: [{ name: 'x.txt', path: '/a/x.txt', size: 1, modifiedAt: 1 }],
      onlyInRight: [],
      different: [],
      identical: [{ name: 'y.txt', leftPath: '/a/y.txt', rightPath: '/b/y.txt', size: 2 }],
      summary: {
        totalLeft: 2,
        totalRight: 1,
        different: 0,
        onlyLeft: 1,
        onlyRight: 0,
        identical: 1,
      },
    });
  });

  it('renders nothing when closed', () => {
    render(<FolderCompareDialog {...props} isOpen={false} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('compares the two folders and lists the result rows', async () => {
    render(<FolderCompareDialog {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'ariaCompare' }));
    await waitFor(() => expect(screen.getByText('x.txt')).toBeInTheDocument());
    expect(compareFolders).toHaveBeenCalledWith('/a', '/b');
    expect(screen.getByText('y.txt')).toBeInTheDocument();
  });

  it('selecting a row shows the copy buttons', async () => {
    render(<FolderCompareDialog {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'ariaCompare' }));
    await waitFor(() => expect(screen.getByText('x.txt')).toBeInTheDocument());
    await act(async () => {
      fireEvent.click(screen.getByRole('checkbox', { name: 'x.txt' }));
    });
    expect(screen.getByRole('checkbox', { name: 'x.txt' })).toBeChecked();
    expect(screen.getByTitle('copyLeftToRightTitle')).toBeInTheDocument();
  });

  it('closes on Escape and from the footer Close button', () => {
    render(<FolderCompareDialog {...props} />);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText('close'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('does not close on an outside click (it would lose paths and results)', async () => {
    render(<FolderCompareDialog {...props} />);
    await act(() => new Promise((r) => setTimeout(r, 0)));
    fireEvent.pointerDown(document.body);
    expect(onClose).not.toHaveBeenCalled();
  });
});
