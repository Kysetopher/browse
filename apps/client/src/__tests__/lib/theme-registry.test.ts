import { describe, it, expect, vi } from 'vitest';
import { getAllThemes, useAllThemes } from '@/lib/theme-registry';
import { renderHook } from '@testing-library/react';

// Mock the utils module that provides built-in themes and custom theme loading
vi.mock('@/lib/utils', () => ({
  themes: {
    glass: {
      name: 'Xplorer Glass',
      primary: '#6366f1',
      bg: 'transparent',
      surface: 'rgba(255,255,255,0.06)',
      text: 'rgba(255,255,255,0.92)',
    },
    light: {
      name: 'Light',
      primary: '#3b82f6',
      bg: '#ffffff',
      surface: '#f8fafc',
      text: '#1e293b',
    },
  },
  loadCustomThemes: () => ({}),
}));

describe('theme-registry', () => {
  describe('getAllThemes', () => {
    it('includes built-in themes', () => {
      const themes = getAllThemes();
      expect(themes.glass).toBeDefined();
      expect(themes.glass.name).toBe('Xplorer Glass');
      expect(themes.light).toBeDefined();
      expect(themes.light.name).toBe('Light');
    });
  });

  describe('useAllThemes', () => {
    it('returns the current themes', () => {
      const { result } = renderHook(() => useAllThemes());
      expect(result.current.glass).toBeDefined();
      expect(result.current.light).toBeDefined();
    });
  });
});
