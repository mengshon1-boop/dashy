import { localStorageKeys, builtInThemes } from './defaults';

export const THEME_CONFIG_VERSION = '1.0';

export function isValidThemeName(name) {
  if (!name || typeof name !== 'string') return false;
  return /^[a-zA-Z0-9_-]+$/.test(name);
}

export function isBuiltInTheme(themeName) {
  return builtInThemes.includes(themeName);
}

export function getCustomThemeNames() {
  try {
    const stored = localStorage.getItem(localStorageKeys.CUSTOM_THEMES);
    const customThemes = JSON.parse(stored || '{}');
    return Object.keys(customThemes);
  } catch (e) {
    return [];
  }
}

export function getAllThemeNames() {
  const customThemes = getCustomThemeNames();
  return [...customThemes, ...builtInThemes];
}

export function exportThemeToJson(themeName, variables, options = {}) {
  const { includeMetadata = true, prettyPrint = true } = options;
  
  const themeData = {
    version: THEME_CONFIG_VERSION,
    themeName,
    variables,
  };

  if (includeMetadata) {
    themeData.metadata = {
      createdAt: new Date().toISOString(),
      exportedAt: new Date().toISOString(),
      isBuiltIn: isBuiltInTheme(themeName),
    };
  }

  return prettyPrint 
    ? JSON.stringify(themeData, null, 2) 
    : JSON.stringify(themeData);
}

export function exportAllThemesToJson(options = {}) {
  const { prettyPrint = true } = options;
  const customThemes = getAllCustomThemes();
  
  const exportData = {
    version: THEME_CONFIG_VERSION,
    exportedAt: new Date().toISOString(),
    themes: Object.entries(customThemes).map(([name, variables]) => ({
      themeName: name,
      variables,
      metadata: {
        isBuiltIn: false,
      },
    })),
  };

  return prettyPrint 
    ? JSON.stringify(exportData, null, 2) 
    : JSON.stringify(exportData);
}

export function importThemeFromJson(jsonString) {
  try {
    const data = JSON.parse(jsonString);
    
    if (data.version === THEME_CONFIG_VERSION && data.themes && Array.isArray(data.themes)) {
      return {
        success: true,
        type: 'multiple',
        themes: data.themes.map(theme => ({
          themeName: theme.themeName,
          variables: theme.variables,
          metadata: theme.metadata || {},
        })),
      };
    }
    
    if (data.themeName && data.variables) {
      return {
        success: true,
        type: 'single',
        theme: {
          themeName: data.themeName,
          variables: data.variables,
          metadata: data.metadata || {},
        },
      };
    }
    
    const themeNames = Object.keys(data);
    if (themeNames.length > 0 && typeof data[themeNames[0]] === 'object') {
      return {
        success: true,
        type: 'multiple',
        themes: themeNames.map(name => ({
          themeName: name,
          variables: data[name],
          metadata: {},
        })),
      };
    }
    
    return {
      success: false,
      error: 'Invalid theme JSON format',
    };
  } catch (e) {
    return {
      success: false,
      error: `Failed to parse JSON: ${e.message}`,
    };
  }
}

export function getAllCustomThemes() {
  try {
    const stored = localStorage.getItem(localStorageKeys.CUSTOM_THEMES);
    return JSON.parse(stored || '{}');
  } catch (e) {
    return {};
  }
}

export function getCustomTheme(themeName) {
  const customThemes = getAllCustomThemes();
  return customThemes[themeName] || null;
}

export function saveCustomTheme(themeName, variables) {
  if (!isValidThemeName(themeName)) {
    return { success: false, error: 'Invalid theme name' };
  }
  
  if (isBuiltInTheme(themeName)) {
    return { success: false, error: 'Cannot overwrite built-in theme' };
  }
  
  try {
    const customThemes = getAllCustomThemes();
    customThemes[themeName] = {
      ...variables,
      _meta: {
        createdAt: customThemes[themeName]?._meta?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    };
    localStorage.setItem(localStorageKeys.CUSTOM_THEMES, JSON.stringify(customThemes));
    return { success: true };
  } catch (e) {
    return { success: false, error: `Failed to save theme: ${e.message}` };
  }
}

export function deleteCustomTheme(themeName) {
  if (isBuiltInTheme(themeName)) {
    return { success: false, error: 'Cannot delete built-in theme' };
  }
  
  try {
    const customThemes = getAllCustomThemes();
    delete customThemes[themeName];
    localStorage.setItem(localStorageKeys.CUSTOM_THEMES, JSON.stringify(customThemes));
    return { success: true };
  } catch (e) {
    return { success: false, error: `Failed to delete theme: ${e.message}` };
  }
}

export function applyThemeVariables(variables) {
  if (!variables || typeof variables !== 'object') return;
  
  Object.entries(variables).forEach(([key, value]) => {
    if (key && !key.startsWith('_')) {
      const cssVarName = key.startsWith('--') ? key : `--${key}`;
      document.documentElement.style.setProperty(cssVarName, value);
    }
  });
}

export function downloadThemeFile(jsonContent, filename = 'theme-config.json') {
  const blob = new Blob([jsonContent], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function validateThemeVariables(variables) {
  const errors = [];
  const warnings = [];
  
  if (!variables || typeof variables !== 'object') {
    errors.push('Variables must be an object');
    return { valid: false, errors, warnings };
  }
  
  Object.entries(variables).forEach(([key, value]) => {
    if (key.startsWith('_')) return;
    
    if (typeof value !== 'string') {
      errors.push(`Variable '${key}' must be a string`);
      return;
    }
    
    if (value.length > 500) {
      warnings.push(`Variable '${key}' value is unusually long (${value.length} chars)`);
    }
  });
  
  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

export default {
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
  downloadThemeFile,
  validateThemeVariables,
};
