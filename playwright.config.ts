import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'
const remote = process.env.WALK_URL
const baseURL = remote || 'http://127.0.0.1:45173/'
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 65000,
  workers: 3,
  retries: 0,
  use: {
    baseURL,
    actionTimeout: 12000,
    channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined,
    viewport: { width: 1440, height: 900 },
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  webServer: remote
    ? undefined
    : { command: 'npm run preview -- --host 127.0.0.1 --port 45173 --strictPort', url: baseURL },
})
