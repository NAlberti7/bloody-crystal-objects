import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  retries: 0,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4186',
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    viewport: { width: 1360, height: 808 }
  },
  webServer: {
    command: 'npm run preview -- --port 4186 --strictPort',
    url: 'http://127.0.0.1:4186',
    reuseExistingServer: false
  }
})
