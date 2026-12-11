import { themes as builtinThemes, type ThemeDef } from './utils';

// browse has no palette of its own: the built-in theme list only (the desktop theme drives the colours).
export const getAllThemes = (): Record<string, ThemeDef> => ({ ...builtinThemes });

const snapshot = getAllThemes();

export const useAllThemes = (): Record<string, ThemeDef> => snapshot;
