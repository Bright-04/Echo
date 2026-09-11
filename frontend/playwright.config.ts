// TEMP(later slice): the e2e/ suite and @playwright/test arrive later; not runnable yet.
// When Playwright isn't installed locally (dev/CI optional), avoid
// hard-type errors by telling TypeScript to ignore the import.
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore: optional dev dependency
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 5000 },
  fullyParallel: false,
  reporter: 'list',
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000',
    headless: true,
    viewport: { width: 1280, height: 720 },
    actionTimeout: 5000,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
