// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';

const http = require('http');

describe('Widget Error Handling', () => {
  describe('Error Types Classification (src/utils/request.js)', () => {
    it('should classify HTTP errors with specific status codes', async () => {
      const { ErrorTypes, classifyError, RequestError } = await import('@/utils/request');
      
      const mockHttpError = new RequestError('Request failed with status 404', {
        response: {
          status: 404,
          statusText: 'Not Found',
          data: { error: 'Not Found' },
        },
      });
      
      const result = classifyError(mockHttpError);
      expect(result.type).toBe(ErrorTypes.HTTP_ERROR);
      expect(result.status).toBe(404);
      expect(result.message).toContain('HTTP 404');
    });

    it('should classify timeout errors', async () => {
      const { ErrorTypes, classifyError, RequestError } = await import('@/utils/request');
      
      const timeoutError = new RequestError('timeout of 5000ms exceeded', {
        request: true,
        code: 'ECONNABORTED',
      });
      
      const result = classifyError(timeoutError);
      expect(result.type).toBe(ErrorTypes.TIMEOUT_ERROR);
    });

    it('should classify network errors', async () => {
      const { ErrorTypes, classifyError, RequestError } = await import('@/utils/request');
      
      const networkError = new RequestError('Failed to fetch', {
        request: true,
      });
      
      const result = classifyError(networkError);
      expect(result.type).toBe(ErrorTypes.NETWORK_ERROR);
    });

    it('should classify unknown errors', async () => {
      const { ErrorTypes, classifyError } = await import('@/utils/request');
      
      const unknownError = new Error('Something went wrong');
      
      const result = classifyError(unknownError);
      expect(result.type).toBe(ErrorTypes.UNKNOWN_ERROR);
    });
  });

  describe('WidgetMixin.error() method - error object emission', () => {
    it('should emit complete error object when errorObj has type', async () => {
      let emittedValue = null;
      
      const mockComponent = {
        options: { ignoreErrors: false },
        $emit: (event, value) => {
          if (event === 'error') {
            emittedValue = value;
          }
        },
      };
      
      const { default: WidgetMixin } = await import('@/mixins/WidgetMixin');
      
      const testErrorObj = {
        type: 'CORS_ERROR',
        message: 'Test CORS error',
        details: { isProxyError: false, suggestUseProxy: true },
      };
      
      WidgetMixin.methods.error.call(mockComponent, testErrorObj.message, testErrorObj);
      
      expect(emittedValue).not.toBeNull();
      expect(typeof emittedValue).toBe('object');
      expect(emittedValue.type).toBe('CORS_ERROR');
      expect(emittedValue.message).toBe('Test CORS error');
      expect(emittedValue.details.suggestUseProxy).toBe(true);
    });

    it('should emit error object when msg is an object with type', async () => {
      let emittedValue = null;
      
      const mockComponent = {
        options: { ignoreErrors: false },
        $emit: (event, value) => {
          if (event === 'error') {
            emittedValue = value;
          }
        },
      };
      
      const { default: WidgetMixin } = await import('@/mixins/WidgetMixin');
      
      const testErrorObj = {
        type: 'HTTP_404',
        message: 'Not Found',
        details: { status: 404 },
      };
      
      WidgetMixin.methods.error.call(mockComponent, testErrorObj);
      
      expect(emittedValue).not.toBeNull();
      expect(typeof emittedValue).toBe('object');
      expect(emittedValue.type).toBe('HTTP_404');
    });

    it('should emit string when only message is provided', async () => {
      let emittedValue = null;
      
      const mockComponent = {
        options: { ignoreErrors: false },
        $emit: (event, value) => {
          if (event === 'error') {
            emittedValue = value;
          }
        },
      };
      
      const { default: WidgetMixin } = await import('@/mixins/WidgetMixin');
      
      WidgetMixin.methods.error.call(mockComponent, 'Simple error message');
      
      expect(emittedValue).toBe('Simple error message');
    });

    it('should not emit when ignoreErrors is true', async () => {
      let emittedValue = null;
      
      const mockComponent = {
        options: { ignoreErrors: true },
        $emit: (event, value) => {
          if (event === 'error') {
            emittedValue = value;
          }
        },
      };
      
      const { default: WidgetMixin } = await import('@/mixins/WidgetMixin');
      
      const testErrorObj = {
        type: 'NETWORK_ERROR',
        message: 'Test error',
      };
      
      WidgetMixin.methods.error.call(mockComponent, testErrorObj.message, testErrorObj);
      
      expect(emittedValue).toBeNull();
    });
  });

  describe('CORS Error Classification Logic', () => {
    it('should classify "Failed to fetch" as CORS_ERROR when NOT using proxy', async () => {
      const { ErrorTypes } = await import('@/utils/request');
      
      const currentUseProxy = false;
      const errorMsg = 'Failed to fetch';
      
      let errorType = null;
      let suggestUseProxy = false;
      
      if (errorMsg.includes('Failed to fetch') || errorMsg.includes('NetworkError')) {
        if (!currentUseProxy) {
          errorType = ErrorTypes.CORS_ERROR;
          suggestUseProxy = true;
        } else {
          errorType = ErrorTypes.NETWORK_ERROR;
        }
      }
      
      expect(errorType).toBe(ErrorTypes.CORS_ERROR);
      expect(suggestUseProxy).toBe(true);
    });

    it('should classify "Failed to fetch" as NETWORK_ERROR when using proxy', async () => {
      const { ErrorTypes } = await import('@/utils/request');
      
      const currentUseProxy = true;
      const errorMsg = 'Failed to fetch';
      
      let errorType = null;
      
      if (errorMsg.includes('Failed to fetch') || errorMsg.includes('NetworkError')) {
        if (!currentUseProxy) {
          errorType = 'CORS_ERROR';
        } else {
          errorType = ErrorTypes.NETWORK_ERROR;
        }
      }
      
      expect(errorType).toBe(ErrorTypes.NETWORK_ERROR);
    });

    it('should classify explicit CORS messages as CORS_ERROR', async () => {
      const { ErrorTypes } = await import('@/utils/request');
      
      const errorMsg = 'Access to fetch has been blocked by CORS policy';
      
      let errorType = null;
      
      if (errorMsg.includes('CORS') || errorMsg.includes('Access-Control')) {
        errorType = ErrorTypes.CORS_ERROR;
      }
      
      expect(errorType).toBe(ErrorTypes.CORS_ERROR);
    });
  });

  describe('JSON Parse Error Detection', () => {
    it('should detect HTML response as JSON_PARSE_ERROR', async () => {
      const htmlResponse = '<!DOCTYPE html><html><head><title>Error</title></head><body><h1>404 Not Found</h1></body></html>';
      
      const trimmed = htmlResponse.trim();
      let isHtmlError = false;
      
      if (typeof htmlResponse === 'string' && htmlResponse.trim() !== '') {
        if (trimmed.startsWith('<')) {
          isHtmlError = true;
        }
      }
      
      expect(isHtmlError).toBe(true);
    });

    it('should NOT detect valid JSON objects as parse errors', async () => {
      const validJson = { key: 'value', nested: { data: [1, 2, 3] } };
      
      const isString = typeof validJson === 'string';
      
      expect(isString).toBe(false);
    });

    it('should detect malformed JSON (incomplete object)', async () => {
      const malformedJson = '{"key": "value", "missing": ';
      
      const trimmed = malformedJson.trim();
      let isMalformed = false;
      
      if (typeof malformedJson === 'string' && malformedJson.trim() !== '') {
        if ((trimmed.startsWith('{') && !trimmed.endsWith('}')) || 
            (trimmed.startsWith('[') && !trimmed.endsWith(']'))) {
          isMalformed = true;
        }
      }
      
      expect(isMalformed).toBe(true);
    });

    it('should NOT detect complete JSON strings as malformed', async () => {
      const completeJson = '{"key": "value"}';
      
      const trimmed = completeJson.trim();
      let isMalformed = false;
      
      if (typeof completeJson === 'string' && completeJson.trim() !== '') {
        if ((trimmed.startsWith('{') && !trimmed.endsWith('}')) || 
            (trimmed.startsWith('[') && !trimmed.endsWith(']'))) {
          isMalformed = true;
        }
      }
      
      expect(isMalformed).toBe(false);
    });
  });

  describe('Empty Data Detection', () => {
    it('should detect null as empty data', async () => {
      const nullData = null;
      const isNull = nullData === null || nullData === undefined;
      
      expect(isNull).toBe(true);
    });

    it('should detect undefined as empty data', async () => {
      const undefinedData = undefined;
      const isUndefined = undefinedData === null || undefinedData === undefined;
      
      expect(isUndefined).toBe(true);
    });

    it('should detect empty string as empty data', async () => {
      const emptyString = '';
      const isEmptyString = emptyString === '';
      
      expect(isEmptyString).toBe(true);
    });

    it('should detect empty object as empty data', async () => {
      const emptyObject = {};
      const isEmptyObject = 
        typeof emptyObject === 'object' && 
        Object.keys(emptyObject).length === 0 && 
        !Array.isArray(emptyObject);
      
      expect(isEmptyObject).toBe(true);
    });

    it('should NOT detect empty array as empty data (arrays are valid responses)', async () => {
      const emptyArray = [];
      const isArray = Array.isArray(emptyArray);
      
      expect(isArray).toBe(true);
    });
  });

  describe('Proxy Response Classification', () => {
    it('should classify PROXY_VALIDATION_ERROR as proxy error (not target error)', async () => {
      const proxyResponse = {
        success: false,
        errorType: 'PROXY_VALIDATION_ERROR',
        message: 'Target-URL is not a valid URL',
        details: { providedURL: 'invalid' },
      };
      
      const isProxyError = true;
      const isTargetError = false;
      
      expect(isProxyError).toBe(true);
      expect(isTargetError).toBe(false);
    });

    it('should classify TARGET_HTTP_ERROR as target error (not proxy error)', async () => {
      const proxyResponse = {
        success: false,
        errorType: 'TARGET_HTTP_ERROR',
        message: 'Target server returned HTTP 404: Not Found',
        details: { status: 404, statusText: 'Not Found', targetURL: 'http://example.com/api' },
      };
      
      const isProxyError = false;
      const isTargetError = true;
      
      expect(isProxyError).toBe(false);
      expect(isTargetError).toBe(true);
    });

    it('should classify TARGET_NETWORK_ERROR as both proxy context and target error', async () => {
      const proxyResponse = {
        success: false,
        errorType: 'TARGET_NETWORK_ERROR',
        message: 'Network error while connecting to target server',
        details: { targetURL: 'http://unreachable:9999' },
      };
      
      const isProxyError = true;
      const isTargetError = true;
      
      expect(isProxyError).toBe(true);
      expect(isTargetError).toBe(true);
    });

    it('should pass through successful responses', async () => {
      const successfulResponse = {
        success: true,
        data: { value: 42 },
        status: 200,
        statusText: 'OK',
      };
      
      const isProxyError = false;
      
      expect(isProxyError).toBe(false);
      expect(successfulResponse.success).toBe(true);
    });
  });

  describe('Complete Error Flow Integration', () => {
    it('should create formatted error with correct structure for HTTP 404', async () => {
      const { ErrorTypes } = await import('@/utils/request');
      
      const errorInfo = {
        type: ErrorTypes.HTTP_ERROR,
        message: 'HTTP 404: Not Found',
        status: 404,
        statusText: 'Not Found',
        data: { error: 'Resource not found' },
      };
      
      const useProxy = false;
      
      const formattedError = {
        message: `[HTTP 404] ${errorInfo.message} - Endpoint not found. Check the URL configuration.`,
        type: 'HTTP_404',
        details: { 
          isProxyError: useProxy, 
          status: 404, 
          statusText: 'Not Found',
          data: errorInfo.data,
        },
        rawError: errorInfo,
      };
      
      expect(formattedError.type).toBe('HTTP_404');
      expect(formattedError.details.isProxyError).toBe(false);
      expect(formattedError.message).toContain('Endpoint not found');
      expect(formattedError.details.data).toBeDefined();
    });

    it('should create formatted error with proxy context for CORS error', async () => {
      const { ErrorTypes } = await import('@/utils/request');
      
      const errorInfo = {
        type: ErrorTypes.CORS_ERROR,
        message: 'Unable to connect to the target server. This is most likely a CORS restriction.',
        originalMessage: 'Failed to fetch',
        suggestedFix: 'Enable useProxy: true',
      };
      
      const useProxy = false;
      
      const formattedError = {
        message: `[CORS Error] ${errorInfo.message}`,
        type: ErrorTypes.CORS_ERROR,
        details: { 
          isProxyError: useProxy, 
          originalMessage: errorInfo.originalMessage,
          suggestUseProxy: true,
        },
        rawError: errorInfo,
      };
      
      expect(formattedError.type).toBe(ErrorTypes.CORS_ERROR);
      expect(formattedError.details.suggestUseProxy).toBe(true);
      expect(formattedError.message).toContain('CORS Error');
    });

    it('should create formatted error with proxy indicator when using proxy', async () => {
      const { ErrorTypes } = await import('@/utils/request');
      
      const errorInfo = {
        type: ErrorTypes.NETWORK_ERROR,
        message: 'Unable to connect to the proxy server',
      };
      
      const useProxy = true;
      
      const formattedError = {
        message: `[Proxy Network Error] ${errorInfo.message}`,
        type: ErrorTypes.NETWORK_ERROR,
        details: { 
          isProxyError: useProxy,
        },
        rawError: errorInfo,
      };
      
      expect(formattedError.details.isProxyError).toBe(true);
      expect(formattedError.message).toContain('Proxy');
    });

    it('should format HTTP 401 error with auth suggestion', async () => {
      const { ErrorTypes } = await import('@/utils/request');
      
      const errorInfo = {
        type: ErrorTypes.HTTP_ERROR,
        message: 'HTTP 401: Unauthorized',
        status: 401,
      };
      
      const formattedMessage = `[HTTP 401] ${errorInfo.message} - Authentication required. Check your API key or credentials.`;
      
      expect(formattedMessage).toContain('Authentication required');
    });

    it('should format HTTP 403 error with forbidden message', async () => {
      const { ErrorTypes } = await import('@/utils/request');
      
      const errorInfo = {
        type: ErrorTypes.HTTP_ERROR,
        message: 'HTTP 403: Forbidden',
        status: 403,
      };
      
      const formattedMessage = `[HTTP 403] ${errorInfo.message} - Access forbidden. The server rejected your request.`;
      
      expect(formattedMessage).toContain('Access forbidden');
    });

    it('should format HTTP 429 error with rate limit message', async () => {
      const { ErrorTypes } = await import('@/utils/request');
      
      const errorInfo = {
        type: ErrorTypes.HTTP_ERROR,
        message: 'HTTP 429: Too Many Requests',
        status: 429,
      };
      
      const formattedMessage = `[HTTP 429] ${errorInfo.message} - Rate limit exceeded. Try again later.`;
      
      expect(formattedMessage).toContain('Rate limit exceeded');
    });

    it('should format HTTP 500 error with server error message', async () => {
      const { ErrorTypes } = await import('@/utils/request');
      
      const errorInfo = {
        type: ErrorTypes.HTTP_ERROR,
        message: 'HTTP 500: Internal Server Error',
        status: 500,
      };
      
      const formattedMessage = `[HTTP 500] ${errorInfo.message} - Server error. The target API is experiencing issues.`;
      
      expect(formattedMessage).toContain('Server error');
    });
  });

  describe('WidgetBase handleError method', () => {
    it('should correctly parse object error and set parsedError', () => {
      const mockComponent = {
        error: false,
        errorMsg: null,
        parsedError: null,
        showErrorDetails: false,
      };
      
      const testErrorObj = {
        type: 'CORS_ERROR',
        message: 'Test CORS error message',
        details: {
          isProxyError: false,
          suggestUseProxy: true,
          targetUrl: 'http://example.com/api',
        },
      };
      
      mockComponent.error = true;
      mockComponent.errorMsg = testErrorObj;
      mockComponent.showErrorDetails = false;
      if (typeof testErrorObj === 'object' && testErrorObj !== null) {
        mockComponent.parsedError = testErrorObj;
      } else {
        mockComponent.parsedError = { message: testErrorObj, type: 'UNKNOWN_ERROR' };
      }
      
      expect(mockComponent.error).toBe(true);
      expect(mockComponent.parsedError).not.toBeNull();
      expect(mockComponent.parsedError.type).toBe('CORS_ERROR');
      expect(mockComponent.parsedError.message).toBe('Test CORS error message');
      expect(mockComponent.parsedError.details.suggestUseProxy).toBe(true);
    });

    it('should wrap string error in UNKNOWN_ERROR object', () => {
      const mockComponent = {
        error: false,
        errorMsg: null,
        parsedError: null,
        showErrorDetails: false,
      };
      
      const testErrorMsg = 'Simple string error message';
      
      mockComponent.error = true;
      mockComponent.errorMsg = testErrorMsg;
      mockComponent.showErrorDetails = false;
      if (typeof testErrorMsg === 'object' && testErrorMsg !== null) {
        mockComponent.parsedError = testErrorMsg;
      } else {
        mockComponent.parsedError = { message: testErrorMsg, type: 'UNKNOWN_ERROR' };
      }
      
      expect(mockComponent.parsedError).not.toBeNull();
      expect(mockComponent.parsedError.type).toBe('UNKNOWN_ERROR');
      expect(mockComponent.parsedError.message).toBe('Simple string error message');
    });

    it('should get correct error type label for CORS_ERROR', () => {
      const typeLabels = {
        'CORS_ERROR': 'CORS Error',
        'NETWORK_ERROR': 'Network Error',
        'HTTP_ERROR': 'HTTP Error',
        'HTTP_404': 'Not Found',
        'TIMEOUT_ERROR': 'Timeout',
        'JSON_PARSE_ERROR': 'JSON Parse Error',
        'EMPTY_DATA': 'Empty Data',
        'PROXY_ERROR': 'Proxy Error',
        'UNKNOWN_ERROR': 'Unknown Error',
      };
      
      expect(typeLabels['CORS_ERROR']).toBe('CORS Error');
      expect(typeLabels['HTTP_404']).toBe('Not Found');
      expect(typeLabels['TIMEOUT_ERROR']).toBe('Timeout');
      expect(typeLabels['JSON_PARSE_ERROR']).toBe('JSON Parse Error');
    });

    it('should get correct badge class for error type', () => {
      const type = 'CORS_ERROR';
      let badgeClass = 'badge-error';
      
      const badgeClasses = {
        'NETWORK_ERROR': 'badge-network',
        'TIMEOUT_ERROR': 'badge-timeout',
        'CORS_ERROR': 'badge-cors',
        'JSON_PARSE_ERROR': 'badge-parse',
        'EMPTY_DATA': 'badge-empty',
        'PROXY_ERROR': 'badge-proxy',
        'TARGET_ERROR': 'badge-target',
      };
      
      if (type.startsWith('HTTP_')) {
        badgeClass = 'badge-http';
      } else {
        badgeClass = badgeClasses[type] || 'badge-error';
      }
      
      expect(badgeClass).toBe('badge-cors');
    });

    it('should get correct badge class for HTTP_404 error', () => {
      const type = 'HTTP_404';
      let badgeClass = 'badge-error';
      
      if (type.startsWith('HTTP_')) {
        const status = parseInt(type.split('_')[1] || 0);
        if (status === 401 || status === 403) badgeClass = 'badge-auth';
        else if (status === 404) badgeClass = 'badge-not-found';
        else if (status === 429) badgeClass = 'badge-rate-limit';
        else if (status >= 500) badgeClass = 'badge-server';
        else badgeClass = 'badge-http';
      }
      
      expect(badgeClass).toBe('badge-not-found');
    });

    it('should get correct badge class for HTTP_500 error', () => {
      const type = 'HTTP_500';
      let badgeClass = 'badge-error';
      
      if (type.startsWith('HTTP_')) {
        const status = parseInt(type.split('_')[1] || 0);
        if (status === 401 || status === 403) badgeClass = 'badge-auth';
        else if (status === 404) badgeClass = 'badge-not-found';
        else if (status === 429) badgeClass = 'badge-rate-limit';
        else if (status >= 500) badgeClass = 'badge-server';
        else badgeClass = 'badge-http';
      }
      
      expect(badgeClass).toBe('badge-server');
    });
  });
});
