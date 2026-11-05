import { defineConfig } from '@hey-api/openapi-ts';

export default defineConfig({
  input: '../services/gateway/openapi.json',
  output: { path: 'src/api/generated', postProcess: [] },
  plugins: [
    { name: '@hey-api/typescript', enums: 'javascript' },
    { name: '@hey-api/client-fetch', throwOnError: true, runtimeConfigPath: './src/api/clientConfig.ts' },
    { name: '@hey-api/sdk' },
    { name: '@tanstack/react-query', queryOptions: true, queryKeys: true, mutationOptions: true },
    { name: 'zod' },
    { name: '@faker-js/faker' },
    { name: 'msw', source: ['@hey-api/examples', '@faker-js/faker'] },
  ],
});
