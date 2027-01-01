/// <reference types="vitest/config" />
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [tanstackRouter({ target: 'react', autoCodeSplitting: true }), react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
  build: { license: { fileName: 'licences.txt' } },
  server: { proxy: { '/api': `http://${process.env.API_ADDRESS ?? 'localhost:8200'}` } },
  test: {
    environment: 'jsdom',
    pool: 'vmThreads',
    globals: true,
  },
})
