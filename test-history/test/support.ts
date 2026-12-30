import { env, SELF } from 'cloudflare:test';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { vi } from 'vitest';
import type { Summary } from '../src/store';

const github = await generateKeyPair('RS256');
const publicKey = { ...(await exportJWK(github.publicKey)), kid: 'github', alg: 'RS256' };

/** Stands in for GitHub's key server. The Worker makes no other outgoing request. */
export function serveGithubKeys() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url === `${env.TOKEN_ISSUER}/.well-known/jwks`) return Response.json({ keys: [publicKey] });
    throw new Error(`Unexpected request to ${url}`);
  });
}

export const claims = {
  iss: env.TOKEN_ISSUER as string,
  aud: env.TOKEN_AUDIENCE as string,
  repository_id: env.REPOSITORY_ID as string,
  run_id: '100',
  run_attempt: '1',
  sha: 'a'.repeat(40),
  ref: 'refs/heads/main',
  head_ref: '',
  event_name: 'push',
};

const inFiveMinutes = () => Math.floor(Date.now() / 1000) + 300;

export function token(overrides: object = {}, key = github.privateKey): Promise<string> {
  return new SignJWT({ exp: inFiveMinutes(), ...claims, ...overrides })
    .setProtectedHeader({ alg: 'RS256', kid: 'github' })
    .sign(key);
}

export type Result = { suite?: string; name: string; status?: string; ms?: number };

export const report = (tests: Result[], loadP95Ms: number | null = null) => ({
  tests: tests.map((test) => ({ suite: 'backend', status: 'passed', ms: 10, ...test })),
  loadP95Ms,
});

export function post(body: unknown, bearer: string | null): Promise<Response> {
  return SELF.fetch('https://history.test/api/runs', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(bearer !== null && { Authorization: `Bearer ${bearer}` }),
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

/** Stores a run the way CI does. */
export async function store(run: object, tests: Result[], loadP95Ms?: number): Promise<void> {
  const res = await post(report(tests, loadP95Ms), await token(run));
  if (res.status !== 201) throw new Error(`${res.status} ${await res.text()}`);
}

export async function summary(): Promise<Summary> {
  return (await SELF.fetch('https://history.test/api/summary')).json();
}

export async function clear(): Promise<void> {
  await env.DB.batch(
    ['results', 'runs', 'tests', 'snapshot'].map((table) => env.DB.prepare(`DELETE FROM ${table}`)),
  );
}
