const STATUSES = ['passed', 'failed', 'skipped'] as const;

export type TestResult = {
  suite: string;
  name: string;
  status: (typeof STATUSES)[number];
  ms: number;
};
export type Report = { tests: TestResult[]; loadP95Ms: number | null };

export class InvalidReport extends Error {}

function check(condition: boolean, message: string): asserts condition {
  if (!condition) throw new InvalidReport(message);
}

const isText = (value: unknown, max: number) =>
  typeof value === 'string' && value.length > 0 && value.length <= max;
const isDuration = (value: unknown) => Number.isFinite(value) && (value as number) >= 0;

export function parseReport(text: string): Report {
  let body: Partial<Report> | null;
  try {
    body = JSON.parse(text);
  } catch {
    throw new InvalidReport('The body is not JSON');
  }
  const tests = body?.tests;
  const loadP95Ms = body?.loadP95Ms ?? null;
  check(Array.isArray(tests) && tests.length > 0, 'tests must be a list with at least one test');
  check(loadP95Ms === null || isDuration(loadP95Ms), 'loadP95Ms must be a duration');

  // A name can be used twice in a suite. Together they are one test, which failed if either did.
  const merged = new Map<string, TestResult>();
  for (const test of tests as (Partial<TestResult> | null)[]) {
    check(isText(test?.suite, 50), 'suite must be 1 to 50 characters');
    check(isText(test?.name, 500), 'name must be 1 to 500 characters');
    check(STATUSES.includes(test?.status as never), `status must be one of ${STATUSES.join(', ')}`);
    check(isDuration(test?.ms), 'ms must be a duration');
    const { suite, name, status, ms } = test as TestResult;
    const key = JSON.stringify([suite, name]);
    const same = merged.get(key);
    merged.set(key, {
      suite,
      name,
      status: same && rank(same.status) > rank(status) ? same.status : status,
      ms: ms + (same?.ms ?? 0),
    });
  }
  return { tests: [...merged.values()], loadP95Ms };
}

const rank = (status: TestResult['status']) => ['skipped', 'passed', 'failed'].indexOf(status);
