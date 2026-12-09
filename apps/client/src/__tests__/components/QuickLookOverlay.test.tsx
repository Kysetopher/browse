import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import type { FileEntry } from '@/lib/tauri-api';
import type { PreviewProps } from '@/lib/preview-factory';

const canPreview = vi.fn();
const getPreviewComponent = vi.fn();
vi.mock('@/lib/preview-factory', () => ({
  defaultPreviewFactory: {
    canPreview: (f: FileEntry) => canPreview(f),
    getPreviewComponent: (f: FileEntry) => getPreviewComponent(f),
  },
}));

// The library Sheet, reduced to what Quick Look relies on: open state, onOpenChange, a title and content.
vi.mock('@chris/ui', () => ({
  Sheet: ({ children }: { children: React.ReactNode }) => <div data-testid="sheet">{children}</div>,
  SheetContent: ({
    children,
    onKeyDown,
  }: {
    children: React.ReactNode;
    onKeyDown?: (e: React.KeyboardEvent) => void;
  }) => (
    <div data-testid="sheet-content" tabIndex={-1} onKeyDown={onKeyDown}>
      {children}
    </div>
  ),
  SheetTitle: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <h2 className={className}>{children}</h2>
  ),
}));

import QuickLookOverlay from '@/components/QuickLookOverlay';

const file = (over: Partial<FileEntry> = {}): FileEntry => ({
  name: 'photo.png',
  path: '/pics/photo.png',
  size: 1000,
  is_dir: false,
  modified: Date.now(),
  file_type: 'image',
  ...over,
});

const FakePreview = ({ file: f }: PreviewProps) => <div data-testid="preview">{f.path}</div>;

describe('QuickLookOverlay (preview sheet)', () => {
  beforeEach(() => {
    canPreview.mockReset().mockReturnValue(true);
    getPreviewComponent.mockReset().mockResolvedValue(FakePreview);
  });

  it('shows only the factory preview for the file inside the sheet', async () => {
    render(<QuickLookOverlay file={file()} onClose={vi.fn()} />);
    expect(await screen.findByTestId('preview')).toHaveTextContent('/pics/photo.png');
    const content = screen.getByTestId('sheet-content');
    // The title is for screen readers only; nothing else is rendered next to the preview.
    expect(screen.getByRole('heading', { name: 'photo.png' })).toHaveClass('sr-only');
    expect(content.textContent).toBe('photo.png/pics/photo.png');
  });

  it('says there is no preview for files the factory cannot show', async () => {
    canPreview.mockReturnValue(false);
    render(<QuickLookOverlay file={file({ name: 'a.bin', path: '/a.bin' })} onClose={vi.fn()} />);
    expect(await screen.findByText('noPreview')).toBeInTheDocument();
    expect(getPreviewComponent).not.toHaveBeenCalled();
  });

  it('closes on Space', async () => {
    const onClose = vi.fn();
    render(<QuickLookOverlay file={file()} onClose={onClose} />);
    await screen.findByTestId('preview');
    fireEvent.keyDown(screen.getByTestId('sheet-content'), { key: ' ' });
    expect(onClose).toHaveBeenCalled();
  });
});
