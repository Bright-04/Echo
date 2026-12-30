/**
 * Sends the results of this CI run to the test history service.
 *
 *   node test-history/report.mjs <service url> <folder with the reports>
 *
 * Runs in GitHub Actions, in a job with `id-token: write`. A suite without a report is
 * recorded as a failure, because its job broke before it could write one.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { readBrowserTests, readLoadTest, readUnitTests } from './parse.mjs';

const [service, folder] = process.argv.slice(2);
if (!service || !folder) {
  console.error('Usage: report.mjs <service url> <folder with the reports>');
  process.exit(2);
}

let loadP95Ms = null;
const suites = {
  backend: ['backend.json', readUnitTests],
  frontend: ['frontend.json', readUnitTests],
  'end-to-end': ['e2e.json', readBrowserTests],
  load: [
    'load.json',
    (file) => {
      const { p95Ms, problems } = readLoadTest(file);
      loadP95Ms = p95Ms;
      const status = problems.length > 0 ? 'failed' : 'passed';
      return [{ name: 'The API stays within its limits under load', status, ms: 0 }];
    },
  ],
};

const tests = Object.entries(suites).flatMap(([suite, [name, read]]) => {
  const file = join(folder, name);
  const found = existsSync(file)
    ? read(file)
    : [{ name: 'The job stopped before it could report', status: 'failed', ms: 0 }];
  return found.map(({ name, status, ms }) => ({ suite, name: name.slice(0, 500), status, ms }));
});

/** GitHub signs a token that says which repository, commit and run this is. */
async function githubToken() {
  const { ACTIONS_ID_TOKEN_REQUEST_URL: url, ACTIONS_ID_TOKEN_REQUEST_TOKEN: secret } = process.env;
  if (!url || !secret) throw new Error('This job needs the permission `id-token: write`');
  const res = await fetch(`${url}&audience=echo-test-history`, {
    headers: { Authorization: `Bearer ${secret}` },
  });
  if (!res.ok) throw new Error(`GitHub refused a token: ${res.status}`);
  return (await res.json()).value;
}

async function send() {
  const res = await fetch(new URL('/api/runs', service), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${await githubToken()}`,
    },
    body: JSON.stringify({ tests, loadP95Ms }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`The service answered ${res.status}: ${await res.text()}`);
}

// Sending twice is safe: the service stores each attempt of a run once
for (let attempt = 1; ; attempt++) {
  try {
    await send();
    break;
  } catch (err) {
    if (attempt === 3) throw err;
    console.warn(`Attempt ${attempt} failed: ${err.message}`);
    await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
  }
}
const failed = tests.filter((test) => test.status === 'failed').length;
console.warn(`Stored ${tests.length} results, ${failed} failed`);
