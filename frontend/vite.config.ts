/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const apiProxy = process.env['VITE_API_PROXY'] ?? 'http://localhost:7402';
const billingProxy = process.env['VITE_BILLING_PROXY'] ?? 'http://localhost:8080';
const campaignsProxy = process.env['VITE_CAMPAIGNS_PROXY'] ?? 'http://localhost:8082';
const insightsProxy = process.env['VITE_INSIGHTS_PROXY'] ?? 'http://localhost:8000';
const documentsProxy = process.env['VITE_DOCUMENTS_PROXY'] ?? 'http://localhost:8001';
process.env['VITE_APP_VERSION'] ??= process.env['npm_package_version'] ?? 'unknown';

const hmrClientPort = Number(process.env['VITE_HMR_CLIENT_PORT'] ?? 5173);

export default defineConfig({
  plugins: [react()],

  server: {
    host: true,
    port: 5173,
    strictPort: true,
    hmr: { clientPort: hmrClientPort },
    proxy: {
      '/api/billing': { target: billingProxy, changeOrigin: false },
      '/api/campaigns': { target: campaignsProxy, changeOrigin: false },
      '/api/insights': { target: insightsProxy, changeOrigin: false },
      '/api/documents': { target: documentsProxy, changeOrigin: false },
      '/api': { target: apiProxy, changeOrigin: false },
      '/socket.io': { target: apiProxy, ws: true },
    },
  },
  build: { sourcemap: false },
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
    testTimeout: 20_000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/api/generated/**',
        'src/**/*.types.ts',
        'src/main.tsx',
        'src/test-utils/**',
        'src/test-setup.ts',
      ],
      reporter: ['text-summary', 'json-summary', 'html'],
      reportsDirectory: 'coverage',
      thresholds: { lines: 97, statements: 97, branches: 90, functions: 86 },
    },
  },
});
