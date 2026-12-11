import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import FileDetailsDialog from '@/components/dialogs/FileDetailsDialog';

const api = vi.hoisted(() => ({
  getFileNotes: vi.fn(),
  getFileAnnotations: vi.fn(),
  getFileMetadata: vi.fn(),
  getAllMetadataKeys: vi.fn(),
  addFileNote: vi.fn(),
}));

vi.mock('@/lib/tauri-api', () => ({ TauriAPI: api }));

const flush = () => act(() => new Promise((r) => setTimeout(r, 0)));

describe('FileDetailsDialog', () => {
  const onClose = vi.fn();
  const props = { isOpen: true, onClose, filePath: '/home/u/report.txt' };

  beforeEach(() => {
    vi.clearAllMocks();
    api.getFileNotes.mockResolvedValue([]);
    api.getFileAnnotations.mockResolvedValue([]);
    api.getFileMetadata.mockResolvedValue([]);
    api.getAllMetadataKeys.mockResolvedValue([]);
  });

  it('renders nothing when closed', () => {
    render(<FileDetailsDialog {...props} isOpen={false} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the title, file name and the three tabs', async () => {
    render(<FileDetailsDialog {...props} />);
    await flush();
    expect(screen.getByRole('dialog')).toHaveAccessibleName('File Details');
    expect(screen.getByText('report.txt')).toBeInTheDocument();
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect(screen.getByText(/No notes yet/)).toBeInTheDocument();
  });

  it('opens on the requested tab', async () => {
    render(<FileDetailsDialog {...props} initialTab="metadata" />);
    await flush();
    expect(screen.getByRole('tab', { name: /Metadata/ })).toHaveAttribute('data-state', 'active');
    expect(screen.getByText(/No metadata fields/)).toBeInTheDocument();
  });

  it('closes on Escape and from the close button', async () => {
    render(<FileDetailsDialog {...props} />);
    await flush();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('Escape in the new-note title only closes the note form', async () => {
    render(<FileDetailsDialog {...props} />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Add Note' }));
    const title = screen.getByPlaceholderText('Note title...');
    fireEvent.keyDown(title, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.queryByPlaceholderText('Note title...')).not.toBeInTheDocument(),
    );
  });

  it('does not close on an outside click (it would lose unsaved input)', async () => {
    render(<FileDetailsDialog {...props} />);
    await flush();
    fireEvent.pointerDown(document.body);
    expect(onClose).not.toHaveBeenCalled();
  });
});
