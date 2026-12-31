import { defineConfig } from '@playwright/test'
import { APP } from './support/app'

const baseURL = process.env.E2E_BASE_URL ?? APP.baseURL

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  workers: 4,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL,
    viewport: { width: 1440, height: 900 },
    contextOptions: { reducedMotion: 'reduce' },
    storageState: {
      cookies: [],
      origins: [
        { origin: new URL(baseURL).origin, localStorage: [{ name: 'theme', value: 'dark' }] },
      ],
    },
    launchOptions: { executablePath: process.env.CHROME ?? '/usr/bin/google-chrome-stable' },
  },
})
