import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testMatch: 'dashboard.spec.ts',
  forbidOnly: !!process.env.CI,
  use: { ...devices['Desktop Chrome'], channel: process.env.E2E_BROWSER_CHANNEL },
});
