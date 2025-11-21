import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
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
const res = spawnSync('npx', ['prisma', 'generate'], { stdio: 'inherit', shell: true });
process.exit(res.status);
