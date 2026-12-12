import { defineConfig } from '@playwright/test'

// Local only: runs against the dev servers already started with `npm run dev` (this app's port) and its API.
// Uses the system Chrome so no browser is downloaded.
export default defineConfig({
  testDir: './e2e',
  testIgnore: 'baseline.spec.ts',
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  globalSetup: './e2e/global-setup.ts',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5174',
    // The intro plays once per session and covers the page; its own test turns motion back on.
    reducedMotion: 'reduce',
    launchOptions: { executablePath: process.env.CHROME ?? '/usr/bin/google-chrome-stable' },
  },
})
