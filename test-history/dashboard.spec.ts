/** The dashboard, drawn from a given summary. The page's own files are served as they are. */
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import type { Summary } from './src/store';

const PUBLIC = new URL('public/', import.meta.url);

async function open(page: Page, summary: Summary | { status: number }) {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.route('http://history.test/**', (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/api/summary') {
      return 'status' in summary
        ? route.fulfill({ status: summary.status })
        : route.fulfill({ json: summary });
    }
    const file = pathname === '/' ? 'index.html' : pathname.slice(1);
    return route.fulfill({ path: fileURLToPath(new URL(file, PUBLIC)) });
  });
  await page.goto('http://history.test/');
  await expect(page.locator('main')).not.toHaveAttribute('aria-busy');
  return errors;
}

const run = (overrides: Partial<Summary['runs'][number]> = {}): Summary['runs'][number] => ({
  githubRunId: 100,
  attempt: 1,
  sha: 'a'.repeat(40),
  branch: 'main',
  event: 'push',
  receivedAt: '2026-12-30T10:00:00Z',
  passed: 450,
  failed: 0,
  skipped: 0,
  ms: 95_000,
  loadP95Ms: 57,
  failures: [],
  ...overrides,
});

test('leads with the latest run on main, even if a branch ran later', async ({ page }) => {
  const branch = run({ branch: 'feat/x', failed: 3, failures: [{ suite: 'load', name: 'slow' }] });
  const errors = await open(page, { runs: [branch, run()], flaky: [], slowest: [] });
  await expect(page.locator('.latest')).toContainText('Latest run on main');
  await expect(page.locator('.latest')).toContainText('All 450 tests passed');
  expect(errors).toEqual([]);
});

test('says how many tests failed, and which', async ({ page }) => {
  const failures = [{ suite: 'backend', name: 'kicks an admin' }];
  await open(page, { runs: [run({ passed: 448, failed: 2, failures })], flaky: [], slowest: [] });
  await expect(page.locator('.latest')).toContainText('2 of 450 tests failed');
  await page.locator('summary').click();
  await expect(page.getByRole('listitem')).toHaveText(['backend: kicks an admin', 'and 1 more']);
});

test('shows names as text, never as HTML', async ({ page }) => {
  const name = '<img src=x onerror="document.title=\'hacked\'">';
  await open(page, {
    runs: [run({ branch: name, failed: 1, failures: [{ suite: 'e2e', name }] })],
    flaky: [{ suite: 'e2e', name, commits: 2, lastSha: 'b'.repeat(40) }],
    slowest: [{ suite: 'e2e', name, ms: 5 }],
  });
  await expect(page.locator('main img')).toHaveCount(0);
  await expect(page.getByText(name).first()).toBeAttached();
  await expect(page).toHaveTitle('Echo test history');
});

test('reads out each point of the load chart from the keyboard', async ({ page }) => {
  await open(page, {
    runs: [run({ loadP95Ms: 61 }), run({ loadP95Ms: null }), run({ loadP95Ms: 340 })],
    flaky: [],
    slowest: [],
  });
  await page.getByRole('img', { name: /Load test p95 over 2 runs/ }).focus();
  await expect(page.locator('#tooltip')).toContainText('61 ms');
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#tooltip')).toContainText('340 ms');
});

test('explains an empty history and a failed request', async ({ page }) => {
  await open(page, { runs: [], flaky: [], slowest: [] });
  await expect(page.getByText('No runs yet')).toBeVisible();
  await page.unrouteAll();
  await open(page, { status: 500 });
  await expect(page.getByText('Could not load the results')).toBeVisible();
});
