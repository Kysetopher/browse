import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import PickerBar from '@/components/explorer/PickerBar';

// a Save dialog from another app (the portal's request), naming the file "notes.txt"
vi.mock('@/lib/picker', () => ({
  getPicker: () => ({ mode: 'save', current_name: 'notes.txt', filters: [], files: [] }),
  usePickerFilterIndex: () => null,
  setPickerFilter: vi.fn(),
  finishPick: vi.fn(),
  PICK_FILE_EVENT: 'pick-file',
}));

describe('PickerBar in a Save dialog', () => {
  it('focuses the name field with the name selected up to the extension', () => {
    render(
      <PickerBar
        currentPath="/home/u/Documents"
        files={[]}
        selectedFiles={new Set()}
        navigateTo={vi.fn()}
      />,
    );
    const input = screen.getByRole('textbox') as HTMLInputElement;
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe('notes.txt');
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 5]); // "notes", the ".txt" kept
  });
});
