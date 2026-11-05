import { defineConfig, type UserConfig } from '@hey-api/openapi-ts';

const BACKENDS = {
  portal: '../services/portal/openapi.json',
  billing: '../services/billing/openapi.json',
  campaigns: '../services/campaigns/openapi.json',
  insights: '../services/insights/openapi.json',
  documents: '../services/documents/openapi.json',
} as const;

const only = new Set((process.env['CONTRACT'] ?? '').split(',').filter((name) => name !== ''));

function backend([name, input]: [string, string]): UserConfig {
  return {
    input,
    output: { path: `src/api/generated/${name}`, postProcess: [] },
    plugins: [
      { name: '@hey-api/typescript', enums: 'javascript' },
      { name: '@hey-api/client-fetch', throwOnError: true },
      { name: '@hey-api/sdk' },
      { name: '@tanstack/react-query', queryOptions: true, queryKeys: true, mutationOptions: true },
      { name: 'zod' },
      { name: '@faker-js/faker' },
      { name: 'msw', source: ['@hey-api/examples', '@faker-js/faker'] },
    ],
  };
}

export default defineConfig(
  Object.entries(BACKENDS)
    .filter(([name]) => only.size === 0 || only.has(name))
    .map(backend),
);
