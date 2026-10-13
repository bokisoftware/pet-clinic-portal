import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import importPlugin from 'eslint-plugin-import'
import reactHooks from 'eslint-plugin-react-hooks'

// Frontend rules from PET_PORTAL_ARCHITECTURE.md section 18.7.
export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', 'coverage/**', 'src/api/client.generated.ts'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser } },
    plugins: { import: importPlugin, 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'no-console': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
      'no-restricted-syntax': [
        'error',
        { selector: "JSXAttribute[name.name='sx']", message: 'No sx. Put styles in the component CSS file.' },
        {
          selector: "JSXAttribute[name.name='style']",
          message: 'No inline styles. Put styles in the component CSS file.',
        },
        {
          selector: "ImportDeclaration[source.value='@mui/material']",
          message: 'Import MUI components by path.',
        },
      ],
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
    files: ['vite.config.ts', 'eslint.config.js'],
    rules: { 'import/no-default-export': 'off' },
  },
)
