import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const openFile = vi.fn(() => Promise.resolve());
vi.mock('@/lib/tauri-api', () => ({
  TauriAPI: {
    openFile: (...a: unknown[]) => openFile(...(a as [])),
    addRecentFile: vi.fn(() => Promise.resolve()),
  },
}));
vi.mock('@/lib/picker', () => ({ isPicker: () => false, PICK_FILE_EVENT: 'pick' }));
vi.mock('@/hooks/use-open-with-prefs', () => ({
  isCodeFile: (p: string) => p.endsWith('.ts'),
  getFileExtension: (p: string) => p.split('.').pop() ?? '',
  getOpenPreference: () => null,
}));

import { useFileActions, type FileActionsDeps } from '@/hooks/use-file-actions';
import type { FileEntry } from '@/lib/tauri-api';

const file = (name: string, extra: Partial<FileEntry> = {}): FileEntry =>
  ({
    name,
    path: `/home/u/${name}`,
    is_dir: false,
    size: 1000,
    modified: 0,
    ...extra,
  }) as FileEntry;

const setup = () => {
  const deps = {
    splitLayoutRef: { current: { addTab: vi.fn() } },
    activeGroupRef: { current: { id: 'g' } },
    setSelectedFiles: vi.fn(),
    setSelectedFile: vi.fn(),
    toast: vi.fn(),
    navigateWithHistory: vi.fn(),
    crossTabSelection: {},
    refetch: vi.fn(),
    openOpenWithDialog: vi.fn(),
    openPreview: vi.fn(),
  } as unknown as FileActionsDeps;
  const { result } = renderHook(() => useFileActions(deps));
  return { deps, open: (f: FileEntry) => act(() => result.current.handleFileDoubleClick(f)) };
};

describe('useFileActions: double-click', () => {
  beforeEach(() => openFile.mockClear());

  it.each(['clip.mp4', 'song.mp3', 'photo.png', 'doc.pdf', 'notes.txt'])(
    'opens %s in the preview slide, not another app',
    async (name) => {
      const { deps, open } = setup();
      await open(file(name));
      expect(deps.openPreview).toHaveBeenCalledWith(expect.objectContaining({ name }));
      expect(openFile).not.toHaveBeenCalled();
    },
  );

  it('hands a file the slide cannot show to the default app', async () => {
    const { deps, open } = setup();
    await open(file('setup.bin'));
    expect(deps.openPreview).not.toHaveBeenCalled();
    expect(openFile).toHaveBeenCalledWith('/home/u/setup.bin');
  });

  it('opens a folder by navigating into it', async () => {
    const { deps, open } = setup();
    await open(file('docs', { is_dir: true }));
    expect(deps.navigateWithHistory).toHaveBeenCalledWith('/home/u/docs');
    expect(deps.openPreview).not.toHaveBeenCalled();
  });

  it('still asks how to open a code file with no saved choice', async () => {
    const { deps, open } = setup();
    await open(file('main.ts'));
    expect(deps.openOpenWithDialog).toHaveBeenCalled();
    expect(deps.openPreview).not.toHaveBeenCalled();
  });
});
