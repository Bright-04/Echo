import { env, SELF } from 'cloudflare:test';
import { generateKeyPair } from 'jose';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { claims, clear, post, report, serveGithubKeys, store, summary, token } from './support';

beforeEach(async () => {
  serveGithubKeys();
  await clear();
});
afterEach(() => vi.restoreAllMocks());

const sha = (letter: string) => letter.repeat(40);
const ok = report([{ name: 'works' }]);

describe('who may store a run', () => {
  it('accepts a workflow of this repository', async () => {
    expect((await post(ok, await token())).status).toBe(201);
  });

  it.each<[string, () => Promise<string | null>]>([
    ['no token', async () => null],
    ['something that is not a token', async () => 'nonsense'],
    ['another repository', () => token({ repository_id: '1' })],
    ['a token meant for another service', () => token({ aud: 'https://github.com/Bright-04' })],
    ['another issuer', () => token({ iss: 'https://evil.example' })],
    ['an expired token', () => token({ exp: Math.floor(Date.now() / 1000) - 120 })],
    ['a token that never expires', () => token({ exp: undefined })],
    [
      'a token signed with another key',
      async () => token({}, (await generateKeyPair('RS256')).privateKey),
    ],
    [
      'an unsigned token',
      async () => {
        const encode = (part: object) =>
          btoa(JSON.stringify(part)).replaceAll('=', '').replaceAll('+', '-').replaceAll('/', '_');
        const exp = Math.floor(Date.now() / 1000) + 300;
        return `${encode({ alg: 'none', kid: 'github' })}.${encode({ ...claims, exp })}.`;
      },
    ],
  ])('refuses %s', async (_, makeToken) => {
    expect((await post(ok, await makeToken())).status).toBe(401);
    expect((await summary()).runs).toEqual([]);
  });
});

describe('what a run may contain', () => {
  it.each<[string, unknown]>([
    ['text that is not JSON', '{'],
    ['no tests', report([])],
    ['a missing list', {}],
    ['null', 'null'],
    ['an unknown status', report([{ name: 'a', status: 'flaky' }])],
    ['a negative duration', report([{ name: 'a', ms: -1 }])],
    ['an empty name', report([{ name: '' }])],
    ['a very long name', report([{ name: 'a'.repeat(501) }])],
    ['a load time that is not a number', { ...ok, loadP95Ms: 'fast' }],
  ])('refuses %s', async (_, body) => {
    expect((await post(body, await token())).status).toBe(400);
    expect((await summary()).runs).toEqual([]);
  });

  it('refuses a body over 1 MB', async () => {
    const res = await post(`"${'a'.repeat(1_000_001)}"`, await token());
    expect(res.status).toBe(413);
  });

  it('keeps names exactly as they are, whatever they contain', async () => {
    const name = `it's "quoted" <b>bold</b> ⏱ '); DROP TABLE runs; --`;
    await store({}, [{ name, status: 'failed' }]);
    expect((await summary()).runs[0].failures).toEqual([{ suite: 'backend', name }]);
  });

  it('counts a name used twice as one test, failed if either failed', async () => {
    await store({}, [
      { name: 'twice', status: 'failed', ms: 5 },
      { name: 'twice', status: 'passed', ms: 7 },
    ]);
    expect((await summary()).runs[0]).toMatchObject({ passed: 0, failed: 1, ms: 12 });
  });

  it('lists 20 failures when everything breaks, and still counts them all', async () => {
    const name = (i: number) => `${i} ${'x'.repeat(400)}`;
    await store(
      {},
      Array.from({ length: 600 }, (_, i) => ({ name: name(i), status: 'failed' })),
    );
    const [run] = (await summary()).runs;
    expect(run.failed).toBe(600);
    expect(run.failures).toHaveLength(20);
  });

  it('stores a run the size of a real one', async () => {
    const tests = Array.from({ length: 1500 }, (_, i) => ({ name: `test ${i}` }));
    await store({}, tests);
    expect((await summary()).runs[0]).toMatchObject({ passed: 1500, failed: 0 });
  });
});

describe('the summary', () => {
  it('is empty before the first run', async () => {
    expect(await summary()).toEqual({ runs: [], flaky: [], slowest: [] });
  });

  it('takes the facts about a run from the token, and counts its results', async () => {
    await store(
      { run_id: '123', run_attempt: '2' },
      [
        { name: 'a', ms: 10 },
        { name: 'b', ms: 20, status: 'failed' },
        { name: 'c', ms: 0, status: 'skipped' },
        { suite: 'e2e', name: 'a', ms: 30 },
      ],
      57,
    );
    expect((await summary()).runs).toEqual([
      {
        githubRunId: 123,
        attempt: 2,
        sha: claims.sha,
        branch: 'main',
        event: 'push',
        receivedAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/),
        passed: 2,
        failed: 1,
        skipped: 1,
        ms: 60,
        loadP95Ms: 57,
        failures: [{ suite: 'backend', name: 'b' }],
      },
    ]);
  });

  it('names the branch of a pull request, not its merge ref', async () => {
    const event = { event_name: 'pull_request', ref: 'refs/pull/7/merge', head_ref: 'feat/x' };
    await store(event, [{ name: 'a' }]);
    expect((await summary()).runs[0].branch).toBe('feat/x');
  });

  it('stores a run once, even if CI sends it again', async () => {
    await store({}, [{ name: 'a' }]);
    const again = await post(report([{ name: 'a', status: 'failed' }]), await token());
    expect(again.status).toBe(200);
    const { runs } = await summary();
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ passed: 1, failed: 0 });
  });

  it('lists the newest run first and keeps to the last 60', async () => {
    for (let i = 1; i <= 62; i++) await store({ run_id: String(i) }, [{ name: 'a' }]);
    const ids = (await summary()).runs.map((run) => run.githubRunId);
    expect(ids).toEqual(Array.from({ length: 60 }, (_, i) => 62 - i));
  });

  it('calls a test flaky only if the same commit both passed and failed it', async () => {
    const outcomes = (statuses: Record<string, string>) =>
      Object.entries(statuses).map(([name, status]) => ({ name, status }));
    await store(
      { run_id: '1', sha: sha('a') },
      outcomes({ wobbly: 'failed', broken: 'failed', fixed: 'failed', off: 'skipped' }),
    );
    await store(
      { run_id: '1', run_attempt: '2', sha: sha('a') },
      outcomes({ wobbly: 'passed', broken: 'failed', fixed: 'failed', off: 'passed' }),
    );
    await store({ run_id: '2', sha: sha('b') }, outcomes({ wobbly: 'passed', fixed: 'passed' }));
    expect((await summary()).flaky).toEqual([
      { suite: 'backend', name: 'wobbly', commits: 1, lastSha: sha('a') },
    ]);
  });

  it('puts the test that wobbled on the most commits first', async () => {
    for (const [i, letter] of ['a', 'b'].entries()) {
      const both = letter === 'b' ? [{ name: 'often' }] : [{ name: 'often' }, { name: 'once' }];
      const failed = both.map((test) => ({ ...test, status: 'failed' }));
      await store({ run_id: String(i), sha: sha(letter) }, both);
      await store({ run_id: String(i), run_attempt: '2', sha: sha(letter) }, failed);
    }
    expect((await summary()).flaky).toEqual([
      { suite: 'backend', name: 'often', commits: 2, lastSha: sha('b') },
      { suite: 'backend', name: 'once', commits: 1, lastSha: sha('a') },
    ]);
  });

  it('ranks tests by average time, from passing results only', async () => {
    const slow = { name: 'slow', ms: 300 };
    await store({ run_id: '1' }, [slow, { name: 'quick', ms: 5 }]);
    await store({ run_id: '2' }, [
      { name: 'slow', ms: 100 },
      { name: 'quick', ms: 9000, status: 'failed' },
    ]);
    expect((await summary()).slowest).toEqual([
      { suite: 'backend', name: 'slow', ms: 200 },
      { suite: 'backend', name: 'quick', ms: 5 },
    ]);
  });

  it('is read from the snapshot, not worked out on each visit', async () => {
    await store({}, [{ name: 'a' }]);
    const before = await summary();
    await env.DB.batch(['results', 'runs'].map((t) => env.DB.prepare(`DELETE FROM ${t}`)));
    expect(await summary()).toEqual(before);
  });
});

describe('other requests', () => {
  it.each([
    ['GET', '/api/runs', 405],
    ['POST', '/api/summary', 405],
    ['GET', '/api/nope', 404],
  ])('%s %s -> %i', async (method, path, status) => {
    expect((await SELF.fetch(`https://history.test${path}`, { method })).status).toBe(status);
  });

  it('does not show an internal error to the caller', async () => {
    await env.DB.prepare('ALTER TABLE snapshot RENAME TO gone').run();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await SELF.fetch('https://history.test/api/summary');
    await env.DB.prepare('ALTER TABLE gone RENAME TO snapshot').run();
    expect(res.status).toBe(500);
    expect(await res.text()).not.toMatch(/snapshot|SQL|D1/i);
  });
});
