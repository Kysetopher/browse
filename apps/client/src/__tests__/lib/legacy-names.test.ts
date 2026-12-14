import { beforeEach, describe, expect, it } from 'vitest';
import { fromLegacyPath, migrateLegacyStorage } from '@/lib/legacy-names';

describe('legacy-names', () => {
  beforeEach(() => localStorage.clear());

  it('copies xplorer keys to browse keys, rewriting xplorer:// paths', () => {
    localStorage.setItem(
      'xplorer:split-layout',
      JSON.stringify({ path: 'xplorer://home', other: 'xplorer://trash' }),
    );
    localStorage.setItem('xplorer-vim-mode', 'true');
    expect(migrateLegacyStorage()).toBe(2);
    expect(JSON.parse(localStorage.getItem('browse:split-layout')!)).toEqual({
      path: 'browse://home',
      other: 'browse://trash',
    });
    expect(localStorage.getItem('browse-vim-mode')).toBe('true');
    expect(localStorage.getItem('xplorer-vim-mode')).toBe('true'); // the old key stays
  });

  it('never overwrites a key that already has a browse value, and runs once in effect', () => {
    localStorage.setItem('xplorer:font-size', '14');
    localStorage.setItem('browse:font-size', '16');
    expect(migrateLegacyStorage()).toBe(0);
    expect(localStorage.getItem('browse:font-size')).toBe('16');
  });

  it('leaves unrelated keys alone', () => {
    localStorage.setItem('something-else', 'x');
    localStorage.setItem('xplorerish', 'y');
    expect(migrateLegacyStorage()).toBe(0);
    expect(localStorage.getItem('browseish')).toBeNull();
  });

  it('reads an old path as its browse path', () => {
    expect(fromLegacyPath('xplorer://settings/general')).toBe('browse://settings/general');
    expect(fromLegacyPath('/home/user/file.txt')).toBe('/home/user/file.txt');
  });
});
