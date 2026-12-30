import { verifyGithubRun } from './github';
import { InvalidReport, parseReport } from './report';
import { readSummary, storeRun } from './store';

const MAX_BODY_BYTES = 1_000_000;

const error = (status: number, message: string) => Response.json({ error: message }, { status });

async function saveRun(request: Request, env: Env): Promise<Response> {
  const [scheme, token] = (request.headers.get('Authorization') ?? '').split(' ');
  const run = scheme === 'Bearer' && token ? await verifyGithubRun(token, env) : null;
  if (!run) return error(401, 'This needs a GitHub Actions token from the Echo repository');

  const body = await request.arrayBuffer();
  if (body.byteLength > MAX_BODY_BYTES) return error(413, 'The report is over 1 MB');
  const report = parseReport(new TextDecoder().decode(body));

  const stored = await storeRun(env.DB, run, report);
  return Response.json({ stored }, { status: stored ? 201 : 200 });
}

async function getSummary(_: Request, env: Env): Promise<Response> {
  return new Response(await readSummary(env.DB), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' },
  });
}

const routes: Record<string, Record<string, typeof saveRun>> = {
  '/api/runs': { POST: saveRun },
  '/api/summary': { GET: getSummary },
};

export default {
  async fetch(request, env) {
    const route = routes[new URL(request.url).pathname];
    if (!route) return error(404, 'Not found');
    const handler = route[request.method];
    if (!handler) return error(405, 'Method not allowed');
    try {
      return await handler(request, env);
    } catch (err) {
      if (err instanceof InvalidReport) return error(400, err.message);
      console.error(err);
      return error(500, 'Something went wrong');
    }
  },
} satisfies ExportedHandler<Env>;
