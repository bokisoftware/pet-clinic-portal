/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const apiProxy = process.env['VITE_API_PROXY'] ?? 'http://localhost:3000'
const hmrClientPort = Number(process.env['VITE_HMR_CLIENT_PORT'] ?? 5173)

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    hmr: { clientPort: hmrClientPort },
    proxy: {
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
