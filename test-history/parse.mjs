/** Reads the test runners' JSON reports into one list: `{ name, status, ms }`. */
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
const outcome = (status) => (['passed', 'failed'].includes(status) ? status : 'skipped');

/** Jest and Vitest write the same format. A test file that did not load counts as a failure. */
export function readUnitTests(file) {
  return readJson(file).testResults.flatMap((suite) => {
    const tests = suite.assertionResults.map((test) => ({
      name: test.fullName,
      status: outcome(test.status),
      ms: Math.max(0, test.duration ?? 0),
    }));
    if (suite.status !== 'failed' || tests.some((test) => test.status === 'failed')) return tests;
    const path = relative(process.cwd(), suite.name).replaceAll('\\', '/');
    return [...tests, { name: `${path} did not run`, status: 'failed', ms: 0, crashed: true }];
  });
}

/** Playwright nests suites: one per file, then one per `describe`. */
export function readBrowserTests(file) {
  const specsIn = (suite, titles) => [
    ...(suite.specs ?? []).map((spec) => {
      const results = spec.tests.flatMap((test) => test.results);
      const skipped = spec.tests.every((test) => test.status === 'skipped');
      return {
        name: [...titles, spec.title].join(' '),
        status: skipped ? 'skipped' : spec.ok ? 'passed' : 'failed',
        ms: results.reduce((sum, result) => sum + result.duration, 0),
      };
    }),
    ...(suite.suites ?? []).flatMap((child) => specsIn(child, [...titles, child.title])),
  ];
  const { suites, errors } = readJson(file);
  const tests = suites.flatMap((suite) => specsIn(suite, []));
  if (tests.length > 0 || errors.length === 0) return tests;
  return [{ name: 'The browser tests did not run', status: 'failed', ms: 0, crashed: true }];
}

/** Written by load/locustfile.py: `{ p95Ms, problems }`. */
export const readLoadTest = readJson;
