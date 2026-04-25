import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import ThemeHelpers, {
  THEME_CONFIG_VERSION,
  isValidThemeName,
  isBuiltInTheme,
  getCustomThemeNames,
  getAllThemeNames,
  exportThemeToJson,
  exportAllThemesToJson,
  importThemeFromJson,
  getAllCustomThemes,
  getCustomTheme,
  saveCustomTheme,
  deleteCustomTheme,
  applyThemeVariables,
  validateThemeVariables,
} from '@/utils/ThemeHelpers';
import { localStorageKeys, builtInThemes } from '@/utils/defaults';

const mockThemeVariables = {
  primary: '#00CCB4',
  background: '#141b33',
  'background-darker': '#060913',
  'font-headings': "'PTMono', 'Courier New', monospace",
};

describe('ThemeHelpers - isValidThemeName', () => {
  it('returns true for valid theme names', () => {
    expect(isValidThemeName('my-theme')).toBe(true);
    expect(isValidThemeName('my_theme')).toBe(true);
    expect(isValidThemeName('myTheme123')).toBe(true);
    expect(isValidThemeName('custom-dark-theme')).toBe(true);
  });

  it('returns false for invalid theme names', () => {
    expect(isValidThemeName('')).toBe(false);
    expect(isValidThemeName(null)).toBe(false);
    expect(isValidThemeName(undefined)).toBe(false);
    expect(isValidThemeName('my theme')).toBe(false);
    expect(isValidThemeName('my@theme')).toBe(false);
    expect(isValidThemeName('my#theme')).toBe(false);
  });
});

describe('ThemeHelpers - isBuiltInTheme', () => {
  it('returns true for built-in themes', () => {
    builtInThemes.forEach((theme) => {
      expect(isBuiltInTheme(theme)).toBe(true);
    });
  });

  it('returns false for non-built-in themes', () => {
    expect(isBuiltInTheme('my-custom-theme')).toBe(false);
    expect(isBuiltInTheme('not-a-real-theme')).toBe(false);
  });
});

describe('ThemeHelpers - LocalStorage Operations', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('getCustomThemeNames returns empty array when no custom themes', () => {
    expect(getCustomThemeNames()).toEqual([]);
  });

  it('saveCustomTheme saves a custom theme successfully', () => {
    const result = saveCustomTheme('my-theme', mockThemeVariables);
    expect(result.success).toBe(true);
    
    const customThemes = getAllCustomThemes();
    expect(customThemes['my-theme']).toBeDefined();
    expect(customThemes['my-theme'].primary).toBe(mockThemeVariables.primary);
  });

  it('saveCustomTheme rejects built-in theme names', () => {
    const result = saveCustomTheme('default', mockThemeVariables);
    expect(result.success).toBe(false);
    expect(result.error).toContain('built-in');
  });

  it('saveCustomTheme rejects invalid theme names', () => {
    const result = saveCustomTheme('invalid@name', mockThemeVariables);
    expect(result.success).toBe(false);
    expect(result.error).toContain('Invalid');
  });

  it('getCustomTheme returns the correct theme', () => {
    saveCustomTheme('my-theme', mockThemeVariables);
    
    const theme = getCustomTheme('my-theme');
    expect(theme).toBeDefined();
    expect(theme.primary).toBe(mockThemeVariables.primary);
  });

  it('getCustomTheme returns null for non-existent theme', () => {
    const theme = getCustomTheme('non-existent');
    expect(theme).toBeNull();
  });

  it('getCustomThemeNames returns all custom theme names', () => {
    saveCustomTheme('theme-one', mockThemeVariables);
    saveCustomTheme('theme-two', mockThemeVariables);
    
    const names = getCustomThemeNames();
    expect(names).toContain('theme-one');
    expect(names).toContain('theme-two');
  });

  it('getAllThemeNames combines custom and built-in themes', () => {
    saveCustomTheme('my-custom-theme', mockThemeVariables);
    
    const allNames = getAllThemeNames();
    expect(allNames).toContain('my-custom-theme');
    expect(allNames).toContain('default');
  });

  it('deleteCustomTheme deletes a custom theme', () => {
    saveCustomTheme('to-delete', mockThemeVariables);
    
    const deleteResult = deleteCustomTheme('to-delete');
    expect(deleteResult.success).toBe(true);
    
    const theme = getCustomTheme('to-delete');
    expect(theme).toBeNull();
  });

  it('deleteCustomTheme rejects built-in themes', () => {
    const result = deleteCustomTheme('default');
    expect(result.success).toBe(false);
  });
});

describe('ThemeHelpers - Export Operations', () => {
  it('exportThemeToJson creates valid JSON with single theme', () => {
    const jsonString = exportThemeToJson('my-theme', mockThemeVariables, { includeMetadata: false });
    const parsed = JSON.parse(jsonString);
    
    expect(parsed.version).toBe(THEME_CONFIG_VERSION);
    expect(parsed.themeName).toBe('my-theme');
    expect(parsed.variables.primary).toBe(mockThemeVariables.primary);
  });

  it('exportThemeToJson includes metadata when requested', () => {
    const jsonString = exportThemeToJson('my-theme', mockThemeVariables, { includeMetadata: true });
    const parsed = JSON.parse(jsonString);
    
    expect(parsed.metadata).toBeDefined();
    expect(parsed.metadata.createdAt).toBeDefined();
    expect(parsed.metadata.exportedAt).toBeDefined();
  });

  it('exportAllThemesToJson creates valid JSON with multiple themes', () => {
    localStorage.setItem(localStorageKeys.CUSTOM_THEMES, JSON.stringify({
      'theme-one': mockThemeVariables,
      'theme-two': { ...mockThemeVariables, primary: '#ff0000' },
    }));
    
    const jsonString = exportAllThemesToJson();
    const parsed = JSON.parse(jsonString);
    
    expect(parsed.version).toBe(THEME_CONFIG_VERSION);
    expect(parsed.exportedAt).toBeDefined();
    expect(parsed.themes).toHaveLength(2);
    expect(parsed.themes[0].themeName).toBe('theme-one');
    expect(parsed.themes[1].themeName).toBe('theme-two');
  });
});

describe('ThemeHelpers - Import Operations', () => {
  it('importThemeFromJson parses single theme format correctly', () => {
    const singleThemeJson = JSON.stringify({
      version: THEME_CONFIG_VERSION,
      themeName: 'imported-theme',
      variables: mockThemeVariables,
    });
    
    const result = importThemeFromJson(singleThemeJson);
    
    expect(result.success).toBe(true);
    expect(result.type).toBe('single');
    expect(result.theme.themeName).toBe('imported-theme');
    expect(result.theme.variables.primary).toBe(mockThemeVariables.primary);
  });

  it('importThemeFromJson parses multiple themes format correctly', () => {
    const multiThemeJson = JSON.stringify({
      version: THEME_CONFIG_VERSION,
      exportedAt: '2024-01-01T00:00:00.000Z',
      themes: [
        {
          themeName: 'theme-one',
          variables: mockThemeVariables,
          metadata: { isBuiltIn: false },
        },
        {
          themeName: 'theme-two',
          variables: { ...mockThemeVariables, primary: '#ff0000' },
          metadata: { isBuiltIn: false },
        },
      ],
    });
    
    const result = importThemeFromJson(multiThemeJson);
    
    expect(result.success).toBe(true);
    expect(result.type).toBe('multiple');
    expect(result.themes).toHaveLength(2);
  });

  it('importThemeFromJson parses legacy format (plain object) correctly', () => {
    const legacyJson = JSON.stringify({
      'legacy-theme': mockThemeVariables,
    });
    
    const result = importThemeFromJson(legacyJson);
    
    expect(result.success).toBe(true);
    expect(result.type).toBe('multiple');
    expect(result.themes[0].themeName).toBe('legacy-theme');
  });

  it('importThemeFromJson returns error for invalid JSON', () => {
    const result = importThemeFromJson('not valid json');
    
    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });

  it('importThemeFromJson returns error for invalid format', () => {
    const result = importThemeFromJson(JSON.stringify({ invalid: 'format' }));
    
    expect(result.success).toBe(false);
  });
});

describe('ThemeHelpers - Validation', () => {
  it('validateThemeVariables returns valid for correct variables', () => {
    const result = validateThemeVariables(mockThemeVariables);
    
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('validateThemeVariables returns error for non-string values', () => {
    const result = validateThemeVariables({
      primary: 123,
    });
    
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it('validateThemeVariables returns error for null/undefined', () => {
    expect(validateThemeVariables(null).valid).toBe(false);
    expect(validateThemeVariables(undefined).valid).toBe(false);
  });
});

describe('ThemeHelpers - applyThemeVariables', () => {
  beforeEach(() => {
    const html = document.documentElement;
    html.style.removeProperty('--test-primary');
    html.style.removeProperty('--test-background');
  });

  it('applies CSS variables to document element', () => {
    const testVars = {
      'test-primary': '#ff0000',
      'test-background': '#000000',
    };
    
    applyThemeVariables(testVars);
    
    const html = document.documentElement;
    expect(html.style.getPropertyValue('--test-primary').trim()).toBe('#ff0000');
    expect(html.style.getPropertyValue('--test-background').trim()).toBe('#000000');
  });

  it('handles variables with leading dashes', () => {
    const testVars = {
      '--test-prefixed': '#00ff00',
    };
    
    applyThemeVariables(testVars);
    
    const html = document.documentElement;
    expect(html.style.getPropertyValue('--test-prefixed').trim()).toBe('#00ff00');
  });
});

describe('ThemeHelpers - Default Export', () => {
  it('exports all functions as default', () => {
    expect(ThemeHelpers.THEME_CONFIG_VERSION).toBe(THEME_CONFIG_VERSION);
    expect(typeof ThemeHelpers.isValidThemeName).toBe('function');
    expect(typeof ThemeHelpers.isBuiltInTheme).toBe('function');
    expect(typeof ThemeHelpers.saveCustomTheme).toBe('function');
    expect(typeof ThemeHelpers.exportThemeToJson).toBe('function');
    expect(typeof ThemeHelpers.importThemeFromJson).toBe('function');
  });
});
