import js from '@eslint/js';
import tsparser from '@typescript-eslint/parser';

const WORKER_GLOBALS = {
  // WebCrypto / Web APIs disponibles en Cloudflare Workers
  crypto: 'readonly',
  subtle: 'readonly',
  CryptoKey: 'readonly',
  atob: 'readonly',
  btoa: 'readonly',
  TextEncoder: 'readonly',
  TextDecoder: 'readonly',
  URL: 'readonly',
  URLSearchParams: 'readonly',
  WebSocket: 'readonly',
  WebSocketPair: 'readonly',
  Request: 'readonly',
  Response: 'readonly',
  MessageEvent: 'readonly',
  fetch: 'readonly',
  // Enlaces de Cloudflare (tipos, declarados en wrangler.toml)
  D1Database: 'readonly',
  R2Bucket: 'readonly',
  KVNamespace: 'readonly',
  DurableObjectNamespace: 'readonly',
  DurableObjectState: 'readonly',
};

export default [
  js.configs.recommended,
  { ignores: ['scripts/**'] },
  {
    files: ['**/*.ts'],
    languageOptions: {
      parser: tsparser,
      ecmaVersion: 2020,
      sourceType: 'module',
      globals: WORKER_GLOBALS,
    },
    rules: {
      'no-unused-vars': 'warn',
    },
  },
];