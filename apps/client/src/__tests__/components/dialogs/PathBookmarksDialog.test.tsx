import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import PathBookmarksDialog from '@/components/dialogs/PathBookmarksDialog';

const setPathBookmark = vi.fn();
const removePathBookmark = vi.fn();
vi.mock('@/lib/path-bookmarks', () => ({
  getPathBookmarks: () => [{ slot: 1, path: '/home/u/docs' }],
  setPathBookmark: (...args: unknown[]) => setPathBookmark(...args),
  removePathBookmark: (...args: unknown[]) => removePathBookmark(...args),
  getFolderName: (p: string) => p.split('/').pop() ?? '',
}));

describe('PathBookmarksDialog', () => {
  const onClose = vi.fn();
  const onNavigate = vi.fn();
  const props = { isOpen: true, onClose, onNavigate, currentPath: '/home/u/src' };

  beforeEach(() => vi.clearAllMocks());

  it('renders nothing when closed', () => {
    render(<PathBookmarksDialog {...props} isOpen={false} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the nine slots with the saved bookmark', () => {
    render(<PathBookmarksDialog {...props} />);
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-label', 'Path Bookmarks');
    expect(screen.getByText('docs')).toBeInTheDocument();
    expect(screen.getAllByText('Empty')).toHaveLength(8);
  });

  it('navigates and closes when a filled slot is clicked', () => {
    render(<PathBookmarksDialog {...props} />);
    fireEvent.click(screen.getByText('docs'));
    expect(onNavigate).toHaveBeenCalledWith('/home/u/docs');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('assigns the current path when an empty slot is clicked', () => {
    render(<PathBookmarksDialog {...props} />);
    fireEvent.click(screen.getAllByText('Empty')[0]);
    expect(setPathBookmark).toHaveBeenCalledWith(2, '/home/u/src');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes on Escape', () => {
    render(<PathBookmarksDialog {...props} />);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes from the close button', () => {
    render(<PathBookmarksDialog {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on a click outside the dialog', async () => {
    render(<PathBookmarksDialog {...props} />);
    // Radix registers its outside-pointerdown listener one tick after opening.
    await act(() => new Promise((r) => setTimeout(r, 0)));
    fireEvent.pointerDown(document.body);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Escape while renaming a slot cancels the rename and keeps the dialog open', async () => {
    render(<PathBookmarksDialog {...props} />);
    fireEvent.contextMenu(screen.getByText('docs'));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Edit Label/ }));
    const input = await screen.findByPlaceholderText('Label...');
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByPlaceholderText('Label...')).not.toBeInTheDocument();
  });

  it('clears a slot from its context menu', async () => {
    render(<PathBookmarksDialog {...props} />);
    fireEvent.contextMenu(screen.getByText('docs'));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Clear/ }));
    expect(removePathBookmark).toHaveBeenCalledWith(1);
  });
});
