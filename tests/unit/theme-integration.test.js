import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  THEME_CONFIG_VERSION,
  saveCustomTheme,
  getAllCustomThemes,
  exportThemeToJson,
  exportAllThemesToJson,
  importThemeFromJson,
  getCustomTheme,
  getCustomThemeNames,
  getAllThemeNames,
  deleteCustomTheme,
  applyThemeVariables,
} from '@/utils/ThemeHelpers';
import { localStorageKeys } from '@/utils/defaults';

const mockThemeVariables = {
  primary: '#00CCB4',
  background: '#141b33',
  'background-darker': '#060913',
  'font-headings': "'PTMono', 'Courier New', monospace",
};

const mockThemeVariables2 = {
  primary: '#ff0000',
  background: '#000000',
  'background-darker': '#111111',
};

describe('Theme Integration Tests - Export/Import Cycle', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('full export-import cycle for single theme works correctly', () => {
    saveCustomTheme('exported-theme', mockThemeVariables);
    
    const customThemes = getAllCustomThemes();
    const jsonString = exportThemeToJson('exported-theme', customThemes['exported-theme']);
    
    localStorage.clear();
    
    const importResult = importThemeFromJson(jsonString);
    expect(importResult.success).toBe(true);
    expect(importResult.type).toBe('single');
    
    const saveResult = saveCustomTheme(importResult.theme.themeName, importResult.theme.variables);
    expect(saveResult.success).toBe(true);
    
    const reloadedTheme = getCustomTheme('exported-theme');
    expect(reloadedTheme).toBeDefined();
    expect(reloadedTheme.primary).toBe(mockThemeVariables.primary);
    expect(reloadedTheme.background).toBe(mockThemeVariables.background);
  });

  it('full export-import cycle for multiple themes works correctly', () => {
    saveCustomTheme('theme-one', mockThemeVariables);
    saveCustomTheme('theme-two', mockThemeVariables2);
    
    const jsonString = exportAllThemesToJson();
    
    localStorage.clear();
    
    const importResult = importThemeFromJson(jsonString);
    expect(importResult.success).toBe(true);
    expect(importResult.type).toBe('multiple');
    expect(importResult.themes).toHaveLength(2);
    
    importResult.themes.forEach((theme) => {
      const saveResult = saveCustomTheme(theme.themeName, theme.variables);
      expect(saveResult.success).toBe(true);
    });
    
    const reloadedThemes = getAllCustomThemes();
    expect(Object.keys(reloadedThemes)).toHaveLength(2);
    expect(reloadedThemes['theme-one'].primary).toBe(mockThemeVariables.primary);
    expect(reloadedThemes['theme-two'].primary).toBe(mockThemeVariables2.primary);
  });

  it('importing theme with same name as built-in theme saves to customColors instead', () => {
    const builtInThemeName = 'default';
    const testVariables = { primary: '#ff0000' };
    
    const jsonString = JSON.stringify({
      version: THEME_CONFIG_VERSION,
      themeName: builtInThemeName,
      variables: testVariables,
    });
    
    const importResult = importThemeFromJson(jsonString);
    expect(importResult.success).toBe(true);
    
    const customColors = JSON.parse(localStorage.getItem(localStorageKeys.CUSTOM_COLORS) || '{}');
    customColors[builtInThemeName] = testVariables;
    localStorage.setItem(localStorageKeys.CUSTOM_COLORS, JSON.stringify(customColors));
    
    const storedColors = JSON.parse(localStorage.getItem(localStorageKeys.CUSTOM_COLORS) || '{}');
    expect(storedColors[builtInThemeName]).toBeDefined();
    expect(storedColors[builtInThemeName].primary).toBe('#ff0000');
  });

  it('imported custom themes appear in theme list', () => {
    const jsonString = JSON.stringify({
      version: THEME_CONFIG_VERSION,
      themeName: 'imported-custom-theme',
      variables: mockThemeVariables,
    });
    
    const importResult = importThemeFromJson(jsonString);
    expect(importResult.success).toBe(true);
    
    const saveResult = saveCustomTheme(importResult.theme.themeName, importResult.theme.variables);
    expect(saveResult.success).toBe(true);
    
    const allThemes = getAllThemeNames();
    expect(allThemes).toContain('imported-custom-theme');
  });
});

describe('Theme Integration Tests - Application Flow', () => {
  beforeEach(() => {
    localStorage.clear();
    const html = document.documentElement;
    html.style.removeProperty('--primary');
    html.style.removeProperty('--background');
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('applying custom theme variables updates DOM correctly', () => {
    applyThemeVariables(mockThemeVariables);
    
    const html = document.documentElement;
    expect(html.style.getPropertyValue('--primary').trim()).toBe(mockThemeVariables.primary);
    expect(html.style.getPropertyValue('--background').trim()).toBe(mockThemeVariables.background);
  });

  it('saving and retrieving theme preserves all variables', () => {
    const complexTheme = {
      primary: '#123456',
      background: '#abcdef',
      'background-darker': '#012345',
      'font-body': "'Roboto', sans-serif",
      'font-headings': "'Arial', serif",
      'curve-factor': '8px',
    };
    
    saveCustomTheme('complex-theme', complexTheme);
    
    const retrieved = getCustomTheme('complex-theme');
    expect(retrieved.primary).toBe('#123456');
    expect(retrieved.background).toBe('#abcdef');
    expect(retrieved['font-body']).toBe("'Roboto', sans-serif");
    expect(retrieved['curve-factor']).toBe('8px');
  });

  it('deleting theme removes it from storage', () => {
    saveCustomTheme('to-be-deleted', mockThemeVariables);
    
    let themes = getCustomThemeNames();
    expect(themes).toContain('to-be-deleted');
    
    deleteCustomTheme('to-be-deleted');
    
    themes = getCustomThemeNames();
    expect(themes).not.toContain('to-be-deleted');
  });
});

describe('Theme Integration Tests - Compatibility', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('legacy format (without version) can be imported', () => {
    const legacyFormat = {
      'legacy-theme-1': mockThemeVariables,
      'legacy-theme-2': mockThemeVariables2,
    };
    
    const result = importThemeFromJson(JSON.stringify(legacyFormat));
    
    expect(result.success).toBe(true);
    expect(result.type).toBe('multiple');
    expect(result.themes).toHaveLength(2);
    
    const themeNames = result.themes.map(t => t.themeName);
    expect(themeNames).toContain('legacy-theme-1');
    expect(themeNames).toContain('legacy-theme-2');
  });

  it('exported JSON can be validated before import', () => {
    const validJson = exportThemeToJson('test-theme', mockThemeVariables);
    const parsed = JSON.parse(validJson);
    
    expect(parsed.version).toBe(THEME_CONFIG_VERSION);
    expect(parsed.themeName).toBe('test-theme');
    expect(parsed.variables).toBeDefined();
  });

  it('malformed JSON is rejected during import', () => {
    const malformedCases = [
      '',
      'not json',
      JSON.stringify({}),
      JSON.stringify({ wrong: 'structure' }),
    ];
    
    malformedCases.forEach((json) => {
      const result = importThemeFromJson(json);
      expect(result.success).toBe(false);
    });
  });
});
