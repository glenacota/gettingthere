import js from '@eslint/js';
import globals from 'globals';

export default [
  {
    ignores: ['.local/**', '.superpowers/**'],
  },
  js.configs.recommended,
  {
    rules: {
      // Correctness and naming.
      'no-shadow': 'error',
      'prefer-const': 'error',
      'eqeqeq': ['error', 'always'],
      'no-else-return': 'error',
      'no-nested-ternary': 'error',
      'consistent-return': 'error',
      'no-param-reassign': ['error', { props: false }],
      'no-implicit-coercion': 'error',
      'object-shorthand': 'error',
      'prefer-template': 'error',
      // Size and complexity budget. Warnings until the backlog is paid down, then errors.
      'complexity': ['warn', 15],
      'max-depth': ['warn', 4],
      'max-params': ['warn', 4],
      'max-lines-per-function': ['warn', { max: 80, skipBlankLines: true, skipComments: true }],
      'max-lines': ['warn', { max: 500, skipBlankLines: true, skipComments: true }],
      'max-len': ['warn', { code: 120, ignoreStrings: true, ignoreTemplateLiterals: true }],
      'no-warning-comments': 'warn',
    },
  },
  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
    },
  },
  {
    files: ['src/**/*.js'],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    files: ['tests/**/*.js', 'eslint.config.js'],
    languageOptions: {
      globals: globals.node,
    },
  },
];
