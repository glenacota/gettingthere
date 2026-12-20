import js from '@eslint/js';
import globals from 'globals';

export default [
  {
    ignores: ['.local/**', '.superpowers/**'],
  },
  js.configs.recommended,
  {
    rules: {
      'no-shadow': 'error',
      'prefer-const': 'error',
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
