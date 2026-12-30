CREATE TABLE runs (
  id INTEGER PRIMARY KEY,
  github_run_id INTEGER NOT NULL,
  attempt INTEGER NOT NULL,
  sha TEXT NOT NULL,
  branch TEXT NOT NULL,
  event TEXT NOT NULL,
  received_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  passed INTEGER NOT NULL,
  failed INTEGER NOT NULL,
  skipped INTEGER NOT NULL,
  ms REAL NOT NULL,
  load_p95_ms REAL,
  failures TEXT NOT NULL, -- JSON: the first few tests that failed
  UNIQUE (github_run_id, attempt)
);

CREATE INDEX runs_by_sha ON runs (sha);

CREATE TABLE tests (
  id INTEGER PRIMARY KEY,
  suite TEXT NOT NULL,
  name TEXT NOT NULL,
  UNIQUE (suite, name)
);

CREATE TABLE results (
  run_id INTEGER NOT NULL REFERENCES runs (id) ON DELETE CASCADE,
  test_id INTEGER NOT NULL REFERENCES tests (id),
  status TEXT NOT NULL CHECK (status IN ('passed', 'failed', 'skipped')),
  ms REAL NOT NULL,
  PRIMARY KEY (run_id, test_id)
) WITHOUT ROWID;

-- Failures are rare, so finding flaky tests from them reads very little.
CREATE INDEX failed_results ON results (run_id, test_id) WHERE status = 'failed';

-- What the dashboard shows, worked out when a run is stored. A visit then reads one row, so
-- traffic cannot use up the free plan's daily row reads.
CREATE TABLE snapshot (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  json TEXT NOT NULL
);
