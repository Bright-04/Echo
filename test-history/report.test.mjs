/** Runs the reporter the way CI does, against stand-ins for GitHub and the service. */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

let folder;
let server;
let url;
let received;
let answers;

beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), 'echo-report-'));
  received = [];
  answers = [];
  server = createServer(async (req, res) => {
    if (req.url.startsWith('/token')) {
      const audience = new URL(req.url, url).searchParams.get('audience');
      res.end(JSON.stringify({ value: `${req.headers.authorization} for ${audience}` }));
      return;
    }
    let body = '';
    for await (const chunk of req) body += chunk;
    received.push({ path: req.url, token: req.headers.authorization, body: JSON.parse(body) });
    res.statusCode = answers.shift() ?? 201;
    res.end('{}');
  });
  await once(server.listen(0, '127.0.0.1'), 'listening');
  url = `http://127.0.0.1:${server.address().port}`;
});
afterEach(() => {
  server.close();
  rmSync(folder, { recursive: true });
});

const write = (name, report) => writeFileSync(join(folder, name), JSON.stringify(report));

function run() {
  const script = fileURLToPath(new URL('report.mjs', import.meta.url));
  const env = {
    ...process.env,
    ACTIONS_ID_TOKEN_REQUEST_URL: `${url}/token?v=1`,
    ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'job-secret',
  };
  return new Promise((resolve) => {
    execFile(process.execPath, [script, url, folder], { env }, (err, _, stderr) =>
      resolve({ code: err ? err.code : 0, stderr }),
    );
  });
}

const unit = (...assertionResults) => ({
  testResults: [{ name: 'a.spec.ts', status: 'passed', assertionResults }],
});

function writeAll() {
  write('backend.json', {
    testResults: [
      {
        name: join(process.cwd(), 'test', 'a.spec.ts'),
        status: 'failed',
        assertionResults: [
          { fullName: 'A works', status: 'passed', duration: 12 },
          { fullName: 'A breaks', status: 'failed', duration: null },
          { fullName: 'A later', status: 'pending' },
        ],
      },
      { name: join(process.cwd(), 'test', 'b.spec.ts'), status: 'failed', assertionResults: [] },
    ],
  });
  write('frontend.json', unit({ fullName: 'B works', status: 'passed', duration: 1.5 }));
  write('e2e.json', {
    errors: [],
    suites: [
      {
        title: 'chat.spec.ts',
        specs: [
          {
            title: 'chats',
            ok: true,
            tests: [{ status: 'expected', results: [{ duration: 900 }] }],
          },
        ],
        suites: [
          {
            title: 'calls',
            specs: [
              {
                title: 'connect',
                ok: false,
                tests: [{ status: 'unexpected', results: [{ duration: 10 }, { duration: 20 }] }],
              },
              { title: 'later', ok: true, tests: [{ status: 'skipped', results: [] }] },
            ],
          },
        ],
      },
    ],
  });
  write('load.json', { p95Ms: 57, problems: [] });
}

test('sends every suite, with a token made for this service', async () => {
  writeAll();
  assert.equal((await run()).code, 0);
  assert.deepEqual(received, [
    {
      path: '/api/runs',
      token: 'Bearer Bearer job-secret for echo-test-history',
      body: {
        loadP95Ms: 57,
        tests: [
          { suite: 'backend', name: 'A works', status: 'passed', ms: 12 },
          { suite: 'backend', name: 'A breaks', status: 'failed', ms: 0 },
          { suite: 'backend', name: 'A later', status: 'skipped', ms: 0 },
          { suite: 'backend', name: 'test/b.spec.ts did not run', status: 'failed', ms: 0 },
          { suite: 'frontend', name: 'B works', status: 'passed', ms: 1.5 },
          { suite: 'end-to-end', name: 'chats', status: 'passed', ms: 900 },
          { suite: 'end-to-end', name: 'calls connect', status: 'failed', ms: 30 },
          { suite: 'end-to-end', name: 'calls later', status: 'skipped', ms: 0 },
          {
            suite: 'load',
            name: 'The API stays within its limits under load',
            status: 'passed',
            ms: 0,
          },
        ],
      },
    },
  ]);
});

test('records a suite without a report as failed', async () => {
  writeAll();
  rmSync(join(folder, 'load.json'));
  write('e2e.json', { errors: [{ message: 'no browser' }], suites: [] });
  await run();
  const { tests, loadP95Ms } = received[0].body;
  assert.equal(loadP95Ms, null);
  assert.deepEqual(
    tests.filter((t) => ['end-to-end', 'load'].includes(t.suite)).map((t) => [t.name, t.status]),
    [
      ['The browser tests did not run', 'failed'],
      ['The job stopped before it could report', 'failed'],
    ],
  );
});

test('tries again if the service is briefly down', async () => {
  writeAll();
  answers = [503];
  assert.equal((await run()).code, 0);
  assert.equal(received.length, 2);
});

test('fails, and says why, if the service keeps refusing', async () => {
  writeAll();
  answers = [401, 401, 401];
  const { code, stderr } = await run();
  assert.equal(code, 1);
  assert.match(stderr, /The service answered 401/);
});
