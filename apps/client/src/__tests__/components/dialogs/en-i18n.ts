/**
 * The real English strings for dialog tests that assert visible text.
 * setup.ts mocks react-i18next to return the key's last segment; a test file that wants the
 * actual copy overrides that mock with:
 *   vi.mock('react-i18next', async () => (await import('./en-i18n')).enI18nMock);
 */
import en from '@/locales/en.json';

type Tree = { [key: string]: string | Tree };

const lookup = (key: string): string | Tree | undefined =>
  key
    .split('.')
    .reduce<
      string | Tree | undefined
    >((node, part) => (node && typeof node === 'object' ? node[part] : undefined), en as Tree);

export const enT = (key: string, opts?: Record<string, unknown>): string => {
  let value: string | Tree | undefined;
  if (opts && typeof opts.count === 'number') {
    value = lookup(`${key}_${opts.count === 1 ? 'one' : 'other'}`);
  }
  if (typeof value !== 'string') value = lookup(key);
  const text = typeof value === 'string' ? value : key;
  if (!opts) return text;
  return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, name: string) =>
    name in opts ? String(opts[name]) : m,
  );
};

export const enI18nMock = {
  useTranslation: () => ({ t: enT, i18n: { language: 'en', changeLanguage: () => {} } }),
  Trans: ({ children }: { children?: unknown }) => children,
  initReactI18next: { type: '3rdParty', init: () => {} },
};
