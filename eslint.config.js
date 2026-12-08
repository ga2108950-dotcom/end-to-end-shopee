// Flat ESLint config (ESLint v9+) migrated from previous .eslintrc.cjs
/* eslint-env node */
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import importPlugin from 'eslint-plugin-import';
import * as path from 'path';

export default [
  // Base recommended sets
  js.configs.recommended,
  ...tseslint.configs.recommended,

  // Global ignore patterns (flat config style)
  {
    ignores: [
      'node_modules',
      'allure-report',
      'allure-results',
      'playwright-report',
      'test-results',
      'packages/**/dist',
      'packages/**/out',
      'packages/**/build',
      // Ignore compiled extension JS output
      'packages/vscextension/out/**'
    ]
  },

  // TypeScript source & tests
  {
    files: [
      'packages/**/*.ts',
      'tests/**/*.ts',
      'scripts/**/*.ts',
      'playwright.config.ts'
    ],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
  project: ['./tsconfig.base.json', './tsconfig.json'],
  // eslint-disable-next-line no-undef
  tsconfigRootDir: path.dirname(new URL(import.meta.url).pathname)
      },
      globals: {
        console: 'readonly',
        process: 'readonly',
        Buffer: 'readonly',
        URL: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
        __dirname: 'readonly',
        __filename: 'readonly'
      }
    },
    plugins: { import: importPlugin },
    settings: {
      'import/resolver': { typescript: { project: ['./tsconfig.base.json'] } }
    },
    rules: {
      '@typescript-eslint/explicit-module-boundary-types': 'off',
      // Enforce strict ban on any now that codebase is clean
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // Stricter, alphabetized import ordering (now escalated to error)
      'import/order': [
        'error',
        {
          groups: ['builtin', 'external', 'internal', 'parent', 'sibling', 'index', 'object', 'type'],
          pathGroups: [
            { pattern: 'vscode', group: 'external', position: 'before' },
            { pattern: '@**/*', group: 'external', position: 'after' },
            { pattern: 'packages/**', group: 'internal', position: 'after' }
          ],
          pathGroupsExcludedImportTypes: ['builtin'],
          'newlines-between': 'always',
          alphabetize: { order: 'asc', caseInsensitive: true }
        }
      ]
    }
  },

  // Node JS scripts (allow require)
  {
    files: ['scripts/**/*.js', 'packages/**/scripts/**/*.js'],
    languageOptions: { sourceType: 'script' },
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
      'no-undef': 'off'
    }
  },

  // Webview / browser context TS files (if any)
  {
    files: ['packages/vscextension/src/views/**/*.ts'],
    languageOptions: {
      globals: {
        window: true,
        document: true,
        navigator: true
      }
    },
    rules: {
      'no-undef': 'off'
    }
  },

  // Plain JS integration script in mcp-server (ESM) - turn off TS specific rules
  {
    files: ['packages/mcp-server/test-integration.js'],
    languageOptions: {
      sourceType: 'module'
    },
    rules: {
      '@typescript-eslint/no-unused-vars': 'off',
      'no-undef': 'off'
    }
  }
];
