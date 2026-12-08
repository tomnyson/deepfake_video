import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  workers: 1,
  globalSetup: './tests/e2e/chuan_bi.ts',
  reporter: [['list']]
})
