import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import importPlugin from 'eslint-plugin-import';
import reactHooks from 'eslint-plugin-react-hooks';

const STYLE_SYNTAX = [
  { selector: "JSXAttribute[name.name='sx']", message: 'No sx. Put styles in the component CSS file.' },
  {
    selector: "JSXAttribute[name.name='style']",
    message: 'No inline styles. Put styles in the component CSS file.',
  },
  {
    selector: "ImportDeclaration[source.value='@mui/material']",
    message: 'Import MUI components by path.',
  },
];

const FORMAT_SYNTAX = [
  {
    selector: "NewExpression[callee.object.name='Intl']",
    message: 'Format through src/utils/format.ts so the user date order, clock and time zone apply.',
  },
  {
    selector: 'CallExpression[callee.property.name=/^toLocale(Date|Time)?String$/]',
    message: 'Format through src/utils/format.ts so the user date order, clock and time zone apply.',
  },
];

export default tseslint.config(
  {
    ignores: ['dist/**', 'node_modules/**', 'coverage/**', 'src/api/*.generated.ts', 'src/api/generated/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser } },
    plugins: { import: importPlugin, 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs['recommended-latest'].rules,
      'no-console': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
      'no-restricted-syntax': ['error', ...STYLE_SYNTAX],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: '@mui/material/styles', importNames: ['styled'], message: 'No styled(). Use CSS files.' },
            { name: '@mui/system', message: 'No sx/system styling. Use CSS files.' },
            { name: '@emotion/styled', message: 'No emotion. Use CSS files.' },
            { name: '@emotion/react', message: 'No emotion. Use CSS files.' },
          ],
        },
      ],
      'import/no-default-export': 'error',
    },
  },
  {
    files: ['vite.config.ts', 'eslint.config.js', 'openapi-ts.config.ts'],
    rules: { 'import/no-default-export': 'off' },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.test.{ts,tsx}', 'src/testing/**', 'src/api/generated/**'],
    rules: {
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
      'no-nested-ternary': 'error',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.test.{ts,tsx}', 'src/api/generated/**', 'src/testing/**'],
    rules: {
      complexity: ['error', 15],
      'max-lines-per-function': ['error', { max: 80, skipBlankLines: true, skipComments: true }],
      'max-params': ['error', 4],
      'id-length': ['error', { min: 2, exceptions: ['_', 'x', 'y', 'z'], properties: 'never' }],
      '@typescript-eslint/no-shadow': 'error',
    },
  },
  {
    files: ['src/**/*.tsx'],
    ignores: ['src/**/*.test.tsx', 'src/testing/**'],
    rules: { 'max-lines-per-function': ['error', { max: 150, skipBlankLines: true, skipComments: true }] },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: [
      'src/lib/**',
      'src/hooks/**',
      'src/utils/**',
      'src/hooks/**',
      'src/**/*.test.{ts,tsx}',
      'src/api/generated/**',
      'src/testing/**',
    ],
    rules: { 'no-restricted-syntax': ['error', ...STYLE_SYNTAX, ...FORMAT_SYNTAX] },
  },
);
