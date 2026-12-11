import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import OpenWithDialog from '@/components/dialogs/OpenWithDialog';

const setOpenPreference = vi.fn();
vi.mock('@/hooks/use-open-with-prefs', () => ({
  getFileExtension: (p: string) => p.split('.').pop() ?? '',
  isCodeFile: (p: string) => p.endsWith('.ts'),
  setOpenPreference: (...args: unknown[]) => setOpenPreference(...args),
}));

describe('OpenWithDialog', () => {
  const onClose = vi.fn();
  const onChoose = vi.fn();
  const props = { isOpen: true, onClose, onChoose, filePath: '/home/u/app.ts' };

  beforeEach(() => vi.clearAllMocks());

  it('renders nothing when closed', () => {
    render(<OpenWithDialog {...props} isOpen={false} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows title, file name and the three handlers for a code file', () => {
    render(<OpenWithDialog {...props} />);
    expect(screen.getByRole('dialog')).toHaveAccessibleName('title');
    expect(screen.getByText('app.ts')).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
  });

  it('hides the built-in editor for a non-code file', () => {
    render(<OpenWithDialog {...props} filePath="/home/u/photo.png" />);
    expect(screen.getAllByRole('radio')).toHaveLength(2);
  });

  it('opens with the chosen handler', () => {
    render(<OpenWithDialog {...props} />);
    fireEvent.click(screen.getByRole('radio', { name: /vscode/ }));
    fireEvent.click(screen.getByRole('button', { name: 'open' }));
    expect(onChoose).toHaveBeenCalledWith('vscode');
    expect(onClose).toHaveBeenCalled();
    expect(setOpenPreference).not.toHaveBeenCalled();
  });

  it('remembers the choice when the checkbox is ticked', async () => {
    render(<OpenWithDialog {...props} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('checkbox'));
    });
    fireEvent.click(screen.getByRole('button', { name: 'open' }));
    expect(setOpenPreference).toHaveBeenCalledWith('ts', 'xplorer-editor');
  });

  it('Enter on an option opens with it', () => {
    render(<OpenWithDialog {...props} />);
    fireEvent.keyDown(screen.getByRole('radio', { name: /systemDefault/ }), { key: 'Enter' });
    expect(onChoose).toHaveBeenCalledWith('xplorer-editor');
  });

  it('Escape, Cancel and the close button call onClose without choosing', () => {
    render(<OpenWithDialog {...props} />);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(3);
    expect(onChoose).not.toHaveBeenCalled();
  });

  it('a click outside the dialog cancels', async () => {
    render(<OpenWithDialog {...props} />);
    // Radix registers its outside-pointerdown listener one tick after opening.
    await act(() => new Promise((r) => setTimeout(r, 0)));
    fireEvent.pointerDown(document.body);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onChoose).not.toHaveBeenCalled();
  });
});
