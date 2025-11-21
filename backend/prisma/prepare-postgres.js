/* eslint-disable @typescript-eslint/no-var-requires */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const prismaDir = path.join(__dirname);
const source = path.join(prismaDir, 'schema.postgres.prisma');
const dest = path.join(prismaDir, 'schema.prisma');

if (!fs.existsSync(source)) {
  console.error('schema.postgres.prisma not found in prisma/. Make sure the file exists.');
  process.exit(1);
}

fs.copyFileSync(source, dest);
console.log('Copied schema.postgres.prisma -> schema.prisma');

// Run prisma generate to refresh client
console.log('Running `prisma generate`...');
const res = spawnSync('npx', ['prisma', 'generate'], { stdio: 'inherit' });
process.exit(res.status);
