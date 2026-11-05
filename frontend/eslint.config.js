import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import importPlugin from 'eslint-plugin-import';
import reactHooks from 'eslint-plugin-react-hooks';

const noComments = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      comment: 'No comments. Name things so the code explains itself; record decisions in docs/adr.',
    },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          const text = comment.value.trim();
          const directive = /^(eslint|global\s|@ts-|prettier-ignore)/.test(text);
          const reference = comment.type === 'Line' && text.startsWith('/ <reference');
          if (comment.type === 'Shebang' || directive || reference) continue;
          context.report({ loc: comment.loc, messageId: 'comment' });
        }
      },
    };
  },
};

const typesInTypesFiles = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      declaration:
        'Name the type in the sibling .types.ts file. Types of api data come from src/api/generated only.',
    },
  },
  create(context) {
    if (context.filename.endsWith('.types.ts')) return {};
    const report = (node) => context.report({ node, messageId: 'declaration' });
    return {
      TSTypeAliasDeclaration: report,
      TSInterfaceDeclaration: report,
      TSTypeLiteral: report,
      'TSUnionType:not(TSUnionType TSUnionType):not(TSTypeParameterInstantiation > TSUnionType)[types.0.type="TSLiteralType"]':
        report,
      'TSModuleDeclaration[kind="global"]': report,
    };
  },
};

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
    files: ['scripts/**/*.mjs'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ['vite.config.ts', 'eslint.config.js', 'openapi-ts.config.ts'],
    rules: { 'import/no-default-export': 'off' },
  },
  {
    files: ['**/*.{ts,tsx,js,mjs,cjs}'],
    plugins: { local: { rules: { 'no-comments': noComments, 'types-in-types-files': typesInTypesFiles } } },
    rules: { 'local/no-comments': 'error' },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: { 'local/types-in-types-files': 'error' },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.test.{ts,tsx}', 'src/test-utils/**', 'src/api/generated/**'],
    rules: {
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
      'no-nested-ternary': 'error',
    },
  },
);
