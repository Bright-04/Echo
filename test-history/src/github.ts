import { createRemoteJWKSet, errors, jwtVerify, type JWTPayload } from 'jose';

/** The run a request came from, as signed by GitHub. The caller cannot choose any of it. */
export type GithubRun = {
  githubRunId: number;
  attempt: number;
  sha: string;
  branch: string;
  event: string;
};

let keys: { issuer: string; get: ReturnType<typeof createRemoteJWKSet> } | undefined;

function githubKeys(issuer: string) {
  if (keys?.issuer !== issuer) {
    // Kept between requests. It also limits how often an unknown key id can cause a refetch.
    keys = { issuer, get: createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks`)) };
  }
  return keys.get;
}

/**
 * GitHub gives each workflow run a short-lived signed token, so there is no upload
 * password to store or leak. Returns null if the token is not from this repository.
 */
export async function verifyGithubRun(token: string, env: Env): Promise<GithubRun | null> {
  let claims: JWTPayload;
  try {
    const { payload } = await jwtVerify(token, githubKeys(env.TOKEN_ISSUER), {
      issuer: env.TOKEN_ISSUER,
      audience: env.TOKEN_AUDIENCE,
      algorithms: ['RS256'],
      requiredClaims: ['exp'],
      clockTolerance: 30,
    });
    claims = payload;
  } catch (err) {
    // Anything else, such as GitHub's key server being down, is not the caller's fault
    if (err instanceof errors.JOSEError && !(err instanceof errors.JWKSTimeout)) return null;
    throw err;
  }
  if (claims.repository_id !== env.REPOSITORY_ID) return null;
  return {
    githubRunId: Number(claims.run_id),
    attempt: Number(claims.run_attempt),
    sha: String(claims.sha),
    branch: String(claims.head_ref || claims.ref).replace(/^refs\/(heads|tags)\//, ''),
    event: String(claims.event_name),
  };
}
