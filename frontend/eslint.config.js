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

const onlyTheComponent = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      extra:
        'A component file holds the component only. Put constants in Name.constants.ts, functions in Name.helpers.ts, hooks in Name.hooks.ts and other components in their own folder.',
    },
  },
  create(context) {
    const component = context.filename
      .split('/')
      .pop()
      .replace(/\.tsx$/, '');
    const declares = (node) =>
      (node.type === 'FunctionDeclaration' && node.id?.name === component) ||
      (node.type === 'VariableDeclaration' &&
        node.declarations.length === 1 &&
        node.declarations[0].id.type === 'Identifier' &&
        node.declarations[0].id.name === component);
    return {
      Program(program) {
        for (const node of program.body) {
          if (node.type === 'ImportDeclaration') continue;
          if (node.type === 'ExportNamedDeclaration' && node.declaration && declares(node.declaration))
            continue;
          if (node.type === 'TSTypeAliasDeclaration' || node.type === 'TSInterfaceDeclaration') continue;
          context.report({ node, messageId: 'extra' });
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
    message: 'Format through src/lib/format.ts so the user date order, clock and time zone apply.',
  },
  {
    selector: 'CallExpression[callee.property.name=/^toLocale(Date|Time)?String$/]',
    message: 'Format through src/lib/format.ts so the user date order, clock and time zone apply.',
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
    files: ['scripts/**/*.mjs'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ['vite.config.ts', 'eslint.config.js', 'openapi-ts.config.ts'],
    rules: { 'import/no-default-export': 'off' },
  },
  {
    files: ['**/*.{ts,tsx,js,mjs,cjs}'],
    plugins: {
      local: {
        rules: {
          'no-comments': noComments,
          'types-in-types-files': typesInTypesFiles,
          'only-the-component': onlyTheComponent,
        },
      },
    },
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
  {
    files: ['src/**/*.tsx'],
    ignores: ['src/**/*.test.tsx', 'src/test-utils/**', 'src/main.tsx'],
    rules: { 'local/only-the-component': 'error' },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.test.{ts,tsx}', 'src/**/*.test.*.ts', 'src/api/generated/**', 'src/test-utils/**'],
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
    ignores: ['src/**/*.test.tsx', 'src/test-utils/**'],
    rules: { 'max-lines-per-function': ['error', { max: 150, skipBlankLines: true, skipComments: true }] },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/lib/**', 'src/**/*.test.{ts,tsx}', 'src/api/generated/**', 'src/test-utils/**'],
    rules: { 'no-restricted-syntax': ['error', ...STYLE_SYNTAX, ...FORMAT_SYNTAX] },
  },
);
