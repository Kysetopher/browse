import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import AdvancedSelectDialog from '@/components/explorer/AdvancedSelectDialog';
import type { FileEntry } from '@/lib/tauri-api';

const file = (name: string, size = 10): FileEntry =>
  ({ name, path: `/d/${name}`, size, is_dir: false, modified: 0, file_type: 'file' }) as FileEntry;

describe('AdvancedSelectDialog', () => {
  const onClose = vi.fn();
  const setSelectedFiles = vi.fn();
  const showToast = vi.fn();
  const files = [file('a.txt'), file('b.jpg'), file('c.txt')];
  const props = {
    isOpen: true,
    onClose,
    files,
    selectedFiles: new Set<string>(),
    setSelectedFiles,
    showToast,
  };

  beforeEach(() => vi.clearAllMocks());

  it('renders nothing when closed', () => {
    render(<AdvancedSelectDialog {...props} isOpen={false} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('selects the files matching an extension filter', async () => {
    render(<AdvancedSelectDialog {...props} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('checkbox', { name: 'byExtension' }));
    });
    fireEvent.change(screen.getByPlaceholderText('jpg, png, gif'), { target: { value: 'txt' } });
    fireEvent.click(screen.getByRole('button', { name: 'addExtensionsAria' }));
    fireEvent.click(screen.getByRole('button', { name: 'applyAria' }));
    expect(setSelectedFiles).toHaveBeenCalledWith(new Set(['/d/a.txt', '/d/c.txt']));
    expect(onClose).toHaveBeenCalled();
  });

  it('switches the selection mode with the segmented control', () => {
    render(<AdvancedSelectDialog {...props} />);
    const invert = screen.getByRole('radio', { name: 'invertSelection' });
    fireEvent.click(invert);
    expect(invert).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByRole('checkbox', { name: 'byExtension' })).not.toBeInTheDocument();
  });

  it('closes on Escape, the close button and Cancel', () => {
    render(<AdvancedSelectDialog {...props} />);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByRole('button', { name: 'cancelAria' }));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('does not close on an outside click (it would lose the filters)', async () => {
    render(<AdvancedSelectDialog {...props} />);
    await act(() => new Promise((r) => setTimeout(r, 0)));
    fireEvent.pointerDown(document.body);
    expect(onClose).not.toHaveBeenCalled();
  });
});
