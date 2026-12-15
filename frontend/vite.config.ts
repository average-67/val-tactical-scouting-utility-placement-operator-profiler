/// <reference types="vitest/config" />
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const leaveOutRestrictedLogos: Plugin = {
  name: 'leave-out-restricted-logos',
  apply: 'build',
  enforce: 'pre',
  load: (id) => (id.includes('/src/assets/logos-dev/') ? 'export default ""' : undefined),
}

export default defineConfig({
  plugins: [
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    leaveOutRestrictedLogos,
  ],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
  build: {
    assetsInlineLimit: (file) => (file.includes('/src/assets/logos/') ? false : undefined),
  },
  server: { proxy: { '/api': 'http://localhost:8200' } },
  test: { environment: 'jsdom', globals: true, exclude: ['e2e/**', 'node_modules/**'] },
})
