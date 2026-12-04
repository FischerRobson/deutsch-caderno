/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    fs: { allow: ['..'] },
    // The e2e tests point the site (vite preview uses this proxy too) at their own API.
    proxy: { '/api': process.env.DEUTSCH_API_URL ?? 'http://127.0.0.1:8770' },
  },
  build: { outDir: 'dist', sourcemap: false },
  test: { include: ['src/**/*.test.ts'] },
})
