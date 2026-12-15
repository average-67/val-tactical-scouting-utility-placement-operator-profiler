import { defineConfig } from '@playwright/test'
import base from './playwright.config'

export default defineConfig({
  ...base,
  testMatch: 'baseline.spec.ts',
  testIgnore: [],
  snapshotPathTemplate: '{testDir}/../e2e-baseline/{arg}{ext}',
  use: {
    ...base.use,
    launchOptions: {
      ...base.use?.launchOptions,
      args: [
        '--disable-checker-imaging',
        '--disable-gpu',
        '--disable-gpu-rasterization',
        '--force-color-profile=srgb',
        '--disable-lcd-text',
      ],
    },
  },
})
