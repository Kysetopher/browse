import { describe, it, expect, vi } from 'vitest';
import { ContextMenuFactory, type ContextMenuAction } from '@/lib/context-menu-factory';
import { TauriAPI, type FileEntry } from '@/lib/tauri-api';

// "Open in VS Code" is a top-level item for a single file or folder, and opens the item's own path.
const entry = (path: string, is_dir: boolean): FileEntry => ({
  name: path.split('/').pop()!,
  path,
  is_dir,
  size: 0,
  modified: 0,
  file_type: is_dir ? 'folder' : 'ts',
  is_readonly: false,
});

// every action is a no-op stub: the menu only needs them to exist
const actions = new Proxy({}, { get: () => vi.fn() }) as unknown as ContextMenuAction;

describe('Open in VS Code', () => {
  for (const [label, file] of [
    ['a folder', entry('/home/u/project', true)],
    ['a file', entry('/home/u/project/main.ts', false)],
  ] as const) {
    it(`is in the menu for ${label} and opens its path`, () => {
      const menu = new ContextMenuFactory(actions).getFileContextMenu(file, new Set([file.path]));
      const item = menu.find((i) => i.id === 'open-in-vscode');
      expect(item).toBeDefined();
      item!.action!();
      expect(TauriAPI.openInVSCode).toHaveBeenCalledWith(file.path);
    });
  }

  it('is not offered for several items at once', () => {
    const file = entry('/home/u/a.ts', false);
    const menu = new ContextMenuFactory(actions).getFileContextMenu(
      file,
      new Set([file.path, '/home/u/b.ts']),
    );
    expect(menu.find((i) => i.id === 'open-in-vscode')).toBeUndefined();
  });
});
