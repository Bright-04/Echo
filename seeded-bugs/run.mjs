/**
 * Plants one bug, runs the release gate's checks against it and records which failed.
 *
 *   node seeded-bugs/run.mjs <bug|baseline> [check ...]
 *
 * Without a check it runs all of them. The bug is a patch in this folder, named
 * with or without its number. `baseline` plants nothing, so every check has to pass.
 *
 * The backend check needs DATABASE_URL and NEXTAUTH_SECRET. The end-to-end and load
 * checks start their own Compose project on ports 3000 and 4000 and delete it after.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHECKS, RESULTS, bugs } from './bugs.mjs';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const TMP = join(RESULTS, 'tmp');
process.chdir(ROOT);
process.env.COMPOSE_PROJECT_NAME = 'echo-seeded';
process.env.POSTGRES_PORT ??= '55433'; // Leaves 5432 to the backend tests' database

/** Returns whether the command succeeded. Its output goes to the terminal. */
function run(command, { input, env } = {}) {
  console.log(`\n> ${command}`);
  const { status } = spawnSync(command, {
    shell: true,
    input,
    env: { ...process.env, ...env },
    stdio: [input === undefined ? 'ignore' : 'pipe', 'inherit', 'inherit'],
  });
  return status === 0;
}

/** For steps that prepare a check. If one fails, nothing was learned about the bug. */
function must(command, options) {
  if (!run(command, options)) throw new Error(`Could not run the check: ${command}`);
}

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));

/** A failed run has to name the tests that failed. Otherwise the tooling broke, not the app. */
function failures(passed, names) {
  if (passed) return [];
  if (names.length === 0) throw new Error('The check failed without a failing test');
  return names;
}

/** Jest and Vitest write the same report format. */
function failedUnitTests(passed, file) {
  const { testResults } = readJson(file);
  const names = testResults.flatMap((suite) =>
    suite.assertionResults.filter((t) => t.status === 'failed').map((t) => t.fullName),
  );
  const crashed = testResults.filter(
    (suite) =>
      suite.status === 'failed' && !suite.assertionResults.some((t) => t.status === 'failed'),
  );
  if (crashed.length > 0) throw new Error(`Test files did not run: ${crashed.map((s) => s.name)}`);
  return failures(passed, names);
}

function failedBrowserTests(passed, file) {
  const specs = (suite) => [...(suite.specs ?? []), ...(suite.suites ?? []).flatMap(specs)];
  const names = readJson(file)
    .suites.flatMap(specs)
    .filter((spec) => !spec.ok)
    .map((spec) => spec.title);
  return failures(passed, names);
}

let stackIsUp = false;
function startStack() {
  if (stackIsUp) return;
  must('docker compose down -v');
  stackIsUp = true;
  must('docker compose up -d --build --wait');
}

/** Each returns the names of the tests that failed. */
const checks = {
  static: () => [
    ...(run('npm run lint') ? [] : ['ESLint']),
    ...(run('npm run typecheck') ? [] : ['TypeScript']),
  ],
  backend: () => {
    must('npm run prisma:migrate:deploy --workspace backend');
    const file = join(TMP, 'backend.json');
    return failedUnitTests(
      run(`npm test --workspace backend -- --silent --json --outputFile="${file}"`),
      file,
    );
  },
  frontend: () => {
    const file = join(TMP, 'frontend.json');
    return failedUnitTests(
      run(`npm test --workspace frontend -- --reporter=json --outputFile="${file}"`),
      file,
    );
  },
  e2e: () => {
    startStack();
    const file = join(TMP, 'e2e.json');
    const env = { PLAYWRIGHT_JSON_OUTPUT_NAME: file };
    return failedBrowserTests(run('npm run test:e2e -- --reporter=list,json', { env }), file);
  },
  load: () => {
    startStack();
    must('docker compose exec -T db psql -q -v ON_ERROR_STOP=1 -U echo -d echo', {
      input: readFileSync('load/seed.sql'),
    });
    const file = join(TMP, 'load.txt');
    const passed = run(
      `${process.env.LOCUST ?? 'locust'} -f load/locustfile.py --headless --only-summary -H http://localhost:4000 -u 20 -r 10 -t 30s`,
      { env: { LOAD_PROBLEMS_FILE: file } },
    );
    return failures(passed, passed ? [] : readFileSync(file, 'utf8').split('\n').filter(Boolean));
  },
};

const [name, ...wanted] = process.argv.slice(2);
const bug = bugs().find(({ id, number }) => name === id || name === `${number}-${id}`);
if (!bug && name !== 'baseline') {
  console.error(`Usage: run.mjs <bug|baseline> [${CHECKS.map((c) => c.id).join('|')} ...]`);
  process.exit(2);
}
const id = bug?.id ?? 'baseline';

if (bug) must(`git apply "${bug.file}"`);
try {
  for (const check of wanted.length > 0 ? wanted : Object.keys(checks)) {
    rmSync(TMP, { recursive: true, force: true });
    mkdirSync(TMP, { recursive: true });
    const failed = checks[check]();
    writeFileSync(join(RESULTS, `${id}.${check}.json`), JSON.stringify({ failed }, null, 2));
    console.log(
      `\n${id}, ${check}: ${failed.length > 0 ? `failed\n  ${failed.join('\n  ')}` : 'passed'}`,
    );
  }
} finally {
  rmSync(TMP, { recursive: true, force: true });
  if (stackIsUp) run('docker compose down -v');
  if (bug) must(`git apply -R "${bug.file}"`);
}
