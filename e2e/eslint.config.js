import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import importPlugin from 'eslint-plugin-import';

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

export default tseslint.config(
  { ignores: ['node_modules/**', 'report/**', 'test-results/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.ts'],
    plugins: { import: importPlugin },
    rules: {
      'no-console': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
      'import/no-default-export': 'error',
    },
  },
  {
    files: ['playwright.config.ts', 'eslint.config.js'],
    rules: { 'import/no-default-export': 'off' },
  },
  {
    files: ['**/*.{ts,tsx,js,mjs,cjs}'],
    plugins: { local: { rules: { 'no-comments': noComments } } },
    rules: { 'local/no-comments': 'error' },
  },
);
