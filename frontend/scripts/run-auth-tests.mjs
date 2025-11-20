#!/usr/bin/env node
import { spawnSync } from 'child_process';
import path from 'path';

const script = path.resolve(process.cwd(), 'frontend', 'scripts', 'check-nextauth-config.mjs');

function runWithEnv(env) {
  const result = spawnSync('node', [script], { env: { ...process.env, ...env }, stdio: 'pipe' });
  return {
    status: result.status,
    stdout: result.stdout.toString(),
    stderr: result.stderr.toString(),
  };
}

console.log('Running NextAuth config tests...');

// Happy path: provide all required vars
const happyEnv = {
  NEXTAUTH_SECRET: 'test-secret',
  GOOGLE_CLIENT_ID: 'gci',
  GOOGLE_CLIENT_SECRET: 'gcs',
  GITHUB_ID: 'ghid',
  GITHUB_SECRET: 'ghs',
};

const happy = runWithEnv(happyEnv);
if (happy.status === 0) {
  console.log('✔ Happy path: passed');
} else {
  console.error('✖ Happy path: failed');
  console.error(happy.stderr || happy.stdout);
  process.exit(2);
}

// Edge case: missing vars -> should fail
const edge = runWithEnv({});
if (edge.status !== 0) {
  console.log('✔ Edge case (missing env): passed');
  process.exit(0);
} else {
  console.error('✖ Edge case (missing env): failed — expected non-zero exit');
  console.error(edge.stdout || edge.stderr);
  process.exit(3);
}
