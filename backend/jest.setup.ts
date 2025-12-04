// Load test environment variables before tests run
import { config } from 'dotenv';
import { resolve } from 'path';

// Load .env.test file
config({ path: resolve(__dirname, '.env.test') });

// Ensure DATABASE_URL is set for Prisma connections during tests
if (process.env.TEST_DATABASE_URL && !process.env.DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
}

// Ensure NEXTAUTH_SECRET is set for JWT validation during tests
if (process.env.TEST_NEXTAUTH_SECRET && !process.env.NEXTAUTH_SECRET) {
  process.env.NEXTAUTH_SECRET = process.env.TEST_NEXTAUTH_SECRET;
}
