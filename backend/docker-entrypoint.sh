#!/bin/sh
set -eu

echo "api: applying migrations"
npx --no prisma migrate deploy

if [ "${SEED_DEMO:-false}" = "true" ]; then
  echo "api: seeding demo data if the database is empty"
  node prisma/seed.js
fi

echo "api: starting"
exec node dist/main.js
