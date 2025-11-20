#!/usr/bin/env node
// Small sanity check script that ensures required NEXTAUTH env vars are present.
// This script will also attempt to load `./.env.local` from the frontend folder
// into `process.env` if that file exists. Node/`npm run` does NOT automatically
// load dotenv files for arbitrary scripts, which is why exporting env vars in
// your shell works but creating `.env.local` alone did not.

import fs from 'fs';
import path from 'path';

const required = [
  'NEXTAUTH_SECRET',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'GITHUB_ID',
  'GITHUB_SECRET',
];

// Attempt to load frontend/.env.local (if present) into process.env
try {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (fs.existsSync(envPath)) {
    const raw = fs.readFileSync(envPath, { encoding: 'utf8' });
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      // Remove surrounding quotes if present
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) process.env[key] = val;
    }
  }
} catch (err) {
  // Non-fatal; we'll validate next and report missing envs.
}

const missing = required.filter((k) => !process.env[k]);

if (missing.length) {
  console.error(`Missing required environment variables for NextAuth: ${missing.join(', ')}`);
  console.error('Create a `frontend/.env.local` (or set env) with these values.');
  process.exit(1);
}

console.log('NextAuth environment check: OK');
process.exit(0);
