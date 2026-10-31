/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const apiProxy = process.env['VITE_API_PROXY'] ?? 'http://localhost:3000'
const billingProxy = process.env['VITE_BILLING_PROXY'] ?? 'http://localhost:8080'
const insightsProxy = process.env['VITE_INSIGHTS_PROXY'] ?? 'http://localhost:8000'
const hmrClientPort = Number(process.env['VITE_HMR_CLIENT_PORT'] ?? 5173)

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    hmr: { clientPort: hmrClientPort },
    proxy: {
      '/api/billing': { target: billingProxy, changeOrigin: false },
      '/api/insights': { target: insightsProxy, changeOrigin: false },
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
  },
})
