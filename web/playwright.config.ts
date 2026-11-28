import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  use: { baseURL: 'http://127.0.0.1:8101', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    { command: 'node --import tsx e2e/server.ts', url: 'http://127.0.0.1:3101/health', reuseExistingServer: false },
    { command: 'vite --config vite.e2e.config.ts', url: 'http://127.0.0.1:8101', reuseExistingServer: false },
  ],
})
