import { defineConfig, devices, type ReporterDescription } from '@playwright/test';

const jsonReport: ReporterDescription[] = process.env.E2E_JSON_REPORT
  ? [['json', { outputFile: process.env.E2E_JSON_REPORT }]]
  : [];

/** Runs against the Compose stack. Set E2E_BROWSER_CHANNEL=msedge to use an installed browser. */
export default defineConfig({
  testDir: '.',
  outputDir: '../test-results',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env.CI,
  // A flaky test is reported as a failure here, not hidden by a second attempt.
  retries: 0,
  workers: 2,
  fullyParallel: true,
  reporter: [
    ['list'],
    ['html', { outputFolder: '../playwright-report', open: 'never' }],
    ...jsonReport,
  ],
  use: {
    ...devices['Desktop Chrome'],
    channel: process.env.E2E_BROWSER_CHANNEL,
    baseURL: 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: {
      // Calls use a fake camera and microphone, with the permission prompt accepted.
      args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
    },
  },
});
