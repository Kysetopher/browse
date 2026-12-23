import { describe, expect, it } from 'vitest';
import { passesFilter } from '@/lib/picker';

const file = (name: string) => ({ name, is_dir: false });
const filter = (patterns: string[], mime_types: string[] = []) => ({
  name: 'f',
  patterns,
  mime_types,
});

describe('passesFilter', () => {
  it('lets everything through without a filter', () => {
    expect(passesFilter(file('a.xyz'), null)).toBe(true);
  });

  it('always shows folders', () => {
    expect(passesFilter({ name: 'docs', is_dir: true }, filter(['*.png']))).toBe(true);
  });

  it('matches glob patterns case-insensitively', () => {
    expect(passesFilter(file('Photo.PNG'), filter(['*.png']))).toBe(true);
    expect(passesFilter(file('photo.jpg'), filter(['*.png']))).toBe(false);
    expect(passesFilter(file('a.tar.gz'), filter(['*.tar.*']))).toBe(true);
  });

  it('matches bracket classes, as Electron/Chromium and GTK send them', () => {
    const chromium = filter(['*.[jJ][pP][gG]', '*.[pP][nN][gG]', '*.[wW][eE][bB][pP]']);
    expect(passesFilter(file('world-music-discord-icon.png'), chromium)).toBe(true);
    expect(passesFilter(file('2026-12-06_21-35-41.PNG'), chromium)).toBe(true);
    expect(passesFilter(file('clip.mp4'), chromium)).toBe(false);
    expect(passesFilter(file('a1.txt'), filter(['a[0-9].txt']))).toBe(true);
    expect(passesFilter(file('ab.txt'), filter(['a[!0-9].txt']))).toBe(true);
    expect(passesFilter(file('a1.txt'), filter(['a[!0-9].txt']))).toBe(false);
    expect(passesFilter(file('a[.txt'), filter(['a[.txt']))).toBe(true);
  });

  it('matches mime families and exact types by extension', () => {
    expect(passesFilter(file('x.webp'), filter([], ['image/*']))).toBe(true);
    expect(passesFilter(file('x.pdf'), filter([], ['image/*']))).toBe(false);
    expect(passesFilter(file('x.pdf'), filter([], ['application/pdf']))).toBe(true);
    expect(passesFilter(file('x.jpeg'), filter([], ['image/jpeg']))).toBe(true);
    expect(passesFilter(file('x.flac'), filter([], ['audio/flac']))).toBe(true);
  });

  it('treats an empty filter as all files', () => {
    expect(passesFilter(file('anything'), filter([]))).toBe(true);
  });
});
