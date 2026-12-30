/** The free plan allows 5 million rows read and 100,000 written a day. Past that, uploads fail. */
import { env } from 'cloudflare:test';
import { expect, it, vi } from 'vitest';
import type { TestResult } from '../src/report';
import { storeRun } from '../src/store';

const UPLOADS_A_DAY = 100;

it('stays inside the free plan once there is a full history', async () => {
  // One in fifty tests is flaky, which is worse than a healthy suite
  const tests = (attempt: number): TestResult[] =>
    Array.from({ length: 500 }, (_, i) => ({
      suite: 'backend',
      name: `test ${i}`,
      status: i % 50 === 0 && attempt === 1 ? 'failed' : 'passed',
      ms: i,
    }));
  const batch = vi.spyOn(env.DB, 'batch');
  for (let i = 1; i <= 61; i++) {
    const attempt = i % 2 === 1 ? 1 : 2;
    const id = Math.ceil(i / 2);
    const run = { githubRunId: id, attempt, sha: `commit ${id}`, branch: 'main', event: 'push' };
    await storeRun(env.DB, run, { tests: tests(attempt), loadP95Ms: 50 });
  }
  const results = (await batch.mock.results.at(-1)?.value) as D1Result[];
  const total = (key: 'rows_read' | 'rows_written') =>
    results.reduce((sum, result) => sum + result.meta[key], 0);
  expect(total('rows_read')).toBeLessThan(5_000_000 / UPLOADS_A_DAY);
  expect(total('rows_written')).toBeLessThan(100_000 / UPLOADS_A_DAY);
});
