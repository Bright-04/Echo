import type { GithubRun } from './github';
import type { Report } from './report';

type TestName = { suite: string; name: string };

export type Summary = {
  /** Newest first. */
  runs: (GithubRun & {
    receivedAt: string;
    passed: number;
    failed: number;
    skipped: number;
    ms: number;
    loadP95Ms: number | null;
    /** The first 20. `failed` has the full count. */
    failures: TestName[];
  })[];
  /** Tests that both passed and failed on the same commit. */
  flaky: (TestName & { commits: number; lastSha: string })[];
  /** By average time in the last 10 runs, from passing results. */
  slowest: (TestName & { ms: number })[];
};

const EMPTY: Summary = { runs: [], flaky: [], slowest: [] };

/** Enough to see what broke. If everything fails, the full list would not fit in the snapshot. */
const MAX_FAILURES_LISTED = 20;

/**
 * Works out what the dashboard shows. JSON is built in SQL so it can share a transaction.
 * It runs on every upload, so it must not read every result of every run: the free plan
 * allows 5 million rows a day. `test/cost.test.ts` holds it to that.
 */
const SAVE_SNAPSHOT = `
  WITH
    recent AS (SELECT * FROM runs ORDER BY id DESC LIMIT 60),
    mixed AS (
      SELECT failure.test_id, recent.sha, max(recent.id) AS last_run
      FROM recent
      JOIN results AS failure ON failure.run_id = recent.id AND failure.status = 'failed'
      WHERE EXISTS (
        SELECT 1
        FROM runs AS same_commit
        JOIN results AS pass
          ON pass.run_id = same_commit.id AND pass.test_id = failure.test_id
        WHERE same_commit.sha = recent.sha AND pass.status = 'passed'
      )
      GROUP BY failure.test_id, recent.sha
    ),
    flaky AS (
      -- SQLite takes sha from the row that holds the max()
      SELECT tests.suite, tests.name, count(*) AS commits, sha, max(last_run) AS last_run
      FROM mixed JOIN tests ON tests.id = mixed.test_id
      GROUP BY mixed.test_id
      ORDER BY commits DESC, last_run DESC
      LIMIT 50
    ),
    slowest AS (
      SELECT tests.suite, tests.name, round(average) AS ms
      FROM (
        SELECT test_id, avg(ms) AS average
        FROM results
        WHERE run_id IN (SELECT id FROM recent ORDER BY id DESC LIMIT 10) AND status = 'passed'
        GROUP BY test_id
        ORDER BY average DESC
        LIMIT 10
      ) JOIN tests ON tests.id = test_id
      ORDER BY average DESC
    )
  INSERT OR REPLACE INTO snapshot (id, json)
  SELECT 1, json_object(
    'runs', (
      SELECT json_group_array(json_object(
        'githubRunId', github_run_id, 'attempt', attempt, 'sha', sha, 'branch', branch,
        'event', event, 'receivedAt', received_at, 'passed', passed, 'failed', failed,
        'skipped', skipped, 'ms', ms, 'loadP95Ms', load_p95_ms, 'failures', json(failures)
      )) FROM recent
    ),
    'flaky', (
      SELECT json_group_array(json_object(
        'suite', suite, 'name', name, 'commits', commits, 'lastSha', sha
      )) FROM flaky
    ),
    'slowest', (
      SELECT json_group_array(json_object('suite', suite, 'name', name, 'ms', ms)) FROM slowest
    )
  )`;

/** Returns false, and changes nothing, if this attempt of the run is already stored. */
export async function storeRun(db: D1Database, run: GithubRun, report: Report): Promise<boolean> {
  const tests = JSON.stringify(report.tests);
  const failures = report.tests.filter((test) => test.status === 'failed');
  const count = (status: string) => report.tests.filter((test) => test.status === status).length;
  try {
    // One transaction: a run is never half stored, and the snapshot always matches it
    await db.batch([
      db
        .prepare(
          `INSERT INTO runs (github_run_id, attempt, sha, branch, event, passed, failed, skipped,
                             ms, load_p95_ms, failures)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          run.githubRunId,
          run.attempt,
          run.sha,
          run.branch,
          run.event,
          count('passed'),
          failures.length,
          count('skipped'),
          Math.round(report.tests.reduce((sum, test) => sum + test.ms, 0)),
          report.loadP95Ms,
          JSON.stringify(
            failures.slice(0, MAX_FAILURES_LISTED).map(({ suite, name }) => ({ suite, name })),
          ),
        ),
      db
        .prepare(
          `INSERT INTO tests (suite, name)
           SELECT value ->> 'suite', value ->> 'name' FROM json_each(?) WHERE true
           ON CONFLICT DO NOTHING`,
        )
        .bind(tests),
      db
        .prepare(
          `INSERT INTO results (run_id, test_id, status, ms)
           SELECT runs.id, tests.id, value ->> 'status', value ->> 'ms'
           FROM json_each(?)
           JOIN runs ON runs.github_run_id = ? AND runs.attempt = ?
           JOIN tests ON tests.suite = value ->> 'suite' AND tests.name = value ->> 'name'`,
        )
        .bind(tests, run.githubRunId, run.attempt),
      db.prepare(SAVE_SNAPSHOT),
    ]);
    return true;
  } catch (err) {
    if (String(err).includes('UNIQUE constraint failed: runs.')) return false;
    throw err;
  }
}

/** The summary as JSON text, ready to send. */
export async function readSummary(db: D1Database): Promise<string> {
  const json = await db.prepare('SELECT json FROM snapshot WHERE id = 1').first<string>('json');
  return json ?? JSON.stringify(EMPTY);
}
