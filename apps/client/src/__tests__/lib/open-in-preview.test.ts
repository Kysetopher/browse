import { describe, it, expect } from 'vitest';
import { opensInPreview } from '@/lib/open-in-preview';
import type { FileEntry } from '@/lib/tauri-api';

const f = (name: string, extra: Partial<FileEntry> = {}): FileEntry =>
  ({
    name,
    path: `/x/${name}`,
    is_dir: false,
    size: 40_000_000,
    modified: 0,
    ...extra,
  }) as FileEntry;

describe('opensInPreview', () => {
  it.each(['Baby Go.wav', 'song.mp3', 'clip.mp4', 'photo.jpg', 'doc.pdf', 'notes.txt', 'main.ts'])(
    '%s opens in the preview slide',
    (name) => expect(opensInPreview(f(name))).toBe(true),
  );
  it('big video and audio still open in the slide (no size cap)', () => {
    expect(opensInPreview(f('film.mkv', { size: 4_000_000_000 }))).toBe(true);
    expect(opensInPreview(f('set.flac', { size: 900_000_000 }))).toBe(true);
  });
  it('a file the slide cannot show goes to its default app', () => {
    expect(opensInPreview(f('setup.bin', { size: 1000 }))).toBe(false);
  });
  it('a folder is never previewed', () => {
    expect(opensInPreview(f('music', { is_dir: true }))).toBe(false);
  });
});
