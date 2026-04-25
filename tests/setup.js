/**
 * Global test setup file
 * This file is run before all tests to configure the testing environment
 */

import Vue from 'vue';

// Suppress Vue warnings in tests
Vue.config.silent = true;

// Suppress noisy console methods in test output
// Vue dev mode prints info messages (devtools, production tips) that clutter results
global.console = {
  ...console,
  info: vi.fn(),
  // Uncomment to suppress console.log in tests
  // log: vi.fn(),
  // Uncomment to suppress console.debug in tests
  // debug: vi.fn(),
  // Keep warnings and errors visible
  warn: console.warn, // eslint-disable-line no-console
  error: console.error, // eslint-disable-line no-console
};

// Mock localStorage with actual storage and vitest mock capabilities
const createStorageMock = () => {
  const storage = new Map();
  
  const getItem = vi.fn((key) => {
    return storage.has(key) ? String(storage.get(key)) : null;
  });
  
  const setItem = vi.fn((key, value) => {
    storage.set(key, String(value));
  });
  
  const removeItem = vi.fn((key) => {
    storage.delete(key);
  });
  
  const clear = vi.fn(() => {
    storage.clear();
  });
  
  const mockReset = () => {
    storage.clear();
    getItem.mockReset();
    setItem.mockReset();
    removeItem.mockReset();
    clear.mockReset();
  };
  
  return {
    getItem,
    setItem,
    removeItem,
    clear,
    mockReset,
  };
};

global.localStorage = createStorageMock();
global.sessionStorage = createStorageMock();

// Mock window.matchMedia (for responsive design tests, skipped in Node environment)
if (typeof window !== 'undefined') Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});
